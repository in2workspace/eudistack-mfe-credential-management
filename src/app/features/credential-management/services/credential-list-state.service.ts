import { computed, inject, Injectable, Signal, signal } from '@angular/core';
import { catchError, map, Observable, of, Subject, switchMap } from 'rxjs';
import {
  ISSUANCE_LIFE_CYCLE_STATUSES,
  IssuanceFilters,
  IssuanceLifeCycleStatus,
  IssuanceList,
  IssuanceSearchCriterion,
  IssuanceSummary,
} from 'src/app/core/models/dto/issuance-query.dto';
import { IssuanceQueryService } from 'src/app/core/services/issuance-query.service';
import { IssuanceMessage, toIssuanceMessage } from '../helpers/issuance-query-error.helpers';

/** The two views of the section: the main one and the archived one (design EUD-303 AD-6). */
export type IssuanceListMode = 'main' | 'archived';

/** `idle` before the first request; `loading` for a first page, `loadingMore` for a next one. */
export type IssuanceListPhase = 'idle' | 'loading' | 'loadingMore' | 'ready' | 'error';

/** What the person chose. An empty state list means the default of the view. */
export interface IssuanceListFilters {
  statuses: readonly IssuanceLifeCycleStatus[];
  entry: string | null;
  /** The entry stands for every version of its type and format, not only for its own. */
  allVersions?: boolean;
  /** Only from the platform tenant (FR-15): one tenant, or null for every tenant. */
  tenant: string | null;
}

/** Main view by default: every state but Withdrawn and Archived (PRD EUD-303 §5). */
export const MAIN_VIEW_DEFAULT_STATUSES: readonly IssuanceLifeCycleStatus[] =
  ISSUANCE_LIFE_CYCLE_STATUSES.filter(status => status !== 'WITHDRAWN' && status !== 'ARCHIVED');

/** The state filter of the main view never offers Archived: that is the archived view (FR-11). */
export const MAIN_VIEW_FILTERABLE_STATUSES: readonly IssuanceLifeCycleStatus[] =
  ISSUANCE_LIFE_CYCLE_STATUSES.filter(status => status !== 'ARCHIVED');

const NO_FILTERS: IssuanceListFilters = { statuses: [], entry: null, tenant: null };

/** Read-only view of the state of one mode, for the list component. */
export interface IssuanceListView {
  readonly filters: Signal<IssuanceListFilters>;
  readonly rows: Signal<IssuanceSummary[]>;
  readonly nextCursor: Signal<string | null>;
  readonly phase: Signal<IssuanceListPhase>;
  readonly error: Signal<IssuanceMessage | null>;
  readonly hasActiveFilters: Signal<boolean>;
  /** The search in progress, if any: by a search identifier or by name. */
  readonly search: Signal<IssuanceSearchCriterion | null>;
  /** A search the API answered with no results that is not an empty page (`unknown_identifier_type`). */
  readonly noResultsKey: Signal<string | null>;
}

interface PageRequest {
  /** Cursor of the page asked for; none for a first page. */
  cursor?: string;
  /** The search the request belongs to; none for the listing. */
  criterion: IssuanceSearchCriterion | null;
}

type PageOutcome = { request: PageRequest; page: IssuanceList } | { request: PageRequest; error: unknown };

class ModeState implements IssuanceListView {
  public readonly filters = signal<IssuanceListFilters>(NO_FILTERS);
  public readonly rows = signal<IssuanceSummary[]>([]);
  public readonly nextCursor = signal<string | null>(null);
  public readonly phase = signal<IssuanceListPhase>('idle');
  public readonly error = signal<IssuanceMessage | null>(null);
  public readonly hasActiveFilters = computed(() => {
    const { statuses, entry, tenant } = this.filters();
    return statuses.length > 0 || entry !== null || tenant !== null;
  });
  public readonly search = signal<IssuanceSearchCriterion | null>(null);
  public readonly noResultsKey = signal<string | null>(null);
  public readonly requests = new Subject<PageRequest>();
  /** The request that failed, repeated by "Reintentar". */
  public failedRequest: PageRequest | null = null;
}

/**
 * State of the attestation section: the filters, the search, the loaded pages and the next cursor of each view
 * (design EUD-303 §2, AD-1, AD-6).
 *
 * It lives only in memory, in this service, for as long as the tab is open: nothing is written to the
 * route, its parameters, the history state or any browser storage (AD-2), so a reload starts again from
 * the default view. Each new request cancels the one in flight, so only the answer to the latest one is
 * shown.
 */
@Injectable({ providedIn: 'root' })
export class CredentialListStateService {
  private readonly query = inject(IssuanceQueryService);

  private readonly sessionExpiredSubject = new Subject<void>();

  /** Emits each time an answer says the session is no longer valid. */
  public readonly sessionExpired$: Observable<void> = this.sessionExpiredSubject.asObservable();

  private readonly states: Record<IssuanceListMode, ModeState> = {
    main: this.createState('main'),
    archived: this.createState('archived'),
  };

  public view(mode: IssuanceListMode): IssuanceListView {
    return this.states[mode];
  }

  /** First page with the current filters: entering the view, "Reintentar" after a first page, after an action. */
  public reload(mode: IssuanceListMode): void {
    this.requestFirstPage(this.states[mode]);
  }

  public setStatuses(mode: IssuanceListMode, statuses: readonly IssuanceLifeCycleStatus[]): void {
    const state = this.states[mode];
    state.filters.update(filters => ({ ...filters, statuses: [...statuses] }));
    this.requestFirstPage(state);
  }

  public setEntry(mode: IssuanceListMode, entry: string | null, allVersions = false): void {
    const state = this.states[mode];
    state.filters.update(filters => ({
      ...filters,
      entry: entry || null,
      allVersions: (!!entry && allVersions) || undefined,
    }));
    this.requestFirstPage(state);
  }

  /** The tenant whose processes the platform administrator sees; blank means every tenant (FR-15). */
  public setTenant(mode: IssuanceListMode, tenant: string | null): void {
    const state = this.states[mode];
    const value = tenant?.trim() || null;
    if (value === state.filters().tenant) {
      return;
    }
    state.filters.update(filters => ({ ...filters, tenant: value }));
    this.requestFirstPage(state);
  }

  /**
   * Searches by a search identifier or by name, with the filters of the view. The searched value stays in
   * this service only and travels in the body of the request (SEC-26).
   */
  public search(mode: IssuanceListMode, criterion: IssuanceSearchCriterion): void {
    const state = this.states[mode];
    state.search.set(criterion);
    this.requestFirstPage(state);
  }

  /** Back to the listing with the same filters. */
  public clearSearch(mode: IssuanceListMode): void {
    const state = this.states[mode];
    state.search.set(null);
    this.requestFirstPage(state);
  }

  public clearFilters(mode: IssuanceListMode): void {
    const state = this.states[mode];
    state.filters.set(NO_FILTERS);
    this.requestFirstPage(state);
  }

  /** The page after the last one loaded, added below it. Does nothing on the last page or while loading. */
  public loadMore(mode: IssuanceListMode): void {
    const state = this.states[mode];
    const cursor = state.nextCursor();
    if (!cursor || state.phase() === 'loading' || state.phase() === 'loadingMore') {
      return;
    }
    state.phase.set('loadingMore');
    state.error.set(null);
    state.requests.next({ cursor, criterion: state.search() });
  }

  /** Repeats the request that failed: the first page, or the next one keeping what is loaded. */
  public retry(mode: IssuanceListMode): void {
    const state = this.states[mode];
    const failed = state.failedRequest;
    if (failed?.cursor) {
      state.nextCursor.set(failed.cursor);
      this.loadMore(mode);
    } else {
      this.requestFirstPage(state);
    }
  }

  /** What the API is asked for: the main view without a state filter asks for its default states. */
  private apiFilters(mode: IssuanceListMode, filters: IssuanceListFilters): IssuanceFilters {
    return {
      life_cycle_status: this.apiStatuses(mode, filters),
      credential_configuration_id: filters.entry ?? undefined,
      all_versions: filters.allVersions,
      tenant: filters.tenant ?? undefined,
    };
  }

  private apiStatuses(mode: IssuanceListMode, filters: IssuanceListFilters): readonly IssuanceLifeCycleStatus[] {
    if (mode === 'archived') return ['ARCHIVED'];
    if (filters.statuses.length) return filters.statuses;
    return MAIN_VIEW_DEFAULT_STATUSES;
  }

  private requestFirstPage(state: ModeState): void {
    state.rows.set([]);
    state.nextCursor.set(null);
    state.error.set(null);
    state.noResultsKey.set(null);
    state.phase.set('loading');
    state.requests.next({ criterion: state.search() });
  }

  private createState(mode: IssuanceListMode): ModeState {
    const state = new ModeState();
    state.requests
      .pipe(switchMap(request => this.fetch(mode, state, request)))
      .subscribe(outcome => this.apply(state, outcome));
    return state;
  }

  private fetch(mode: IssuanceListMode, state: ModeState, request: PageRequest): Observable<PageOutcome> {
    const filters = this.apiFilters(mode, state.filters());
    const page$ = request.criterion
      ? this.query.search(request.criterion, filters, request.cursor)
      : this.query.list(filters, request.cursor);
    return page$.pipe(
      map(page => ({ request, page })),
      catchError(error => of({ request, error }))
    );
  }

  private apply(state: ModeState, outcome: PageOutcome): void {
    if ('error' in outcome) {
      const message = toIssuanceMessage(outcome.request.criterion ? 'search' : 'list', outcome.error);
      if (message.noResults) {
        // No catalogue entry allows searching by that identifier: an empty result, not an error (FR-13).
        state.failedRequest = null;
        state.rows.set([]);
        state.nextCursor.set(null);
        state.noResultsKey.set(message.key);
        state.phase.set('ready');
        return;
      }
      state.failedRequest = outcome.request;
      state.error.set(message);
      if (message.sessionExpired) {
        this.sessionExpiredSubject.next();
      }
      if (!outcome.request.cursor) {
        state.rows.set([]);
      }
      // A failed next page keeps what is loaded; "Reintentar" asks for it again with the same cursor.
      state.nextCursor.set(null);
      state.phase.set('error');
      return;
    }
    state.failedRequest = null;
    const rows = outcome.page.issuances ?? [];
    state.rows.update(current => (outcome.request.cursor ? [...current, ...rows] : rows));
    state.nextCursor.set(outcome.page.next_cursor ?? null);
    state.phase.set('ready');
  }
}

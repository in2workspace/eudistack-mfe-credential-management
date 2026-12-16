import { Component, computed, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatAnchor, MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { firstValueFrom, merge } from 'rxjs';
import { IAM_POST_LOGIN_ROUTE } from 'src/app/core/constants/iam.constants';
import { FilterOption } from 'src/app/core/models/entity/lear-credential-management';
import { AuthService } from 'src/app/core/services/auth.service';
import { FilterDropdownComponent } from 'src/app/shared/components/filter-dropdown/filter-dropdown.component';
import { LocalizedDatePipe } from 'src/app/shared/pipes/localized-date.pipe';
import { SkeletonLoaderComponent } from 'src/app/shared/components/skeleton-loader/skeleton-loader.component';
import { AUDIT_EVENT_TYPES } from './constants/audit-catalogue.constants';
import { AuditErrorMessage, toAuditErrorMessage } from './helpers/audit-error.helpers';
import {
  actorKindKey, actorLabel, eventTypeKey, reasonKey, resourceLabel, resultKey
} from './helpers/audit-labels.helpers';
import {
  AUDIT_MAX_PERIOD_DAYS, defaultAuditPeriod, oldestAuditDateValue, periodFromDates, toDateInputValue,
  validateAuditPeriod
} from './helpers/audit-period.helpers';
import { AuditActor, AuditEvent, AuditQuery, hasFilters } from './models/audit-event.model';
import { AUDIT_ACTOR_ID_MAX_LENGTH, AuditEventsService } from './services/audit-events.service';

/**
 * Query of the tenant's audit (PRD EUD-331 1.1.0, design 1.1): the events of the last 30 days, newest first,
 * with another period, the actor and the event types to choose, and the next page while the API reports more.
 *
 * It decides nothing about scope, limits or volume and filters nothing itself: the audit API does, and its errors
 * are shown here (the error interceptor stays out of `/audit`). Access is `auditAccessGuard`'s.
 */
@Component({
  selector: 'app-audit',
  imports: [
    FilterDropdownComponent, LocalizedDatePipe, MatAnchor, MatButton, MatIcon, MatIconButton, RouterLink,
    SkeletonLoaderComponent, TranslatePipe
  ],
  templateUrl: './audit.component.html',
  styleUrl: './audit.component.scss'
})
export class AuditComponent implements OnInit {
  protected readonly fromDate = signal('');
  protected readonly toDate = signal('');
  /**
   * Event types chosen in the filter. «Confirmar» applies them at once (design AD-3); while the period is not valid
   * they wait, chosen, for the next query.
   */
  protected readonly selectedTypes = signal<string[]>([]);
  /** Actor identifier as typed; applied with «Consultar», trimmed (design AD-4). */
  protected readonly actorInput = signal('');
  /**
   * The query of the listing on screen. The API's cursor belongs to it, so every next page is asked with this
   * very query and not with what the controls hold now (design AD-3).
   */
  protected readonly activeQuery = signal<AuditQuery | null>(null);
  /** The events loaded so far, every page of the active query, all shown: the API has filtered them. */
  protected readonly events = signal<AuditEvent[]>([]);
  protected readonly nextCursor = signal<string | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<AuditErrorMessage | null>(null);
  /** A query has finished at least once: before that there is nothing to call empty. */
  protected readonly searched = signal(false);
  /**
   * The active query has an actor or event types: when the API finds nothing, the empty state is the filters'
   * (FR-09). It depends on the active query, not on what the controls hold.
   */
  protected readonly filtered = computed(() => {
    const query = this.activeQuery();
    return !!query && hasFilters(query);
  });
  /**
   * Every event type of the catalogue, by its translated name, in the alphabetical order of the portal's language,
   * whatever the events loaded (design AD-1): a type only present in pages not loaded can be chosen too.
   */
  protected readonly typeOptions = computed<FilterOption[]>(() => {
    this.texts();
    const language = this.translate.currentLang || this.translate.defaultLang;
    return AUDIT_EVENT_TYPES
      .map(type => ({ value: type, label: this.translate.instant(eventTypeKey(type)) as string }))
      .sort((a, b) => a.label.localeCompare(b.label, language));
  });

  protected readonly maxPeriodDays = AUDIT_MAX_PERIOD_DAYS;
  protected readonly actorIdMaxLength = AUDIT_ACTOR_ID_MAX_LENGTH;
  protected readonly todayValue = toDateInputValue(new Date());
  protected readonly oldestValue = oldestAuditDateValue(new Date());
  protected readonly periodError = computed(() => {
    const now = new Date();
    const period = periodFromDates(this.fromDate(), this.toDate(), now);
    return period ? validateAuditPeriod(period, now) : 'invalid';
  });

  /** «Ir al inicio»: the page the portal opens after signing in, not `/home`, which is the sign-in page. */
  protected readonly homeRoute = IAM_POST_LOGIN_ROUTE;
  protected readonly eventTypeKey = eventTypeKey;
  protected readonly resultKey = resultKey;
  protected readonly reasonKey = reasonKey;
  protected readonly actorKindKey = actorKindKey;
  protected readonly actorLabel = actorLabel;
  protected readonly resourceLabel = resourceLabel;

  private readonly auditEvents = inject(AuditEventsService);
  private readonly authService = inject(AuthService);
  private readonly translate = inject(TranslateService);
  private readonly fromInput = viewChild<ElementRef<HTMLInputElement>>('fromInput');

  /** Changes of language or of the loaded texts: the options of the type filter carry their names as text. */
  private readonly texts = toSignal(
    merge(this.translate.onLangChange, this.translate.onDefaultLangChange, this.translate.onTranslationChange)
  );

  /**
   * Number of the last request asked. An answer to an earlier one is dropped, so it never overwrites the listing
   * of a later query (risk of design §7, EC-05).
   */
  private lastRequest = 0;

  /**
   * The date fields that gave the period of the active query. A query launched from the listing puts them back:
   * the period of the API cannot be turned into the fields without losing a day (it ends at the next midnight).
   */
  private activeDates = { from: '', to: '' };

  public ngOnInit(): void {
    const period = defaultAuditPeriod(new Date());
    const dates = { from: toDateInputValue(period.from), to: toDateInputValue(period.to) };
    this.fromDate.set(dates.from);
    this.toDate.set(dates.to);
    void this.load({ period }, dates);
  }

  protected onDateChange(field: 'from' | 'to', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    (field === 'from' ? this.fromDate : this.toDate).set(value);
  }

  /**
   * «Confirmar» or clearing the chip of the type filter: queries at once with the period, the actor and the types on
   * screen, like «Consultar» (design AD-3), also when nothing changed (D2). It is not held back by a request on its
   * way: the latest query wins and the earlier answer is dropped (D1). With an invalid period it does not query: the
   * types stay chosen for the next query and the period warning is already on screen.
   */
  protected onTypesChange(types: string[]): void {
    this.selectedTypes.set(types);
    this.loadScreenQuery();
  }

  protected onActorInput(event: Event): void {
    this.actorInput.set((event.target as HTMLInputElement).value);
  }

  /** Period, actor and types of the controls, together, in one request (design AD-3). */
  protected consult(): void {
    if (!this.loading()) {
      this.loadScreenQuery();
    }
  }

  /**
   * An identifier longer than the API accepts in `actor_id` could only be rejected: the row offers no filter
   * (EC-01). The API does not limit `actor.id` when the event is written.
   */
  protected canFilterByActor(actor: AuditActor): boolean {
    return !!actor.id && actor.id.length <= AUDIT_ACTOR_ID_MAX_LENGTH;
  }

  /**
   * «Filtrar por este actor»: the active query with this actor, at once (design AD-3, AD-4). Always `actor.id`,
   * even when the cell shows the name.
   */
  protected filterByActor(actor: AuditActor): void {
    const query = this.activeQuery();
    if (!query || this.loading() || !this.canFilterByActor(actor)) {
      return;
    }
    this.relaunch({ ...query, actorId: actor.id });
  }

  /** «Quitar filtros» of the empty state (FR-09): the active period without actor nor types, at once. */
  protected clearFilters(): void {
    const query = this.activeQuery();
    if (!query || this.loading()) {
      return;
    }
    this.relaunch({ period: query.period });
  }

  protected changePeriod(): void {
    this.fromInput()?.nativeElement.focus();
  }

  protected login(): void {
    this.authService.login();
  }

  /** The next page is added to the rows already shown: there is no way back to a page that was replaced. */
  protected async loadMore(): Promise<void> {
    const cursor = this.nextCursor();
    const query = this.activeQuery();
    if (!cursor || !query || this.loading()) {
      return;
    }
    const request = this.startRequest();
    try {
      const page = await firstValueFrom(this.auditEvents.list(query, cursor));
      if (request === this.lastRequest) {
        this.events.update(shown => [...shown, ...page.events]);
        this.nextCursor.set(page.next_cursor);
      }
    } catch (error) {
      if (request === this.lastRequest) {
        this.error.set(toAuditErrorMessage(error));
      }
    } finally {
      if (request === this.lastRequest) {
        this.loading.set(false);
      }
    }
  }

  /**
   * A query launched from the listing, not from the controls: it keeps the period of the active query, whatever
   * the date fields hold now (even an invalid period), and puts every control back to that query (EC-07).
   */
  private relaunch(query: AuditQuery): void {
    this.fromDate.set(this.activeDates.from);
    this.toDate.set(this.activeDates.to);
    this.actorInput.set(query.actorId ?? '');
    this.selectedTypes.set([...(query.eventTypes ?? [])]);
    void this.load(query, this.activeDates);
  }

  /** The query the controls hold, as the first page of a new listing; nothing while the period is not valid. */
  private loadScreenQuery(): void {
    const now = new Date();
    const period = periodFromDates(this.fromDate(), this.toDate(), now);
    if (!period || validateAuditPeriod(period, now)) {
      return;
    }
    const actorId = this.actorInput().trim() || undefined;
    const types = this.selectedTypes();
    const eventTypes = types.length ? [...types] : undefined;
    void this.load({ period, actorId, eventTypes }, { from: this.fromDate(), to: this.toDate() });
  }

  /** First page of a query, which becomes the active one. */
  private async load(query: AuditQuery, dates: { from: string; to: string }): Promise<void> {
    this.activeQuery.set(query);
    this.activeDates = dates;
    const request = this.startRequest();
    try {
      const page = await firstValueFrom(this.auditEvents.list(query));
      if (request === this.lastRequest) {
        this.events.set(page.events);
        this.nextCursor.set(page.next_cursor);
      }
    } catch (error) {
      if (request === this.lastRequest) {
        this.events.set([]);
        this.nextCursor.set(null);
        this.error.set(toAuditErrorMessage(error));
      }
    } finally {
      if (request === this.lastRequest) {
        this.loading.set(false);
        this.searched.set(true);
      }
    }
  }

  private startRequest(): number {
    this.loading.set(true);
    this.error.set(null);
    return ++this.lastRequest;
  }
}

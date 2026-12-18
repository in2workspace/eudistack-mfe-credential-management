import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Observable, of, Subject, switchMap, throwError, timer } from 'rxjs';
import { AuthService } from 'src/app/core/services/auth.service';
import { AuditComponent } from './audit.component';
import { AUDIT_EVENT_TYPES } from './constants/audit-catalogue.constants';
import { toDateInputValue } from './helpers/audit-period.helpers';
import { AuditEvent, AuditEventsPage, AuditQuery } from './models/audit-event.model';
import { AuditEventsService } from './services/audit-events.service';

const DAY_MS = 24 * 60 * 60 * 1000;
// 2026-11-18 12:30, local time.
const NOW = new Date(2026, 10, 18, 12, 30);

const event = (id: string, overrides: Partial<AuditEvent> = {}): AuditEvent => ({
  event_id: id,
  event_type: 'IssuanceCompleted',
  occurred_at: '2026-11-17T09:00:00Z',
  organization: 'VATES-B1',
  actor: { kind: 'Person', id: 'u-1', name: 'Ana Pérez' },
  resource: `issuance:i-${id}`,
  result: 'Success',
  ...overrides
});

const page = (events: AuditEvent[], nextCursor: string | null = null): AuditEventsPage =>
  ({ events, next_cursor: nextCursor });

const problem = (type: string, status: number, headers?: Record<string, string>) =>
  new HttpErrorResponse({ status, error: { type }, headers: new HttpHeaders(headers) });

// A real HTTP error is asynchronous; one that fails on subscription inside a click handler reaches zone.js as an
// unhandled rejection before the awaiting code has attached its handler.
const failsLater = (error: HttpErrorResponse): Observable<never> =>
  timer(0).pipe(switchMap(() => throwError(() => error)));

const translations = (language: string) => jest.requireActual<Record<string, unknown>>(`src/assets/i18n/${language}.json`);

describe('AuditComponent', () => {
  let fixture: ComponentFixture<AuditComponent>;
  let auditEvents: { list: jest.Mock<Observable<AuditEventsPage>, [AuditQuery, string?]> };
  let authService: { login: jest.Mock };

  const element = (): HTMLElement => fixture.nativeElement;
  const text = (selector: string): string => element().querySelector(selector)?.textContent ?? '';
  const rows = (): HTMLTableRowElement[] => Array.from(element().querySelectorAll('#audit-table tbody tr'));
  const button = (id: string): HTMLButtonElement => element().querySelector(`#${id}`) as HTMLButtonElement;

  const settle = async (): Promise<void> => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const open = async (): Promise<void> => {
    fixture = TestBed.createComponent(AuditComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    await settle();
  };

  const setDates = (from: string, to: string): void => {
    [['#audit-from', from], ['#audit-to', to]].forEach(([selector, value]) => {
      const input = element().querySelector(selector) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('change'));
    });
    fixture.detectChanges();
  };

  beforeEach(async () => {
    // Only the clock is faked: promises and Angular's own timers keep running.
    jest.useFakeTimers({
      now: NOW,
      doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate',
        'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance']
    });
    auditEvents = { list: jest.fn().mockReturnValue(of(page([event('e-1')]))) };
    authService = { login: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [AuditComponent, TranslateModule.forRoot()],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: AuditEventsService, useValue: auditEvents },
        { provide: AuthService, useValue: authService }
      ]
    }).compileComponents();
  });

  afterEach(() => {
    fixture?.nativeElement.remove();
    jest.useRealTimers();
  });

  describe('when it opens', () => {
    it('asks for the last 30 days, up to now', async () => {
      await open();

      expect(auditEvents.list).toHaveBeenCalledTimes(1);
      const [query, cursor] = auditEvents.list.mock.calls[0];
      expect(query.period.to).toEqual(NOW);
      expect(query.period.from.getTime()).toBe(NOW.getTime() - 30 * DAY_MS);
      expect(query).toEqual({ period: query.period });
      expect(cursor).toBeUndefined();
    });

    it('shows that period in the date fields', async () => {
      await open();

      expect((element().querySelector('#audit-from') as HTMLInputElement).value)
        .toBe(toDateInputValue(new Date(NOW.getTime() - 30 * DAY_MS)));
      expect((element().querySelector('#audit-to') as HTMLInputElement).value).toBe('2026-11-18');
    });

    it('explains the limits of the period next to the fields, before any query', async () => {
      await open();

      expect(text('#audit-period-hint')).toContain('audit.period.hint');
      expect(element().querySelector('#audit-period-error')).toBeNull();
    });

    it('shows a loading state while the first page is on its way', () => {
      auditEvents.list.mockReturnValue(new Subject<AuditEventsPage>().asObservable());
      fixture = TestBed.createComponent(AuditComponent);
      fixture.detectChanges();

      expect(element().querySelector('#audit-skeleton')).not.toBeNull();
      expect(button('audit-consult-btn').disabled).toBe(true);
    });

    it('says that the queries are recorded', async () => {
      await open();

      expect(text('#audit-footer')).toContain('audit.footer');
    });
  });

  describe('the events', () => {
    it('shows moment, event, result, actor, object and organization of each one', async () => {
      await open();

      const cells = rows()[0].textContent!;
      expect(cells).toContain('audit.eventType.IssuanceCompleted');
      expect(cells).toContain('audit.result.Success');
      expect(cells).toContain('Ana Pérez');
      expect(cells).toContain('audit.actorKind.Person');
      expect(cells).toContain('audit.resourceKind.issuance');
      expect(cells).toContain('i-e-1');
      expect(cells).toContain('VATES-B1');
      expect(rows()[0].querySelector('time')?.getAttribute('datetime')).toBe('2026-11-17T09:00:00Z');
    });

    it('keeps them in the order the API sends them, newest first', async () => {
      auditEvents.list.mockReturnValue(of(page([event('new'), event('mid'), event('old')])));
      await open();

      expect(rows().map(row => row.textContent)).toEqual([
        expect.stringContaining('i-new'), expect.stringContaining('i-mid'), expect.stringContaining('i-old')
      ]);
    });

    it('shows the reason under a result that is not a success, and none for a success', async () => {
      auditEvents.list.mockReturnValue(of(page([
        event('ok'),
        event('no', { event_type: 'Revocation', result: 'Denied', reason: 'AlreadyRevoked' })
      ])));
      await open();

      expect(rows()[0].textContent).not.toContain('audit.reason.');
      expect(rows()[1].textContent).toContain('audit.reason.AlreadyRevoked');
    });

    it('shows a generic name, never the code, for an event type it does not know', async () => {
      auditEvents.list.mockReturnValue(of(page([event('x', { event_type: 'TeleportationRequested' })])));
      await open();

      expect(rows()[0].textContent).toContain('audit.eventType.unknown');
      expect(rows()[0].textContent).not.toContain('TeleportationRequested');
    });

    it('shows a dash when an event has no organization', async () => {
      auditEvents.list.mockReturnValue(of(page([event('x', { organization: undefined })])));
      await open();

      expect(rows()[0].querySelector('.audit__organization')?.textContent).toContain('—');
    });

    it('names the actor by identifier when it has no name', async () => {
      auditEvents.list.mockReturnValue(of(page([event('x', { actor: { kind: 'System', id: 'issuer-client' } })])));
      await open();

      expect(rows()[0].textContent).toContain('issuer-client');
      expect(rows()[0].textContent).toContain('audit.actorKind.System');
    });

    it('opens no detail: the only control of a row filters by its actor', async () => {
      await open();

      expect(rows()[0].querySelector('a')).toBeNull();
      expect(Array.from(rows()[0].querySelectorAll('button')).map(control => control.getAttribute('aria-label')))
        .toEqual(['audit.filters.byActor']);
    });

    // prd AC-07, ac AC-01: a denied revocation reads in the language of the portal, never as the catalogue code.
    describe.each([
      ['es', ['Revocación', 'Denegado', 'Ya estaba revocada']],
      ['en', ['Revocation', 'Denied', 'Already revoked']],
      ['ca', ['Revocació', 'Denegat', 'Ja estava revocada']],
      ['fi', ['Mitätöinti', 'Evätty', 'Oli jo mitätöity']],
    ])('with the %s translations', (language, expected) => {
      it('shows the type, the result and the reason of a denied revocation by name', async () => {
        const translate = TestBed.inject(TranslateService);
        translate.setTranslation(language, translations(language));
        translate.use(language);
        auditEvents.list.mockReturnValue(of(page([
          event('r', { event_type: 'Revocation', result: 'Denied', reason: 'AlreadyRevoked' })
        ])));
        await open();

        const cells = rows()[0].textContent!;
        expected.forEach(name => expect(cells).toContain(name));
        expect(cells).not.toContain('AlreadyRevoked');
        expect(cells).not.toContain('audit.');
      });
    });
  });

  describe('without events', () => {
    beforeEach(async () => {
      auditEvents.list.mockReturnValue(of(page([])));
      await open();
    });

    it('says so, and shows no table', () => {
      expect(text('#audit-empty')).toContain('audit.empty');
      expect(element().querySelector('#audit-table')).toBeNull();
    });

    it('lets the auditor change the period', () => {
      button('audit-change-period-btn').click();

      expect(document.activeElement?.id).toBe('audit-from');
    });

    it('still says that the queries are recorded', () => {
      expect(text('#audit-footer')).toContain('audit.footer');
    });
  });

  describe('the next page', () => {
    const firstPage = page([event('e-1'), event('e-2')], 'cursor-1');

    it('is offered while the API says there are more', async () => {
      auditEvents.list.mockReturnValue(of(firstPage));
      await open();

      expect(button('audit-next-btn')).not.toBeNull();
    });

    it('is not offered on the last page', async () => {
      await open();

      expect(element().querySelector('#audit-next-btn')).toBeNull();
    });

    it('brings the older events with the cursor and the very same period, adding them to the ones shown', async () => {
      auditEvents.list
        .mockReturnValueOnce(of(firstPage))
        .mockReturnValueOnce(of(page([event('e-3')])));
      await open();

      button('audit-next-btn').click();
      await settle();

      expect(auditEvents.list).toHaveBeenCalledTimes(2);
      expect(auditEvents.list.mock.calls[1][1]).toBe('cursor-1');
      expect(auditEvents.list.mock.calls[1][0]).toBe(auditEvents.list.mock.calls[0][0]);
      expect(rows().map(row => row.textContent)).toEqual([
        expect.stringContaining('i-e-1'), expect.stringContaining('i-e-2'), expect.stringContaining('i-e-3')
      ]);
    });

    it('disappears once the last page has arrived', async () => {
      auditEvents.list
        .mockReturnValueOnce(of(firstPage))
        .mockReturnValueOnce(of(page([event('e-3')])));
      await open();

      button('audit-next-btn').click();
      await settle();

      expect(element().querySelector('#audit-next-btn')).toBeNull();
    });

    it('keeps the query of the listing even if the date fields change afterwards', async () => {
      auditEvents.list
        .mockReturnValueOnce(of(firstPage))
        .mockReturnValueOnce(of(page([event('e-3')])));
      await open();
      const firstPeriod = auditEvents.list.mock.calls[0][0];

      setDates('2026-11-01', '2026-11-05');
      button('audit-next-btn').click();
      await settle();

      expect(auditEvents.list.mock.calls[1][0]).toBe(firstPeriod);
    });

    it('is not asked twice while one is on its way', async () => {
      const pending = new Subject<AuditEventsPage>();
      auditEvents.list.mockReturnValueOnce(of(firstPage)).mockReturnValueOnce(pending.asObservable());
      await open();

      button('audit-next-btn').click();
      fixture.detectChanges();

      expect(button('audit-next-btn').disabled).toBe(true);
      button('audit-next-btn').click();
      expect(auditEvents.list).toHaveBeenCalledTimes(2);
    });

    it('keeps the rows already shown, and the next page to retry, when the API fails', async () => {
      auditEvents.list
        .mockReturnValueOnce(of(firstPage))
        .mockReturnValueOnce(failsLater(problem('rate_limited', 429, { 'Retry-After': '3' })));
      await open();

      button('audit-next-btn').click();
      await settle();

      expect(rows()).toHaveLength(2);
      expect(button('audit-next-btn')).not.toBeNull();
      expect(text('#audit-error')).toContain('audit.error.rate_limited');
    });
  });

  describe('when the API answers an error', () => {
    // PRD EUD-331 §5, row by row.
    it.each([
      ['period_archived', 409, 'audit.error.period_archived'],
      // A 400 is about the period only with a violation of from or to (ac AC-11): without one, it is generic.
      ['BAD_REQUEST', 400, 'audit.error.generic'],
      ['unknown_event_type', 400, 'audit.error.generic'],
      ['insufficient_permission', 403, 'audit.error.no_access'],
      ['tenant_mismatch', 403, 'audit.error.no_access'],
      ['tenant_not_resolved', 403, 'audit.error.no_access'],
      ['invalid_token', 401, 'audit.error.session_expired'],
      ['authentication_error', 401, 'audit.error.session_expired'],
      ['service_unavailable', 503, 'audit.error.generic'],
    ])('shows the message of %s (status %s)', async (type, status, key) => {
      auditEvents.list.mockReturnValue(failsLater(problem(type, status)));
      await open();

      expect(text('#audit-error')).toContain(key);
      expect(element().querySelector('#audit-table')).toBeNull();
      expect(element().querySelector('#audit-empty')).toBeNull();
    });

    it('explains the period when the API rejects it (AC-11)', async () => {
      const error = new HttpErrorResponse({
        status: 400,
        error: { type: 'BAD_REQUEST', violations: [{ field: 'from', message: 'The period must not exceed 31 days' }] }
      });
      auditEvents.list.mockReturnValue(failsLater(error));
      await open();

      expect(text('#audit-error')).toContain('audit.error.bad_request');
    });

    it('tells how many seconds to wait when it is rate limited (AC-08)', async () => {
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation('en', { audit: { error: { rate_limited: 'Try again in {{seconds}} seconds.' } } });
      translate.use('en');
      auditEvents.list.mockReturnValue(failsLater(problem('rate_limited', 429, { 'Retry-After': '42' })));
      await open();

      expect(text('#audit-error')).toContain('Try again in 42 seconds.');
    });

    it('offers to sign in again only when the session has expired', async () => {
      auditEvents.list.mockReturnValue(failsLater(problem('invalid_token', 401)));
      await open();

      button('audit-login-btn').click();

      expect(authService.login).toHaveBeenCalledTimes(1);
    });

    it('offers no sign-in for the other errors', async () => {
      auditEvents.list.mockReturnValue(failsLater(problem('insufficient_permission', 403)));
      await open();

      expect(element().querySelector('#audit-login-btn')).toBeNull();
    });

    it('keeps the period chosen, and clears the message on the next query', async () => {
      auditEvents.list
        .mockReturnValueOnce(failsLater(problem('period_archived', 409)))
        .mockReturnValueOnce(of(page([event('e-9')])));
      await open();
      setDates('2026-11-01', '2026-11-10');

      button('audit-consult-btn').click();
      await settle();

      expect((element().querySelector('#audit-from') as HTMLInputElement).value).toBe('2026-11-01');
      expect(element().querySelector('#audit-error')).toBeNull();
      expect(rows()).toHaveLength(1);
    });
  });

  describe('choosing another period', () => {
    beforeEach(open);

    it('asks from the start of the first day to the end of the last one', async () => {
      setDates('2026-11-01', '2026-11-10');

      button('audit-consult-btn').click();
      await settle();

      const [{ period }, cursor] = auditEvents.list.mock.calls[1];
      expect(period.from).toEqual(new Date(2026, 10, 1));
      expect(period.to).toEqual(new Date(2026, 10, 11));
      expect(cursor).toBeUndefined();
    });

    it('asks up to now when the last day is today', async () => {
      setDates('2026-11-01', '2026-11-18');

      button('audit-consult-btn').click();
      await settle();

      expect(auditEvents.list.mock.calls[1][0].period.to).toEqual(NOW);
    });

    it('replaces the events shown with those of the new period', async () => {
      auditEvents.list.mockReturnValueOnce(of(page([event('other')])));
      setDates('2026-11-01', '2026-11-10');

      button('audit-consult-btn').click();
      await settle();

      expect(rows()).toHaveLength(1);
      expect(rows()[0].textContent).toContain('i-other');
    });

    // AC-04: the form explains it and does not query.
    it.each([
      ['a period of 40 days', '2026-10-05', '2026-11-18', 'audit.period.error.tooLong'],
      ['a period that starts 100 days ago', '2026-08-10', '2026-08-12', 'audit.period.error.tooOld'],
      ['a period that ends before it starts', '2026-11-10', '2026-11-01', 'audit.period.error.invalid'],
      ['an empty date', '', '2026-11-10', 'audit.period.error.invalid'],
    ])('refuses %s next to the field, without querying', (_name, from, to, key) => {
      setDates(from, to);

      expect(text('#audit-period-error')).toContain(key);
      expect(button('audit-consult-btn').disabled).toBe(true);
      button('audit-consult-btn').click();
      expect(auditEvents.list).toHaveBeenCalledTimes(1);
    });

    it('accepts a period of 20 days that includes events of 45 days ago', () => {
      setDates('2026-09-23', '2026-10-12');

      expect(element().querySelector('#audit-period-error')).toBeNull();
      expect(button('audit-consult-btn').disabled).toBe(false);
    });

    it('limits the date pickers to the days the API serves', () => {
      const from = element().querySelector('#audit-from') as HTMLInputElement;

      expect(from.max).toBe('2026-11-18');
      expect(from.min).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(from.min).getTime()).toBeLessThan(new Date('2026-11-18').getTime());
    });
  });

  // prd FR-11, AC-12 and §5, ac AC-01 to AC-13: one or several types of the whole catalogue, in the dropdown of the
  // organization filter of the credential list, resolved by the API (design AD-1, AD-3).
  describe('the event type filter', () => {
    type TypeFilter = { onTypesChange(chosen: string[]): void };
    const openTypes = async (): Promise<void> => {
      (element().querySelector('#audit-types .filter-dropdown-trigger') as HTMLButtonElement).click();
      await settle();
    };
    const options = (): string[] =>
      Array.from(document.querySelectorAll('.filter-dropdown-option')).map(option => option.textContent!.trim());
    const searchTypes = async (value: string): Promise<void> => {
      const input = document.querySelector('.filter-dropdown-search input') as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await settle();
    };
    const confirmTypes = async (): Promise<void> => {
      (document.querySelector('.filter-dropdown-footer [color="primary"]') as HTMLButtonElement).click();
      await settle();
    };
    const chooseTypes = async (...types: string[]): Promise<void> => {
      await openTypes();
      const checkboxes = Array.from(document.querySelectorAll('.filter-dropdown-option'));
      types.forEach(type => (checkboxes
        .find(option => option.textContent!.trim() === `audit.eventType.${type}`)!
        .querySelector('input[type="checkbox"]') as HTMLInputElement).click());
      await confirmTypes();
    };
    const clearTypes = async (): Promise<void> => {
      (element().querySelector('#audit-types .filter-dropdown-clear') as HTMLButtonElement).click();
      await settle();
    };
    const shownTypes = (): string[] => rows().map(row => row.cells[1].textContent!.trim());
    const chosenCount = (): string | undefined =>
      element().querySelector('#audit-types .filter-dropdown-count')?.textContent?.trim();
    const typeActor = (value: string): void => {
      const field = element().querySelector('#audit-actor') as HTMLInputElement;
      field.value = value;
      field.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const lastQuery = (): AuditQuery => auditEvents.list.mock.calls.at(-1)![0];
    const byName = (names: string[], language?: string): string[] =>
      [...names].sort((a, b) => a.localeCompare(b, language));
    const loaded = [
      event('e-1', { event_type: 'Revocation' }),
      event('e-2', { event_type: 'IssuanceCompleted' }),
      event('e-3', { event_type: 'Revocation' })
    ];

    describe('its options', () => {
      // ac AC-05: the catalogue, not the events loaded, so a type only in pages not loaded can be chosen.
      it('are every type of the catalogue, once each, by name, in alphabetical order, whatever is loaded', async () => {
        auditEvents.list.mockReturnValue(of(page(loaded)));
        await open();

        await openTypes();

        expect(AUDIT_EVENT_TYPES).toHaveLength(51);
        expect(options()).toEqual(byName(AUDIT_EVENT_TYPES.map(type => `audit.eventType.${type}`)));
        expect(document.querySelector('.filter-dropdown-search input')).not.toBeNull();
      });

      // ac AC-05 and EC-05, NFR-1: the names of each language, in its order; a change of language queries nothing.
      it.each([['es', 'en'], ['ca', 'fi']])('are named and sorted in %s, then in %s after a change', async (first, second) => {
        const translate = TestBed.inject(TranslateService);
        const names = (language: string): string[] => {
          const eventTypes = (translations(language)['audit'] as { eventType: Record<string, string> }).eventType;
          return byName(AUDIT_EVENT_TYPES.map(type => eventTypes[type]), language);
        };
        translate.setTranslation(first, translations(first));
        translate.setTranslation(second, translations(second));
        translate.use(first);
        await open();
        (fixture.componentInstance as unknown as TypeFilter).onTypesChange(['Revocation']);
        await settle();
        const queries = auditEvents.list.mock.calls.length;

        await openTypes();
        expect(options()).toEqual(names(first));
        await confirmTypes();
        const afterConfirm = auditEvents.list.mock.calls.length;

        translate.use(second);
        await settle();
        await openTypes();

        expect(options()).toEqual(names(second));
        expect(new Set(options()).size).toBe(51);
        expect(auditEvents.list).toHaveBeenCalledTimes(afterConfirm);
        expect(afterConfirm).toBe(queries + 1);
        expect(chosenCount()).toBe('1');
      });

      it('narrow to the ones whose name contains what is typed', async () => {
        await open();
        await openTypes();

        await searchTypes('revoc');

        expect(options()).toEqual(['audit.eventType.Revocation']);
      });
    });

    // ac AC-06: it never disappears, and it can be opened, chosen from and confirmed in every state.
    describe('the dropdown', () => {
      it('can be used while the first page is on its way, whose answer is then dropped', async () => {
        const firstPage = new Subject<AuditEventsPage>();
        auditEvents.list
          .mockReturnValueOnce(firstPage.asObservable())
          .mockReturnValueOnce(of(page([event('later', { event_type: 'Revocation' })])));
        await open();
        expect(element().querySelector('#audit-skeleton')).not.toBeNull();

        await chooseTypes('Revocation');
        firstPage.next(page([event('earlier')], 'cursor-old'));
        firstPage.complete();
        await settle();

        expect(auditEvents.list).toHaveBeenCalledTimes(2);
        expect(lastQuery().eventTypes).toEqual(['Revocation']);
        expect(rows().map(row => row.textContent)).toEqual([expect.stringContaining('i-later')]);
        expect(element().querySelector('#audit-next-btn')).toBeNull();
      });

      it('can be used when the API fails', async () => {
        auditEvents.list
          .mockReturnValueOnce(failsLater(problem('rate_limited', 429)))
          .mockReturnValueOnce(of(page([event('later', { event_type: 'Revocation' })])));
        await open();
        await settle();
        expect(element().querySelector('#audit-error')).not.toBeNull();

        await chooseTypes('Revocation');

        expect(auditEvents.list).toHaveBeenCalledTimes(2);
        expect(lastQuery().eventTypes).toEqual(['Revocation']);
        expect(element().querySelector('#audit-error')).toBeNull();
        expect(rows()).toHaveLength(1);
      });

      it('can be used when the period has no events', async () => {
        auditEvents.list.mockReturnValue(of(page([])));
        await open();
        expect(element().querySelector('#audit-empty')).not.toBeNull();

        await chooseTypes('Revocation');

        expect(auditEvents.list).toHaveBeenCalledTimes(2);
        expect(lastQuery().eventTypes).toEqual(['Revocation']);
      });
    });

    // ac AC-01, AC-02, AC-07, AC-08 and AC-13: «Confirmar» is a query, with what is on screen.
    it('«Confirmar» asks the API at once for the types, with the period and the actor on screen', async () => {
      auditEvents.list
        .mockReturnValueOnce(of(page(loaded)))
        .mockReturnValueOnce(of(page([event('e-9', { event_type: 'SystemAuthenticated' })])));
      await open();
      typeActor('  u-2 ');
      setDates('2026-11-01', '2026-11-10');

      await chooseTypes('SystemAuthenticated', 'Revocation');

      expect(auditEvents.list).toHaveBeenCalledTimes(2);
      const [query, cursor] = auditEvents.list.mock.calls[1];
      expect(query).toEqual({
        period: query.period, actorId: 'u-2', eventTypes: ['SystemAuthenticated', 'Revocation']
      });
      expect(query.period.from).toEqual(new Date(2026, 10, 1));
      expect(cursor).toBeUndefined();
      expect(shownTypes()).toEqual(['audit.eventType.SystemAuthenticated']);
      expect(chosenCount()).toBe('2');
    });

    // ac AC-13, PRD §5: the section never hides a row the API has sent.
    it('shows every row the API answers, without filtering them in the browser', async () => {
      auditEvents.list.mockReturnValueOnce(of(page(loaded))).mockReturnValueOnce(of(page(loaded, 'cursor-1')));
      await open();

      await chooseTypes('Revocation');

      expect(rows()).toHaveLength(3);
      expect(element().querySelector('#audit-empty-in-loaded')).toBeNull();
    });

    // D2: «Confirmar» is an action of the auditor, also when the choice is the same.
    it('«Confirmar» asks again with the same types', async () => {
      await open();
      await chooseTypes('Revocation');

      await openTypes();
      await confirmTypes();

      expect(auditEvents.list).toHaveBeenCalledTimes(3);
      expect(lastQuery().eventTypes).toEqual(['Revocation']);
    });

    // ac AC-08: an invalid period holds the types back, chosen, for the next query.
    it('does not ask with an invalid period: the types stay chosen and go with the next «Consultar»', async () => {
      auditEvents.list.mockReturnValue(of(page(loaded)));
      await open();
      setDates('2026-11-10', '2026-11-01');

      await chooseTypes('Revocation');

      expect(auditEvents.list).toHaveBeenCalledTimes(1);
      expect(chosenCount()).toBe('1');
      expect(element().querySelector('#audit-period-error')).not.toBeNull();
      expect(rows()).toHaveLength(3);
      expect(element().querySelector('#audit-empty-filtered')).toBeNull();

      setDates('2026-11-01', '2026-11-10');
      button('audit-consult-btn').click();
      await settle();

      expect(lastQuery().eventTypes).toEqual(['Revocation']);
    });

    // ac AC-09: clearing the chip is a query too, without types.
    it('clearing the chip asks at once without types', async () => {
      await open();
      await chooseTypes('Revocation');
      typeActor('u-1');

      await clearTypes();

      expect(auditEvents.list).toHaveBeenCalledTimes(3);
      expect(lastQuery()).toEqual({ period: auditEvents.list.mock.calls[1][0].period, actorId: 'u-1' });
      expect(lastQuery().eventTypes).toBeUndefined();
      expect(chosenCount()).toBeUndefined();
    });

    // ac EC-01 and EC-02, D1: «Confirmar» and clearing the chip are not held back by a request on its way; the
    // latest wins and the earlier answer is dropped.
    describe('with a request on its way', () => {
      it('«Confirmar» launches its own, and the answer of the earlier one is dropped', async () => {
        const earlierNextPage = new Subject<AuditEventsPage>();
        auditEvents.list
          .mockReturnValueOnce(of(page(loaded, 'cursor-1')))
          .mockReturnValueOnce(earlierNextPage.asObservable())
          .mockReturnValueOnce(of(page([event('later', { event_type: 'Revocation' })])));
        await open();
        button('audit-next-btn').click();
        fixture.detectChanges();

        await chooseTypes('Revocation');
        earlierNextPage.next(page([event('earlier')], 'cursor-2'));
        earlierNextPage.complete();
        await settle();

        expect(lastQuery().eventTypes).toEqual(['Revocation']);
        expect(rows().map(row => row.textContent)).toEqual([expect.stringContaining('i-later')]);
        expect(element().querySelector('#audit-next-btn')).toBeNull();
        expect(button('audit-consult-btn').disabled).toBe(false);
      });

      it('clearing the chip launches its own, and the answer of the earlier one is dropped', async () => {
        const earlier = new Subject<AuditEventsPage>();
        auditEvents.list
          .mockReturnValueOnce(of(page(loaded)))
          .mockReturnValueOnce(of(page(loaded, 'cursor-1')))
          .mockReturnValueOnce(earlier.asObservable())
          .mockReturnValueOnce(of(page([event('later')])));
        await open();
        await chooseTypes('Revocation');
        button('audit-next-btn').click();
        fixture.detectChanges();

        await clearTypes();
        earlier.next(page([event('earlier')]));
        earlier.complete();
        await settle();

        expect(lastQuery().eventTypes).toBeUndefined();
        expect(rows().map(row => row.textContent)).toEqual([expect.stringContaining('i-later')]);
        expect(button('audit-consult-btn').disabled).toBe(false);
      });
    });

    // ac AC-04 and AC-12: the cursor belongs to the active query, types included; the count grows.
    it('goes with the next page, which adds the rows the API sends and grows the count', async () => {
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation('en', { audit: { resultsCount: '{{count}} events', resultsCountMore: '{{count}}+ events' } });
      translate.use('en');
      auditEvents.list
        .mockReturnValueOnce(of(page(loaded)))
        .mockReturnValueOnce(of(page([event('e-1', { event_type: 'Revocation' })], 'cursor-1')))
        .mockReturnValueOnce(of(page([event('e-4', { event_type: 'Revocation' })])));
      await open();
      await chooseTypes('Revocation');
      expect(text('#audit-count').trim()).toBe('1+ events');
      typeActor('someone-else');

      button('audit-next-btn').click();
      await settle();

      const [query, cursor] = auditEvents.list.mock.calls[2];
      expect(cursor).toBe('cursor-1');
      expect(query).toBe(auditEvents.list.mock.calls[1][0]);
      expect(query.eventTypes).toEqual(['Revocation']);
      expect(rows()).toHaveLength(2);
      expect(text('#audit-count').trim()).toBe('2 events');
    });

    // ac AC-03: a new period keeps the types.
    it('goes with a new period', async () => {
      await open();
      await chooseTypes('Revocation');

      setDates('2026-10-20', '2026-11-18');
      button('audit-consult-btn').click();
      await settle();

      expect(lastQuery().eventTypes).toEqual(['Revocation']);
      expect(lastQuery().period.from).toEqual(new Date(2026, 9, 20));
      expect(chosenCount()).toBe('1');
    });

    // ac AC-11: the actor of a row goes with the types of the active query, and the controls go back to them.
    it('stays with the actor of a row: the types of the active query, not the ones chosen since', async () => {
      auditEvents.list.mockReturnValue(of(page(loaded)));
      await open();
      await chooseTypes('Revocation');
      setDates('2026-11-10', '2026-11-01');
      await chooseTypes('IssuanceCompleted');
      expect(chosenCount()).toBe('2');

      (rows()[0].querySelector('.audit__filter-actor') as HTMLButtonElement).click();
      await settle();

      const active = auditEvents.list.mock.calls[1][0];
      expect(lastQuery()).toEqual({ period: active.period, actorId: 'u-1', eventTypes: ['Revocation'] });
      expect(chosenCount()).toBe('1');
    });

    // ac AC-10 and AC-12: a type without events gives the empty state of the filters, with the dropdown at hand.
    it('without events gives the empty state of the filters, and «Quitar filtros» asks without actor nor types', async () => {
      auditEvents.list
        .mockReturnValueOnce(of(page(loaded)))
        .mockReturnValueOnce(of(page([])))
        .mockReturnValueOnce(of(page(loaded)));
      await open();
      typeActor('u-1');

      await chooseTypes('AuditWriteDenied');

      expect(text('#audit-empty-filtered')).toContain('audit.emptyFiltered');
      expect(element().querySelector('#audit-empty')).toBeNull();
      expect(element().querySelector('#audit-count')).toBeNull();
      expect(element().querySelector('#audit-types')).not.toBeNull();

      button('audit-clear-filters-btn').click();
      await settle();

      const [filtered] = auditEvents.list.mock.calls[1];
      const [query, cursor] = auditEvents.list.mock.calls[2];
      expect(query).toEqual({ period: filtered.period });
      expect(cursor).toBeUndefined();
      expect((element().querySelector('#audit-actor') as HTMLInputElement).value).toBe('');
      expect(chosenCount()).toBeUndefined();
      expect(rows()).toHaveLength(3);
    });

    // ac AC-12: types alone are filters too.
    it('alone, without events, give the empty state of the filters, not the one of the period', async () => {
      auditEvents.list.mockReturnValueOnce(of(page(loaded))).mockReturnValueOnce(of(page([])));
      await open();

      await chooseTypes('AuditWriteDenied');

      expect(element().querySelector('#audit-empty-filtered')).not.toBeNull();
      expect(element().querySelector('#audit-empty')).toBeNull();
    });

    // ac EC-04: the whole catalogue at once.
    it('can be all the types of the catalogue at once', async () => {
      await open();

      (fixture.componentInstance as unknown as TypeFilter).onTypesChange([...AUDIT_EVENT_TYPES]);
      await settle();

      expect(lastQuery().eventTypes).toEqual([...AUDIT_EVENT_TYPES]);
      expect(chosenCount()).toBe('51');
    });

    // ac ES-01: an error keeps the dropdown with the choice, to change it or confirm it again.
    it('keeps the choice in the dropdown when the API fails', async () => {
      auditEvents.list
        .mockReturnValueOnce(of(page(loaded)))
        .mockReturnValueOnce(failsLater(problem('rate_limited', 429, { 'Retry-After': '7' })));
      await open();

      await chooseTypes('Revocation');
      await settle();

      expect(text('#audit-error')).toContain('audit.error.rate_limited');
      expect(chosenCount()).toBe('1');
      expect(element().querySelector('#audit-types')).not.toBeNull();
    });

    // ac ES-03: a failed next page is retried with the same query, types included, and the same cursor.
    it('goes with the retry of a next page that failed', async () => {
      auditEvents.list
        .mockReturnValueOnce(of(page(loaded)))
        .mockReturnValueOnce(of(page(loaded, 'cursor-1')))
        .mockReturnValueOnce(failsLater(problem('rate_limited', 429)))
        .mockReturnValueOnce(of(page([event('e-4', { event_type: 'Revocation' })])));
      await open();
      await chooseTypes('Revocation');
      button('audit-next-btn').click();
      await settle();
      await settle();
      expect(rows()).toHaveLength(3);

      button('audit-next-btn').click();
      await settle();

      const [query, cursor] = auditEvents.list.mock.calls[3];
      expect(query).toBe(auditEvents.list.mock.calls[1][0]);
      expect(cursor).toBe('cursor-1');
      expect(rows()).toHaveLength(4);
    });
  });

  // prd FR-10, ac AC-03 and AC-04: the exact actor.id, typed or taken from a row, resolved by the API.
  describe('the actor filter', () => {
    const actorField = (): HTMLInputElement => element().querySelector('#audit-actor') as HTMLInputElement;
    const typeActor = (value: string): void => {
      actorField().value = value;
      actorField().dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const rowFilter = (index: number): HTMLButtonElement | null =>
      rows()[index].querySelector('.audit__filter-actor');
    const lastQuery = (): AuditQuery => auditEvents.list.mock.calls.at(-1)![0];

    describe('typed', () => {
      beforeEach(open);

      it('is sent with «Consultar», without the spaces around it', async () => {
        typeActor('  did:key:z6Mk-1 ');
        expect(auditEvents.list).toHaveBeenCalledTimes(1);

        button('audit-consult-btn').click();
        await settle();

        expect(lastQuery().actorId).toBe('did:key:z6Mk-1');
      });

      it('is not sent when it is blank', async () => {
        typeActor('   ');

        button('audit-consult-btn').click();
        await settle();

        expect(lastQuery().actorId).toBeUndefined();
      });

      it('accepts no more than the 200 characters the API accepts', () => {
        expect(actorField().getAttribute('maxlength')).toBe('200');
        expect(actorField().placeholder).toBe('audit.filters.actorHint');
      });

      // prd AC-13: the actor goes with the period, and no types while none is chosen.
      it('goes with the period, alone', async () => {
        typeActor('u-1');

        button('audit-consult-btn').click();
        await settle();

        expect(lastQuery()).toEqual({ period: lastQuery().period, actorId: 'u-1' });
      });
    });

    it('is kept for the next page (AC-03)', async () => {
      await open();
      auditEvents.list
        .mockReturnValueOnce(of(page([event('e-2')], 'cursor-1')))
        .mockReturnValueOnce(of(page([event('e-3')])));
      typeActor('u-1');
      button('audit-consult-btn').click();
      await settle();

      typeActor('someone-else');
      button('audit-next-btn').click();
      await settle();

      const [query, cursor] = auditEvents.list.mock.calls[2];
      expect(cursor).toBe('cursor-1');
      expect(query.actorId).toBe('u-1');
    });

    describe('from a row', () => {
      const named = event('e-1', { actor: { kind: 'Person', id: 'u-1', name: 'Ana Pérez' } });

      it('queries at once with the actor.id, not the name the cell shows', async () => {
        auditEvents.list.mockReturnValue(of(page([named])));
        await open();

        rowFilter(0)!.click();
        await settle();

        expect(auditEvents.list).toHaveBeenCalledTimes(2);
        expect(lastQuery().actorId).toBe('u-1');
        expect(actorField().value).toBe('u-1');
      });

      it('has an accessible name and can be reached with the keyboard', async () => {
        auditEvents.list.mockReturnValue(of(page([named])));
        await open();

        expect(rowFilter(0)!.getAttribute('aria-label')).toBe('audit.filters.byActor');
        expect(rowFilter(0)!.tabIndex).toBeGreaterThanOrEqual(0);
        expect(rowFilter(0)!.textContent!.trim()).toBe('');
      });

      // ac EC-07: the period of the listing, whatever the controls hold, and the controls back to it.
      it('keeps the active period, even with other dates not applied, and puts the controls back', async () => {
        auditEvents.list.mockReturnValue(of(page([named])));
        await open();
        const active = auditEvents.list.mock.calls[0][0];
        const activeFrom = (element().querySelector('#audit-from') as HTMLInputElement).value;

        setDates('2026-11-10', '2026-11-01');
        rowFilter(0)!.click();
        await settle();

        expect(lastQuery().period).toBe(active.period);
        expect((element().querySelector('#audit-from') as HTMLInputElement).value).toBe(activeFrom);
        expect((element().querySelector('#audit-to') as HTMLInputElement).value).toBe('2026-11-18');
        expect(element().querySelector('#audit-period-error')).toBeNull();
      });

      it('replaces the actor typed before', async () => {
        auditEvents.list.mockReturnValue(of(page([named])));
        await open();
        typeActor('someone-else');

        rowFilter(0)!.click();
        await settle();

        expect(lastQuery().actorId).toBe('u-1');
        expect(actorField().value).toBe('u-1');
      });

      // ac EC-01: the API does not limit actor.id when it is written, but rejects a longer actor_id.
      it('is not offered for an identifier longer than 200 characters', async () => {
        auditEvents.list.mockReturnValue(of(page([
          event('long', { actor: { kind: 'System', id: 'x'.repeat(201) } }),
          event('max', { actor: { kind: 'System', id: 'y'.repeat(200) } })
        ])));
        await open();

        expect(rowFilter(0)).toBeNull();
        expect(rowFilter(1)).not.toBeNull();
      });

      // ac EC-04: one query at a time.
      it('is disabled while a query is on its way', async () => {
        const pending = new Subject<AuditEventsPage>();
        auditEvents.list.mockReturnValueOnce(of(page([named], 'cursor-1'))).mockReturnValueOnce(pending.asObservable());
        await open();

        button('audit-next-btn').click();
        fixture.detectChanges();

        expect(rowFilter(0)!.disabled).toBe(true);
      });

      // ac ES-02: the message with the seconds, and the controls with the query that was launched, to repeat it.
      it('tells how long to wait when rate limited, keeping the controls with the actor', async () => {
        auditEvents.list
          .mockReturnValueOnce(of(page([named])))
          .mockReturnValueOnce(failsLater(problem('rate_limited', 429, { 'Retry-After': '7' })));
        await open();

        rowFilter(0)!.click();
        await settle();
        await settle();

        expect(text('#audit-error')).toContain('audit.error.rate_limited');
        expect(actorField().value).toBe('u-1');
        expect(button('audit-consult-btn').disabled).toBe(false);
      });
    });
  });

  // prd FR-12 and AC-14, ac AC-07: how many events are loaded and whether there are more, as in the list of
  // credentials.
  describe('the count', () => {
    const useCountTexts = (): void => {
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation('en', { audit: { resultsCount: '{{count}} events', resultsCountMore: '{{count}}+ events' } });
      translate.use('en');
    };

    it('tells how many are loaded and that there are more, and grows with the next page', async () => {
      useCountTexts();
      auditEvents.list
        .mockReturnValueOnce(of(page([event('e-1'), event('e-2')], 'cursor-1')))
        .mockReturnValueOnce(of(page([event('e-3')])));
      await open();

      expect(text('#audit-count').trim()).toBe('2+ events');

      button('audit-next-btn').click();
      await settle();

      expect(text('#audit-count').trim()).toBe('3 events');
    });

    it('is not shown while the first page is on its way', () => {
      auditEvents.list.mockReturnValue(new Subject<AuditEventsPage>().asObservable());
      fixture = TestBed.createComponent(AuditComponent);
      fixture.detectChanges();

      expect(element().querySelector('#audit-count')).toBeNull();
    });

    it('is not shown without events, nor when the first page fails', async () => {
      auditEvents.list.mockReturnValueOnce(of(page([]))).mockReturnValueOnce(failsLater(problem('rate_limited', 429)));
      await open();
      expect(element().querySelector('#audit-count')).toBeNull();

      button('audit-consult-btn').click();
      await settle();
      await settle();

      expect(element().querySelector('#audit-error')).not.toBeNull();
      expect(element().querySelector('#audit-count')).toBeNull();
    });

    // ac ES-01: the rows already loaded stay, and so does their count.
    it('stays with the rows loaded when the next page fails', async () => {
      useCountTexts();
      auditEvents.list
        .mockReturnValueOnce(of(page([event('e-1'), event('e-2')], 'cursor-1')))
        .mockReturnValueOnce(failsLater(problem('rate_limited', 429)));
      await open();

      button('audit-next-btn').click();
      await settle();
      await settle();

      expect(element().querySelector('#audit-error')).not.toBeNull();
      expect(text('#audit-count').trim()).toBe('2+ events');
    });
  });

  // prd FR-09 and AC-15, ac AC-08: an empty listing says whether it is the period or the filters, and the filters
  // can be cleared.
  describe('the empty state of the filters', () => {
    const typeActor = (value: string): void => {
      const field = element().querySelector('#audit-actor') as HTMLInputElement;
      field.value = value;
      field.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };

    beforeEach(async () => {
      auditEvents.list.mockReturnValue(of(page([])));
      await open();
    });

    it('is shown, instead of the one of the period, when the active query has filters', async () => {
      typeActor('nobody');
      button('audit-consult-btn').click();
      await settle();

      expect(text('#audit-empty-filtered')).toContain('audit.emptyFiltered');
      expect(button('audit-clear-filters-btn').textContent).toContain('audit.clearFilters');
      expect(element().querySelector('#audit-empty')).toBeNull();
    });

    it('is not shown without filters: the period has no events', () => {
      expect(text('#audit-empty')).toContain('audit.empty');
      expect(element().querySelector('#audit-empty-filtered')).toBeNull();
    });

    // ac EC-06: the active query decides, not a filter typed and not applied.
    it('depends on the query of the listing, not on a filter typed and not applied', () => {
      typeActor('nobody');

      expect(element().querySelector('#audit-empty')).not.toBeNull();
      expect(element().querySelector('#audit-empty-filtered')).toBeNull();
    });

    it('«Quitar filtros» asks the same period without filters, at once, and empties the filters', async () => {
      typeActor('nobody');
      button('audit-consult-btn').click();
      await settle();
      const filtered = auditEvents.list.mock.calls[1][0];

      button('audit-clear-filters-btn').click();
      await settle();

      expect(auditEvents.list).toHaveBeenCalledTimes(3);
      const [query, cursor] = auditEvents.list.mock.calls[2];
      expect(query.period).toBe(filtered.period);
      expect(query).toEqual({ period: filtered.period });
      expect(cursor).toBeUndefined();
      expect((element().querySelector('#audit-actor') as HTMLInputElement).value).toBe('');
      expect(element().querySelector('#audit-empty')).not.toBeNull();
    });
  });

  // prd FR-13 and AC-16, ac AC-09: the same «Ir al inicio» as the access denied notice, to the page the portal
  // opens after signing in (Tech Lead, 2026-12-09): `/home` is the sign-in page.
  describe('«Ir al inicio»', () => {
    const home = (): HTMLAnchorElement => element().querySelector('#audit-home') as HTMLAnchorElement;

    it('leads to the start page of the portal, with the text of the access denied notice', async () => {
      await open();

      expect(home().getAttribute('href')).toBe('/organization/credentials');
      expect(home().textContent).toContain('audit.denied.home');
      expect(home().closest('header')).not.toBeNull();
    });

    it('is still there with filters applied and more pages loaded', async () => {
      auditEvents.list
        .mockReturnValueOnce(of(page([event('e-1')])))
        .mockReturnValueOnce(of(page([event('e-2')], 'cursor-1')))
        .mockReturnValueOnce(of(page([event('e-3')])));
      await open();
      (rows()[0].querySelector('.audit__filter-actor') as HTMLButtonElement).click();
      await settle();
      button('audit-next-btn').click();
      await settle();

      expect(rows()).toHaveLength(2);
      expect(home().getAttribute('href')).toBe('/organization/credentials');
    });
  });

  // ac EC-05: an answer to an earlier query never overwrites the listing of a later one. The buttons are disabled
  // while a query is on its way (ac EC-04), so two queries are started here through the component itself.
  describe('an answer to an earlier query', () => {
    type Dates = { from: string; to: string };
    type Loader = { load(query: AuditQuery, dates: Dates): Promise<void>; loadMore(): Promise<void> };
    const component = (): Loader => fixture.componentInstance as unknown as Loader;
    const dates: Dates = { from: '2026-11-01', to: '2026-11-10' };
    const loader = () => ({
      load: (query: AuditQuery) => component().load(query, dates),
      loadMore: () => component().loadMore()
    });
    const query = (actorId: string): AuditQuery =>
      ({ period: { from: new Date(2026, 10, 1), to: new Date(2026, 10, 11) }, actorId });
    // Called from the test, outside Angular's zone, the failure of `failsLater` is not awaited by `whenStable()`:
    // wait for the next turn, so that it has arrived before the checks.
    const afterTheEarlierFails = async (): Promise<void> => {
      await settle();
      await new Promise<void>(resolve => setTimeout(resolve));
      await settle();
    };

    it('is dropped when it is the next page of the earlier query', async () => {
      auditEvents.list.mockReturnValueOnce(of(page([event('e-1')], 'cursor-1')));
      await open();
      const earlierNextPage = new Subject<AuditEventsPage>();
      auditEvents.list
        .mockReturnValueOnce(earlierNextPage.asObservable())
        .mockReturnValueOnce(of(page([event('later')])));

      void loader().loadMore();
      void loader().load(query('u-later'));
      await settle();
      earlierNextPage.next(page([event('earlier')], 'cursor-2'));
      earlierNextPage.complete();
      await settle();

      expect(auditEvents.list.mock.calls[1][1]).toBe('cursor-1');
      expect(rows().map(row => row.textContent)).toEqual([expect.stringContaining('i-later')]);
      expect(element().querySelector('#audit-next-btn')).toBeNull();
      expect(button('audit-consult-btn').disabled).toBe(false);
    });

    it('is dropped when the next page of the earlier query fails', async () => {
      auditEvents.list.mockReturnValueOnce(of(page([event('e-1')], 'cursor-1')));
      await open();
      // The next page fails on the next turn, after the later query has already answered.
      auditEvents.list
        .mockReturnValueOnce(failsLater(problem('rate_limited', 429)))
        .mockReturnValueOnce(of(page([event('later')])));

      void loader().loadMore();
      void loader().load(query('u-later'));
      await afterTheEarlierFails();

      expect(rows().map(row => row.textContent)).toEqual([expect.stringContaining('i-later')]);
      expect(element().querySelector('#audit-error')).toBeNull();
      expect(button('audit-consult-btn').disabled).toBe(false);
    });

    it('is dropped when it arrives after the answer of the later one', async () => {
      await open();
      const earlier = new Subject<AuditEventsPage>();
      const later = new Subject<AuditEventsPage>();
      auditEvents.list.mockReturnValueOnce(earlier.asObservable()).mockReturnValueOnce(later.asObservable());

      void loader().load(query('u-earlier'));
      void loader().load(query('u-later'));
      later.next(page([event('later')]));
      later.complete();
      await settle();
      earlier.next(page([event('earlier')], 'cursor-old'));
      earlier.complete();
      await settle();

      expect(rows().map(row => row.textContent)).toEqual([expect.stringContaining('i-later')]);
      expect(element().querySelector('#audit-next-btn')).toBeNull();
    });

    it('is dropped when it is an error', async () => {
      await open();
      // The earlier one fails on the next turn, after the later one has already answered.
      auditEvents.list
        .mockReturnValueOnce(failsLater(problem('rate_limited', 429)))
        .mockReturnValueOnce(of(page([event('later')])));

      void loader().load(query('u-earlier'));
      void loader().load(query('u-later'));
      await afterTheEarlierFails();

      expect(rows()).toHaveLength(1);
      expect(element().querySelector('#audit-error')).toBeNull();
      expect(button('audit-consult-btn').disabled).toBe(false);
    });
  });
});

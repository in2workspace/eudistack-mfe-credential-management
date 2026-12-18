import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CredentialManagementComponent } from './credential-management.component';
import { SESSION_EXPIRED_REDIRECT_KEY, SESSION_EXPIRED_REDIRECT_MS } from 'src/app/core/services/session-expiry.service';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Router, ActivatedRoute, RouterModule, convertToParamMap, ParamMap } from '@angular/router';
import { AuthService } from 'src/app/core/services/auth.service';
import { RoleType } from 'src/app/core/models/enums/auth-rol-type.enum';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { CredentialActionsService } from '../credential-details/services/credential-actions.service';
import { CredentialDetailsDrawerComponent, CredentialDetailsDrawerData } from '../credential-details/credential-details-drawer/credential-details-drawer.component';
import { signal } from '@angular/core';
import { Location } from '@angular/common';
import { IssuanceQueryService } from 'src/app/core/services/issuance-query.service';
import { IssuanceFilters, IssuanceList, IssuanceSearchCriterion, IssuanceSummary } from 'src/app/core/models/dto/issuance-query.dto';
import { AttestationCatalogService } from 'src/app/core/services/attestation-catalog.service';
import { CredentialListStateService } from './services/credential-list-state.service';
import { CredentialIssuerMetadataService } from 'src/app/core/services/credential-issuer-metadata.service';
import { CredentialConfigurationDto } from 'src/app/core/models/dto/credential-issuer-metadata.dto';
import { By } from '@angular/platform-browser';
import { IssuanceSearchComponent } from './components/issuance-search/issuance-search.component';

const ID = '3f1c2a9e-7b4d-4e2a-9c1f-5d6e7f8a9b0c';

const summary = (overrides: Partial<IssuanceSummary> = {}): IssuanceSummary => ({
  id: ID,
  organization_identifier: 'VATES-B00000000',
  credential_configuration_id: 'doctor.sd.1',
  life_cycle_status: 'VALID',
  subject: 'María García López',
  email: 'maria.garcia@red-logistica.example',
  delivery: 'email',
  valid_from: '2026-10-01T09:12:44Z',
  valid_until: '2027-10-01T09:12:44Z',
  created: '2026-10-01T09:10:02Z',
  updated: '2026-10-01T09:12:44Z',
  ...overrides,
});

const CONFIGURATIONS: Record<string, CredentialConfigurationDto> = {
  'doctor.sd.1': { format: 'dc+sd-jwt', credential_metadata: { display: [{ name: 'Médico', locale: 'es' }, { name: 'Doctor ID', locale: 'en' }], claims: [] } },
  'label.w3c.1': { format: 'jwt_vc_json', credential_metadata: { display: [{ name: 'Etiqueta', locale: 'es' }], claims: [] } },
  'bare.sd.1': { format: 'dc+sd-jwt' },
};

describe('CredentialManagementComponent', () => {
  let queryParamMap$: BehaviorSubject<ParamMap>;
  let component: CredentialManagementComponent;
  let fixture: ComponentFixture<CredentialManagementComponent>;
  let authService: jest.Mocked<any>;
  let router: Router;
  let calls: { kind: 'list' | 'search'; criterion?: IssuanceSearchCriterion; filters: IssuanceFilters; cursor?: string; response: Subject<IssuanceList> }[];
  let catalogNames: Subject<string[]>;
  let configurations: ReturnType<typeof signal<Record<string, CredentialConfigurationDto> | null>>;
  let metadataService: { getAllConfigurations: () => unknown; getDisplayName: jest.Mock; loadMetadata: jest.Mock };

  /** Answers the latest request of the list with a page. */
  const answer = (list: IssuanceList): void => {
    const response = calls[calls.length - 1].response;
    response.next(list);
    response.complete();
    fixture.detectChanges();
  };
  const fail = (status: number, type?: string): void => {
    calls[calls.length - 1].response.error(new HttpErrorResponse({ status, error: type ? { type } : null }));
    fixture.detectChanges();
  };
  const el = (selector: string): HTMLElement | null => fixture.nativeElement.querySelector(selector);
  const headers = (): string[] =>
    Array.from(fixture.nativeElement.querySelectorAll('th') as NodeListOf<HTMLElement>).map(th => th.textContent!.trim());

  beforeEach(async () => {
    // SessionExpiryService remembers its last sign-in in sessionStorage: each test starts without one.
    sessionStorage.clear();
    calls = [];
    catalogNames = new Subject<string[]>();
    queryParamMap$ = new BehaviorSubject(convertToParamMap({}));
    authService = {
      roleType: signal(RoleType.TENANT_ADMIN),
      tenantType: signal('multi_org'),
      login: jest.fn(),
    } as jest.Mocked<any>;
    configurations = signal<Record<string, CredentialConfigurationDto> | null>(CONFIGURATIONS);
    // Same rule as CredentialIssuerMetadataService.getDisplayName (tested in its own spec).
    metadataService = {
      getAllConfigurations: () => configurations(),
      getDisplayName: jest.fn((id: string, lang: string) => {
        const displays = configurations()?.[id]?.credential_metadata?.display;
        return displays?.find(display => display.locale === lang)?.name ?? displays?.find(display => display.locale === 'en')?.name ?? displays?.[0]?.name;
      }),
      loadMetadata: jest.fn(() => of(void 0)),
    };

    await TestBed.configureTestingModule({
      imports: [
        NoopAnimationsModule,
        RouterModule.forRoot([]),
        TranslateModule.forRoot({}),
        CredentialManagementComponent,
      ],
      providers: [
        TranslateService,
        { provide: AuthService, useValue: authService },
        { provide: CredentialIssuerMetadataService, useValue: metadataService },
        { provide: AttestationCatalogService, useValue: { searchIdentifierNames: jest.fn(() => catalogNames) } },
        {
          provide: IssuanceQueryService,
          useValue: {
            list: (filters: IssuanceFilters, cursor?: string) => {
              const response = new Subject<IssuanceList>();
              calls.push({ kind: 'list', filters, cursor, response });
              return response;
            },
            search: (criterion: IssuanceSearchCriterion, filters: IssuanceFilters, cursor?: string) => {
              const response = new Subject<IssuanceList>();
              calls.push({ kind: 'search', criterion, filters, cursor, response });
              return response;
            },
          },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: { get: () => '1' }, queryParamMap: convertToParamMap({}) },
            queryParamMap: queryParamMap$.asObservable(),
          },
        },
        provideHttpClient(),
      ],
    }).compileComponents();

    TestBed.inject(TranslateService).use('es');
    router = TestBed.inject(Router);
    jest.spyOn(router, 'navigate');
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(CredentialManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('roles', () => {
    it('lets a multi-organization tenant admin write and issue on behalf', () => {
      expect(component.canWrite()).toBe(true);
      expect(component.isAdminOrganizationIdentifier()).toBe(true);
    });

    it('does not let the platform read-only administrator write', () => {
      authService.roleType.set(RoleType.SYSADMIN_READONLY);

      expect(component.canWrite()).toBe(false);
      expect(component.isAdminOrganizationIdentifier()).toBe(false);
    });

    it('lets any other role write but not issue on behalf', () => {
      authService.roleType.set(RoleType.LEAR);

      expect(component.canWrite()).toBe(true);
      expect(component.isAdminOrganizationIdentifier()).toBe(false);
    });
  });

  describe('first page (AC-01)', () => {
    it('asks the API for one page of every state but Withdrawn and Archived, and nothing else', () => {
      expect(calls).toHaveLength(1);
      expect(calls[0].filters).toEqual({ life_cycle_status: ['DRAFT', 'ISSUED', 'VALID', 'REVOKED', 'EXPIRED'], credential_configuration_id: undefined });
      expect(calls[0].cursor).toBeUndefined();
    });

    it('loads the issuer metadata once, for the names of the entries', () => {
      configurations.set(null);
      fixture.destroy();
      TestBed.createComponent(CredentialManagementComponent).detectChanges();

      expect(metadataService.loadMetadata).toHaveBeenCalledTimes(1);
    });

    it('does not load the metadata again when the portal already has it', () => {
      expect(metadataService.loadMetadata).not.toHaveBeenCalled();
    });

    it('shows the skeleton while the first page loads, with the filters visible', () => {
      expect(el('.skeleton-table')).not.toBeNull();
      expect(el('#status-filter')).not.toBeNull();
      expect(el('#type-filter')).not.toBeNull();
      expect(el('.table-container')).toBeNull();
    });

    it('makes only the type filter single-choice, headed by «All types»; the state and organization filters stay multiple', () => {
      const dropdown = (id: string) => fixture.debugElement.query(By.css(`app-filter-dropdown#${id}`)).componentInstance;
      const multiple = (id: string): boolean => dropdown(id).multiple();

      expect(multiple('type-filter')).toBe(false);
      expect(dropdown('type-filter').allOptionLabel()).toBe('filters.allCredentialTypes');
      expect(multiple('status-filter')).toBe(true);
      expect(multiple('organization-filter')).toBe(true);
    });

    it('shows the columns it had before the query API, in the order of the API', () => {
      answer({ issuances: [summary({ id: 'b', subject: 'Zoe', created: '2026-01-01T00:00:00Z' }), summary({ id: 'a', subject: 'Ana', created: '2026-06-01T00:00:00Z' })], next_cursor: null });

      const rows = fixture.nativeElement.querySelectorAll('tr.mat-mdc-row') as NodeListOf<HTMLElement>;
      expect(rows).toHaveLength(2);
      expect(rows[0].textContent).toContain('Zoe');
      expect(rows[1].textContent).toContain('Ana');
      expect(headers()).toEqual([
        'credentialManagement.organizationId',
        'credentialManagement.subject',
        'credentialManagement.credentialType',
        'credentialManagement.status',
        'credentialManagement.issuedOn',
        'credentialManagement.expiresOn',
        'credentialManagement.updated',
        'credentialManagement.action',
      ]);
      expect(rows[0].textContent).not.toContain('maria.garcia@red-logistica.example');
    });

    it('names each type by its family, or by the issuer metadata, or by its id when it has no name (EC-08)', () => {
      answer({ issuances: [
        summary({ created: '2026-03-01T00:00:00Z' }),
        summary({ id: 'x', credential_configuration_id: 'bare.sd.1', created: '2026-02-01T00:00:00Z' }),
        summary({ id: 'y', credential_configuration_id: 'learcredential.employee.sd.1', created: '2026-01-01T00:00:00Z' }),
      ], next_cursor: null });

      const types = Array.from(fixture.nativeElement.querySelectorAll('td.mat-column-credential_type') as NodeListOf<HTMLElement>).map(td => td.textContent!.trim());
      expect(types).toEqual(['Médico', 'bare.sd.1', 'credentialManagement.typeFamily.employee']);
    });

    it('shows the state as an icon with its text as a tooltip, as before the query API', () => {
      answer({ issuances: [summary({ life_cycle_status: 'DRAFT' })], next_cursor: null });

      const icon = el('td.mat-column-status mat-icon')!;
      expect(icon.classList).toContain('status-draft');
      expect(icon.textContent!.trim()).toBe('edit');
      expect(icon.getAttribute('aria-label')).toBe('credentialDetails.DRAFT');
    });

    it('shows "-" for a field without a value', () => {
      answer({ issuances: [summary({ subject: undefined, valid_until: null })], next_cursor: null });

      expect(el('td.mat-column-subject')!.textContent!.trim()).toBe('-');
      expect(el('td.mat-column-expires')!.textContent!.trim()).toBe('-');
    });

    it('counts what is loaded so far', () => {
      answer({ issuances: [summary({ id: 'a' }), summary({ id: 'b' })], next_cursor: 'c2' });

      expect(el('.results-count')!.textContent).toContain('filters.resultsCount');
      expect(component.rows()).toHaveLength(2);
    });
  });

  describe('organization column', () => {
    it.each([
      [RoleType.TENANT_ADMIN, 'multi_org'],
      [RoleType.LEAR, 'multi_org'],
      [RoleType.TENANT_ADMIN, 'simple'],
    ])('is shown, as before the query API, for %s in a %s tenant', (role, tenantType) => {
      authService.roleType.set(role);
      authService.tenantType.set(tenantType);
      answer({ issuances: [summary()], next_cursor: null });

      expect(headers()).toContain('credentialManagement.organizationId');
      expect(el('td.mat-column-organization_identifier')!.textContent!.trim()).toBe('VATES-B00000000');
    });
  });

  it('shows the tenant column only when the processes carry their tenant', () => {
    answer({ issuances: [summary({ tenant: 'sandbox' })], next_cursor: null });

    expect(headers()[0]).toBe('credentialManagement.tenant');
    expect(el('.tenant-badge')!.textContent!.trim()).toBe('sandbox');
  });

  describe('filters (AC-03)', () => {
    beforeEach(() => answer({ issuances: [summary()], next_cursor: null }));

    it('offers the states it offered before the query API, Archived included', () => {
      expect(component.statusOptions().map(option => option.value)).toEqual(['VALID', 'DRAFT', 'EXPIRED', 'REVOKED', 'WITHDRAWN', 'ARCHIVED']);
      // As before the query API: the uppercase state text of the detail, in sentence case.
      expect(component.statusOptions()[0].label).toBe('Credentialdetails.valid');
    });

    it('asks the API for the archived processes when Archived is chosen', () => {
      component.onStatusFilterChange(['ARCHIVED']);

      expect(calls[1].filters.life_cycle_status).toEqual(['ARCHIVED']);
    });

    it('shows the three filters it had before the query API', () => {
      expect(el('#organization-filter')).not.toBeNull();
      expect(el('#type-filter')).not.toBeNull();
      expect(el('#status-filter')).not.toBeNull();
    });

    it('applies the state filter as soon as it changes, asking the first page again', () => {
      component.onStatusFilterChange(['VALID']);

      expect(calls[1].filters.life_cycle_status).toEqual(['VALID']);
      expect(calls[1].cursor).toBeUndefined();
    });

    it('shows the withdrawn processes when Withdrawn is chosen', () => {
      component.onStatusFilterChange(['WITHDRAWN']);

      expect(calls[1].filters.life_cycle_status).toEqual(['WITHDRAWN']);
    });

    it('offers each catalogue entry once, by its name, plus "all"', () => {
      expect(component.entryOptions()).toEqual([
        { value: 'bare.sd.1', label: 'bare.sd.1' },
        { value: 'label.w3c.1', label: 'Etiqueta' },
        { value: 'doctor.sd.1', label: 'Médico' },
      ]);
    });

    it('tells apart, in the filter and in the column, two entries that share their name', () => {
      const lear = (format: string) => ({ format, credential_metadata: { claims: [], display: [{ name: 'LEAR Empleado', locale: 'es' }] } });
      configurations.set({
        ...CONFIGURATIONS,
        'learcredential.employee.sd.1': lear('dc+sd-jwt'),
        'learcredential.employee.w3c.4': lear('jwt_vc_json'),
      } as Record<string, CredentialConfigurationDto>);

      const labels = component.entryOptions().map(option => option.label);

      expect(labels).toEqual(expect.arrayContaining(['LEAR Empleado · SD-JWT VC', 'LEAR Empleado · W3C VC']));
      expect(labels).not.toContain('LEAR Empleado');
      expect(component.entryLabel('learcredential.employee.w3c.4')).toBe('LEAR Empleado · W3C VC');
      expect(component.entryLabel('doctor.sd.1')).toBe('Médico');
    });

    it('filters by organization over the loaded rows, without asking the API again', () => {
      TestBed.inject(CredentialActionsService).actionCompleted$.next();
      answer({
        issuances: [
          summary({ id: 'a', organization_identifier: 'VATES-A' }),
          summary({ id: 'b', organization_identifier: 'VATES-B' }),
          summary({ id: 'c', organization_identifier: 'VATES-B' }),
        ],
        next_cursor: null,
      });
      const requests = calls.length;

      expect(component.organizationOptions().map(option => option.value)).toEqual(['VATES-A', 'VATES-B']);

      component.onOrganizationFilterChange(['VATES-B']);
      expect(component.rows().map(row => row.id)).toEqual(['b', 'c']);
      expect(component.hasActiveFilters()).toBe(true);
      expect(calls).toHaveLength(requests);

      component.clearFilters();
      expect(component.rows()).toHaveLength(3);
      expect(calls).toHaveLength(requests);
    });

    it('sends the type to the API as one catalogue entry, the one chosen (AC-03)', () => {
      expect(component.typeOptions()).toEqual(component.entryOptions());

      component.onTypeFilterChange(['doctor.sd.1']);
      expect(calls[calls.length - 1].filters.credential_configuration_id).toBe('doctor.sd.1');
      expect(calls[calls.length - 1].filters.all_versions).toBe(true);
      expect(calls[calls.length - 1].cursor).toBeUndefined();
      expect(component.selectedTypes()).toEqual(['doctor.sd.1']);

      component.onTypeFilterChange(['label.w3c.1']);
      expect(calls[calls.length - 1].filters.credential_configuration_id).toBe('label.w3c.1');
      expect(calls[calls.length - 1].filters.all_versions).toBe(true);
      expect(component.selectedTypes()).toEqual(['label.w3c.1']);

      component.onTypeFilterChange([]);
      expect(calls[calls.length - 1].filters.credential_configuration_id).toBeUndefined();
      expect(calls[calls.length - 1].filters.all_versions).toBeUndefined();
      expect(component.selectedTypes()).toEqual([]);
    });

    it('lets the state icon take the keyboard focus, so its text opens from the keyboard', () => {
      TestBed.inject(CredentialActionsService).actionCompleted$.next();
      answer({ issuances: [summary()], next_cursor: null });

      expect(el('td.mat-column-status mat-icon')!.getAttribute('tabindex')).toBe('0');
    });

    it('sorts the loaded rows by the "Sort by" option and by the headers', () => {
      TestBed.inject(CredentialActionsService).actionCompleted$.next();
      answer({
        issuances: [
          summary({ id: 'old', subject: 'Zoe', created: '2026-01-01T00:00:00Z' }),
          summary({ id: 'new', subject: 'Álvaro', created: '2026-06-01T00:00:00Z' }),
        ],
        next_cursor: null,
      });

      // By default, the order of the API (last change first): nothing is sorted in the browser.
      expect(component.rows().map(row => row.id)).toEqual(['old', 'new']);
      expect(component.sortOption()).toBe('recentlyUpdated');

      component.onSortOptionChange('recentlyAdded');
      expect(component.rows().map(row => row.id)).toEqual(['new', 'old']);

      component.onSortOptionChange('subjectDesc');
      expect(component.rows().map(row => row.id)).toEqual(['old', 'new']);

      component.onTableSortChange({ active: 'expires', direction: 'asc' });
      expect(component.sortOption()).toBeNull();

      // A header clicked until it has no direction goes back to the order of the API.
      component.onTableSortChange({ active: 'subject', direction: '' });
      expect(component.sortOption()).toBe('recentlyUpdated');
      expect(component.rows().map(row => row.id)).toEqual(['old', 'new']);
    });

    it('keeps the rows already read on top when "Cargar más" adds a page (order of the API by default)', () => {
      TestBed.inject(CredentialActionsService).actionCompleted$.next();
      answer({ issuances: [summary({ id: 'a', created: '2026-01-01T00:00:00Z' })], next_cursor: 'c2' });

      component.loadMore();
      answer({ issuances: [summary({ id: 'b', created: '2026-09-01T00:00:00Z' })], next_cursor: null });

      expect(component.rows().map(row => row.id)).toEqual(['a', 'b']);
    });

    it.each([
      ['tenant', 'asc', ['a', 'b', 'c']],
      ['organization_identifier', 'asc', ['b', 'a', 'c']],
      ['subject', 'asc', ['b', 'c', 'a']],
      ['credential_type', 'asc', ['a', 'c', 'b']],
      ['status', 'asc', ['c', 'b', 'a']],
      ['expires', 'asc', ['b', 'a', 'c']],
      ['updated', 'desc', ['c', 'a', 'b']],
      ['unknown', 'asc', ['a', 'b', 'c']],
      ['issued', '', ['a', 'b', 'c']],
    ] as const)('sorts the loaded rows by %s %s, empty text last', (active, direction, expected) => {
      TestBed.inject(CredentialActionsService).actionCompleted$.next();
      answer({
        issuances: [
          summary({ id: 'a', tenant: 'alpha', organization_identifier: 'VATES-B', subject: 'Zoe', credential_configuration_id: 'learcredential.employee.sd.1',
            life_cycle_status: 'VALID', valid_until: '2027-06-01T00:00:00Z', updated: '2026-02-01T00:00:00Z' }),
          summary({ id: 'b', tenant: 'beta', organization_identifier: 'VATES-A', subject: 'Álvaro', credential_configuration_id: 'doctor.sd.1',
            life_cycle_status: 'REVOKED', valid_until: '2027-01-01T00:00:00Z', updated: '2026-01-01T00:00:00Z' }),
          summary({ id: 'c', tenant: undefined, organization_identifier: '', subject: 'Ana', credential_configuration_id: 'label.w3c.1',
            life_cycle_status: 'WITHDRAWN', valid_until: null, updated: '2026-03-01T00:00:00Z' }),
        ],
        next_cursor: null,
      });

      component.onTableSortChange({ active, direction });

      expect(component.rows().map(row => row.id)).toEqual(expected);
    });

    it('takes the "Sort by" option before the table is shown', () => {
      component.sort = undefined;

      component.onSortOptionChange('oldestAdded');

      expect(component.sortState()).toEqual({ active: 'issued', direction: 'asc' });
      expect(component.sortOption()).toBe('oldestAdded');
    });

    it('keeps the chosen organization among the options when the new rows have none of it', () => {
      TestBed.inject(CredentialActionsService).actionCompleted$.next();
      answer({ issuances: [summary({ id: 'a', organization_identifier: 'VATES-A' })], next_cursor: null });
      component.onOrganizationFilterChange(['VATES-A']);

      component.onStatusFilterChange(['REVOKED']);
      answer({ issuances: [summary({ id: 'b', organization_identifier: 'VATES-B' })], next_cursor: null });

      expect(component.organizationOptions().map(option => option.value)).toEqual(['VATES-A', 'VATES-B']);
      expect(component.selectedOrganizations()).toEqual(['VATES-A']);
    });

    it('says the organization filter hides every row, with "Limpiar filtro", before the search message', () => {
      TestBed.inject(CredentialActionsService).actionCompleted$.next();
      answer({ issuances: [summary({ id: 'a', organization_identifier: 'VATES-A' })], next_cursor: null });
      component.onOrganizationFilterChange(['VATES-A']);
      component.onSearch({ subject: 'garcia' });
      answer({ issuances: [summary({ id: 'b', organization_identifier: 'VATES-B' })], next_cursor: null });

      expect(el('#empty-state-search')).toBeNull();
      expect(el('#empty-state-no-matches')).not.toBeNull();

      (el('#empty-state-clear-filters-btn') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(component.selectedOrganizations()).toEqual([]);
      expect(component.rows().map(row => row.id)).toEqual(['b']);
    });

    it('says that nothing of the organization is in what is loaded yet while the API has more pages', () => {
      TestBed.inject(CredentialActionsService).actionCompleted$.next();
      answer({ issuances: [summary({ id: 'a', organization_identifier: 'VATES-A' })], next_cursor: 'c2' });

      component.onOrganizationFilterChange(['VATES-B']);
      fixture.detectChanges();

      expect(el('#empty-state-no-matches-loaded')!.textContent).toContain('credentialManagement.emptyState.noMatchesLoaded');
      expect(el('#empty-state-no-matches')).toBeNull();
      expect(el('#load-more-btn')).not.toBeNull();
    });

    it('counts what is loaded as a lower bound while the API has more pages', () => {
      TestBed.inject(CredentialActionsService).actionCompleted$.next();
      answer({ issuances: [summary({ id: 'a' })], next_cursor: 'c2' });
      expect(el('.results-count')!.textContent).toContain('filters.resultsCountMore');

      component.loadMore();
      answer({ issuances: [summary({ id: 'b' })], next_cursor: null });
      expect(el('.results-count')!.textContent).not.toContain('filters.resultsCountMore');
      expect(el('.results-count')!.textContent).toContain('filters.resultsCount');
    });

    it('shows "No hay atestaciones con estos filtros" with "Quitar filtros" when they leave nothing, not as an error', () => {
      component.onStatusFilterChange(['REVOKED']);
      answer({ issuances: [], next_cursor: null });

      const empty = el('#empty-state-no-matches')!;
      expect(empty.textContent).toContain('credentialManagement.emptyState.noMatches.title');
      expect(empty.getAttribute('role')).toBe('status');
      expect(el('#list-error')).toBeNull();

      (el('#empty-state-clear-filters-btn') as HTMLButtonElement).click();

      expect(calls[2].filters).toEqual({ life_cycle_status: ['DRAFT', 'ISSUED', 'VALID', 'REVOKED', 'EXPIRED'], credential_configuration_id: undefined });
      expect(component.hasActiveFilters()).toBe(false);
    });

    it('never writes the filters to the URL or to the browser storage (AD-2)', () => {
      sessionStorage.clear();
      localStorage.clear();

      component.onStatusFilterChange(['VALID']);
      component.onTypeFilterChange(['doctor.sd.1']);

      expect(router.navigate).not.toHaveBeenCalled();
      expect(sessionStorage).toHaveLength(0);
      expect(localStorage).toHaveLength(0);
    });
  });

  describe('"Cargar más" (AC-04)', () => {
    it('appears only when the API gives a next cursor and adds the next page below, without repeating', () => {
      answer({ issuances: [summary({ id: 'a' }), summary({ id: 'b' })], next_cursor: 'c2' });

      (el('#load-more-btn') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(calls[1].cursor).toBe('c2');
      expect(calls[1].filters).toEqual(calls[0].filters);
      expect((el('#load-more-btn') as HTMLButtonElement).disabled).toBe(true);

      answer({ issuances: [summary({ id: 'c' })], next_cursor: null });

      expect(component.rows().map(row => row.id)).toEqual(['a', 'b', 'c']);
      expect(el('#load-more-btn')).toBeNull();
    });

    it('does not appear on a single page', () => {
      answer({ issuances: [summary()], next_cursor: null });

      expect(el('#load-more-btn')).toBeNull();
    });
  });

  describe('states of the list (FR-12)', () => {
    it('shows "Aún no hay credenciales" with "Crear Credencial" for someone who can issue (EC-09)', () => {
      answer({ issuances: [], next_cursor: null });

      expect(el('#empty-state-no-credentials')!.textContent).toContain('credentialManagement.emptyState.title');
      expect(el('#empty-state-create-btn')).not.toBeNull();
    });

    it('shows no "Emitir" in the empty state to the platform read-only administrator', () => {
      authService.roleType.set(RoleType.SYSADMIN_READONLY);
      answer({ issuances: [], next_cursor: null });

      expect(el('#empty-state-no-credentials')).not.toBeNull();
      expect(el('#empty-state-create-btn')).toBeNull();
    });

    it('shows the internal error message above the table with "Reintentar", keeping the filters (AC-14)', () => {
      answer({ issuances: [summary()], next_cursor: null });
      component.onStatusFilterChange(['VALID']);
      fail(500, 'internal_error');

      const alert = el('#list-error')!;
      expect(alert.getAttribute('role')).toBe('alert');
      expect(alert.textContent).toContain('credentialManagement.messages.list.internalError');
      expect(el('#empty-state-no-credentials')).toBeNull();
      expect(el('#empty-state-no-matches')).toBeNull();

      (el('#list-retry') as HTMLButtonElement).click();

      expect(calls[2].filters.life_cycle_status).toEqual(['VALID']);
      expect(calls[2].cursor).toBeUndefined();
    });

    it('gives the same message to an error the translator does not know', () => {
      fail(500, 'INTERNAL_SERVER_ERROR');

      expect(el('#list-error')!.textContent).toContain('credentialManagement.messages.list.internalError');
    });

    it('never shows the text the API writes', () => {
      calls[0].response.error(new HttpErrorResponse({ status: 500, error: { type: 'internal_error', detail: 'stack trace for integrators' } }));
      fixture.detectChanges();

      expect(fixture.nativeElement.textContent).not.toContain('integrators');
    });
  });

  describe('expired session (AC-16)', () => {
    it('says so, offers no retry and goes to sign in again after a moment', fakeAsync(() => {
      fail(401, 'authentication_error');

      expect(el('#list-error')!.textContent).toContain('credentialManagement.messages.sessionExpired');
      expect(el('#list-retry')).toBeNull();
      expect(authService.login).not.toHaveBeenCalled();

      tick(SESSION_EXPIRED_REDIRECT_MS);

      expect(authService.login).toHaveBeenCalledTimes(1);
    }));

    it('starts the sign-in once however many requests fail', fakeAsync(() => {
      fail(401);
      component.retry();
      fail(401, 'invalid_token');

      tick(SESSION_EXPIRED_REDIRECT_MS);

      expect(authService.login).toHaveBeenCalledTimes(1);
    }));

    it('does not redirect again right after a sign-in: it offers "Iniciar sesión" instead', fakeAsync(() => {
      sessionStorage.setItem(SESSION_EXPIRED_REDIRECT_KEY, String(Date.now()));

      fail(401, 'authentication_error');
      tick(SESSION_EXPIRED_REDIRECT_MS * 3);
      fixture.detectChanges();

      expect(authService.login).not.toHaveBeenCalled();
      expect(el('#list-error')!.textContent).toContain('credentialManagement.messages.sessionExpired');
      const signIn = el('#list-sign-in') as HTMLButtonElement;
      expect(signIn.textContent).toContain('credentialManagement.messages.signIn');

      signIn.click();

      expect(authService.login).toHaveBeenCalledTimes(1);
    }));
  });

  describe('details drawer routing', () => {
    it('puts the process id on the URL instead of opening the drawer directly', () => {
      component.openCredentialDetails(summary());

      expect(router.navigate).toHaveBeenCalledWith(
        [],
        expect.objectContaining({ queryParams: { id: ID }, queryParamsHandling: 'merge' })
      );
    });

    it('opens the detail only from the eye button, as before the query API', () => {
      answer({ issuances: [summary()], next_cursor: null });

      (el('tr.mat-mdc-row') as HTMLElement).click();
      expect(router.navigate).not.toHaveBeenCalled();

      (el('.view-details-btn') as HTMLButtonElement).click();
      expect(router.navigate).toHaveBeenCalledTimes(1);
    });

    it('ignores a row carrying no id', () => {
      component.openCredentialDetails(summary({ id: '' }));

      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('opens the drawer when the id appears on the URL', () => {
      const open = jest.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({
        afterClosed: () => of(undefined),
        close: jest.fn(),
      } as never);

      queryParamMap$.next(convertToParamMap({ id: ID }));

      expect(open).toHaveBeenCalledWith(
        CredentialDetailsDrawerComponent,
        expect.objectContaining({
          data: expect.objectContaining({ procedureId: ID }),
          ariaLabelledBy: 'drawer-title',
        })
      );
    });

    it('opens the drawer when the page loads with the id already on the URL', () => {
      fixture.destroy();
      const open = jest.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({
        afterClosed: () => of(undefined),
        close: jest.fn(),
      } as never);
      queryParamMap$.next(convertToParamMap({ id: ID }));

      TestBed.createComponent(CredentialManagementComponent).detectChanges();

      expect(open).toHaveBeenCalledTimes(1);
    });

    it('closes the open drawer when the id leaves the URL', () => {
      const close = jest.fn();
      jest.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({
        afterClosed: () => new Subject(),
        close,
      } as never);

      queryParamMap$.next(convertToParamMap({ id: ID }));
      queryParamMap$.next(convertToParamMap({}));

      expect(close).toHaveBeenCalled();
    });

    it('ignores and clears an id that is not a UUID', () => {
      const open = jest.spyOn(TestBed.inject(MatDialog), 'open');
      (TestBed.inject(ActivatedRoute).snapshot as { queryParamMap: ParamMap }).queryParamMap = convertToParamMap({ id: '../../other' });

      queryParamMap$.next(convertToParamMap({ id: '../../other' }));

      expect(open).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(
        [],
        expect.objectContaining({ queryParams: { id: null }, replaceUrl: true })
      );
    });

    it('marks the drawer entry it pushes as opened from the list', () => {
      component.openCredentialDetails(summary());

      expect(router.navigate).toHaveBeenCalledWith(
        [],
        expect.objectContaining({ state: { openedFromList: true } })
      );
    });

    describe('closing the drawer from inside', () => {
      let location: Location;

      function closeDrawerWithIdOnUrl(onUrl: boolean): void {
        (TestBed.inject(ActivatedRoute).snapshot as { queryParamMap: ParamMap }).queryParamMap =
          convertToParamMap(onUrl ? { id: ID } : {});
        jest.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({
          afterClosed: () => of(undefined),
          close: jest.fn(),
        } as never);
        queryParamMap$.next(convertToParamMap({ id: ID }));
      }

      beforeEach(() => {
        location = TestBed.inject(Location);
        jest.spyOn(location, 'back').mockImplementation(() => undefined);
      });

      it('steps back to the list entry when the list opened it, leaving no duplicate list entry', () => {
        jest.spyOn(location, 'getState').mockReturnValue({ openedFromList: true });

        closeDrawerWithIdOnUrl(true);

        expect(location.back).toHaveBeenCalledTimes(1);
        expect(router.navigate).not.toHaveBeenCalled();
      });

      it('clears the id in place when it was opened from a link', () => {
        jest.spyOn(location, 'getState').mockReturnValue(null);

        closeDrawerWithIdOnUrl(true);

        expect(location.back).not.toHaveBeenCalled();
        expect(router.navigate).toHaveBeenCalledWith(
          [],
          expect.objectContaining({ queryParams: { id: null }, replaceUrl: true })
        );
      });

      it('leaves history alone when the browser Back button already took the id off the URL', () => {
        jest.spyOn(location, 'getState').mockReturnValue({ openedFromList: true });

        closeDrawerWithIdOnUrl(false);

        expect(location.back).not.toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();
      });
    });

    it('opens the drawer of the main view with its actions', () => {
      const open = jest.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({
        afterClosed: () => new Subject(),
        close: jest.fn(),
      } as never);

      queryParamMap$.next(convertToParamMap({ id: ID }));

      expect(open.mock.calls[0][1]!.data as CredentialDetailsDrawerData).toEqual({ procedureId: ID, readOnly: false });
    });

    it('does not reopen the drawer while it is already showing the same process', () => {
      const open = jest.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({
        afterClosed: () => new Subject(),
        close: jest.fn(),
      } as never);

      queryParamMap$.next(convertToParamMap({ id: ID }));
      queryParamMap$.next(convertToParamMap({ id: ID }));

      expect(open).toHaveBeenCalledTimes(1);
    });

    it('keeps the filters and the loaded pages while the drawer opens and closes (EC-10)', () => {
      answer({ issuances: [summary({ id: 'a' })], next_cursor: 'c2' });
      component.onStatusFilterChange(['VALID']);
      answer({ issuances: [summary({ id: 'a' })], next_cursor: 'c2' });
      component.loadMore();
      answer({ issuances: [summary({ id: 'b' })], next_cursor: null });
      jest.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({
        afterClosed: () => of(undefined),
        close: jest.fn(),
      } as never);
      const requests = calls.length;

      queryParamMap$.next(convertToParamMap({ id: ID }));
      queryParamMap$.next(convertToParamMap({}));

      expect(calls).toHaveLength(requests);
      expect(component.filters().statuses).toEqual(['VALID']);
      expect(component.rows().map(row => row.id)).toEqual(['a', 'b']);
    });
  });

  describe('refresh after a withdraw or archive in the panel (AD-5)', () => {
    let closed$: Subject<unknown>;

    beforeEach(() => {
      closed$ = new Subject<unknown>();
      jest.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({
        afterClosed: () => closed$.asObservable(),
        close: jest.fn(),
      } as never);
      answer({ issuances: [summary({ id: 'a' })], next_cursor: 'c2' });
      component.onStatusFilterChange(['DRAFT']);
      answer({ issuances: [summary({ id: 'a' })], next_cursor: 'c2' });
      component.loadMore();
      answer({ issuances: [summary({ id: 'b' })], next_cursor: null });
    });

    it('asks the first page again with the same filters once the panel closes, not before (AC-09)', () => {
      queryParamMap$.next(convertToParamMap({ id: ID }));
      const requests = calls.length;

      TestBed.inject(CredentialActionsService).issuanceChanged$.next(ID);
      expect(calls).toHaveLength(requests);

      closed$.next(undefined);

      const last = calls[calls.length - 1];
      expect(calls).toHaveLength(requests + 1);
      expect(last.cursor).toBeUndefined();
      expect(last.filters.life_cycle_status).toEqual(['DRAFT']);
    });

    it('keeps the loaded pages when the panel closes without any change', () => {
      queryParamMap$.next(convertToParamMap({ id: ID }));
      const requests = calls.length;

      closed$.next(undefined);

      expect(calls).toHaveLength(requests);
      expect(component.rows().map(row => row.id)).toEqual(['a', 'b']);
    });

    it('ignores a change made while no panel of this list is open', () => {
      const requests = calls.length;

      TestBed.inject(CredentialActionsService).issuanceChanged$.next(ID);

      expect(calls).toHaveLength(requests);
    });
  });

  describe('refresh after a credential action', () => {
    it('asks the first page again with the same filters when a revoke / withdraw / archive completes', () => {
      answer({ issuances: [summary({ id: 'a' })], next_cursor: 'c2' });
      component.onStatusFilterChange(['VALID']);
      answer({ issuances: [summary({ id: 'a' })], next_cursor: 'c2' });

      TestBed.inject(CredentialActionsService).actionCompleted$.next();

      const last = calls[calls.length - 1];
      expect(last.cursor).toBeUndefined();
      expect(last.filters.life_cycle_status).toEqual(['VALID']);
    });
  });

  describe('create credential navigation', () => {
    it('goes to the create page', () => {
      component.navigateToCreateCredential();

      expect(router.navigate).toHaveBeenCalledWith(['/organization/credentials/create']);
    });

    it('goes to create on behalf for a multi-organization tenant admin', () => {
      component.navigateToCreateCredentialOnBehalf();

      expect(router.navigate).toHaveBeenCalledWith(['/organization/credentials/create-on-behalf']);
    });

    it('goes to the regular create page for any other role', () => {
      authService.roleType.set(RoleType.LEAR);

      component.navigateToCreateCredentialOnBehalf();

      expect(router.navigate).toHaveBeenCalledWith(['/organization/credentials/create']);
    });
  });

  describe('table header pinning', () => {
    let frames: FrameRequestCallback[];

    function layout(tableTop: number): HTMLElement {
      const table = fixture.nativeElement.querySelector('.table-container table') as HTMLElement;
      const header = table.querySelector('thead') as HTMLElement;
      jest.spyOn(table, 'getBoundingClientRect').mockReturnValue({ top: tableTop } as DOMRect);
      Object.defineProperty(table, 'offsetHeight', { configurable: true, value: 500 });
      Object.defineProperty(header, 'offsetHeight', { configurable: true, value: 40 });
      return header;
    }

    function scrollPage(): void {
      document.dispatchEvent(new Event('scroll'));
      frames.splice(0).forEach(frame => frame(0));
    }

    beforeEach(() => {
      frames = [];
      jest.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => frames.push(callback));
      answer({ issuances: [summary()], next_cursor: null });
    });

    it('moves the header down to the top of the page once the table scrolls past it', () => {
      const header = layout(-100);

      scrollPage();

      expect(header.style.transform).toBe('translateY(100px)');
    });

    it('never moves the header past the last row', () => {
      const header = layout(-1000);

      scrollPage();

      expect(header.style.transform).toBe('translateY(460px)');
    });

    it('puts the header back when the table top is in view again', () => {
      const header = layout(-100);
      scrollPage();

      layout(200);
      scrollPage();

      expect(header.style.transform).toBe('');
    });

    it('measures from the top of the nearest scrolling container', () => {
      const container = fixture.nativeElement as HTMLElement;
      container.style.overflowY = 'auto';
      Object.defineProperty(container, 'scrollHeight', { configurable: true, value: 1000 });
      Object.defineProperty(container, 'clientHeight', { configurable: true, value: 500 });
      jest.spyOn(container, 'getBoundingClientRect').mockReturnValue({ top: 50 } as DOMRect);
      const header = layout(-100);

      scrollPage();

      expect(header.style.transform).toBe('translateY(150px)');
    });

    it('updates once per frame however many scroll and resize events arrive', () => {
      frames.splice(0).forEach(frame => frame(0));

      document.dispatchEvent(new Event('scroll'));
      window.dispatchEvent(new Event('resize'));

      expect(frames).toHaveLength(1);
    });

    it('does nothing while the table is not rendered', () => {
      component.onStatusFilterChange(['VALID']);
      fixture.detectChanges();

      expect(() => scrollPage()).not.toThrow();
    });
  });

  describe('search (AC-05, AC-06, AC-07)', () => {
    const IDENTIFIER = '28/12345';
    const NAME = 'garcia';

    const typeAndSearch = (by: 'identifier' | 'name', text: string): void => {
      if (by === 'name') {
        (fixture.debugElement.query(By.directive(IssuanceSearchComponent)).componentInstance as unknown as { onCriterionChange(value: string): void })
          .onCriterionChange('name');
        fixture.detectChanges();
      }
      const input = el('#search-input') as HTMLInputElement;
      input.value = text;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      (el('#search-submit') as HTMLButtonElement).click();
      fixture.detectChanges();
    };

    beforeEach(() => {
      catalogNames.next(['colegiado']);
      catalogNames.complete();
      answer({ issuances: [summary({ id: 'a' }), summary({ id: 'b' })], next_cursor: null });
    });

    it('reads the search identifiers of the catalogue once, on entering the section', () => {
      expect(TestBed.inject(AttestationCatalogService).searchIdentifierNames).toHaveBeenCalledTimes(1);
      expect(component.identifierTypes()).toEqual(['colegiado']);
    });

    it('searches by business identifier in the body of the search, with the filters applied', () => {
      component.onStatusFilterChange(['VALID']);
      answer({ issuances: [summary()], next_cursor: null });

      typeAndSearch('identifier', IDENTIFIER);

      const call = calls[calls.length - 1];
      expect(call.kind).toBe('search');
      expect(call.criterion).toEqual({ identifier_type: 'colegiado', identifier: IDENTIFIER });
      expect(call.filters.life_cycle_status).toEqual(['VALID']);
    });

    it('searches by name', () => {
      typeAndSearch('name', NAME);

      expect(calls[calls.length - 1].criterion).toEqual({ subject: NAME });
    });

    it('shows the results without ever painting the searched value', () => {
      typeAndSearch('identifier', IDENTIFIER);
      answer({ issuances: [summary()], next_cursor: null });

      expect(component.rows()).toHaveLength(1);
      expect(fixture.nativeElement.textContent).not.toContain(IDENTIFIER);
    });

    it.each([
      ['identifier', IDENTIFIER, 'credentialManagement.messages.search.noMatchIdentifier'],
      ['name', NAME, 'credentialManagement.messages.search.noMatchName'],
    ] as const)('says that nothing matches the %s, as an empty state and not as an error', (by, text, key) => {
      typeAndSearch(by, text);
      answer({ issuances: [], next_cursor: null });

      const empty = el('#empty-state-search')!;
      expect(empty.textContent).toContain(key);
      expect(empty.getAttribute('aria-live')).toBe('polite');
      expect(el('#list-error')).toBeNull();
      expect(el('#empty-state-no-credentials')).toBeNull();
      expect(el('#empty-state-no-matches')).toBeNull();
      expect(fixture.nativeElement.textContent).not.toContain(text);
    });

    it('says that no catalogue entry allows searching by that identifier, as an empty state (AC-13)', () => {
      typeAndSearch('identifier', IDENTIFIER);
      fail(400, 'unknown_identifier_type');

      expect(el('#empty-state-search')!.textContent).toContain('credentialManagement.messages.search.unknownIdentifierType');
      expect(el('#list-error')).toBeNull();
    });

    it('keeps what was typed and offers no retry when the search limit is reached (AC-14)', () => {
      typeAndSearch('name', NAME);
      fail(429, 'rate_limited');

      expect(el('#list-error')!.textContent).toContain('credentialManagement.messages.search.rateLimited');
      expect(el('#list-retry')).toBeNull();
      expect((el('#search-input') as HTMLInputElement).value).toBe(NAME);
    });

    it('keeps what was typed when the API rejects the search (ES-04)', () => {
      typeAndSearch('name', NAME);
      fail(400, 'invalid_request');

      expect(el('#list-error')!.textContent).toContain('credentialManagement.messages.search.invalidRequest');
      expect((el('#search-input') as HTMLInputElement).value).toBe(NAME);
    });

    it('offers "Reintentar" for a failure of the server, which repeats the search (AC-14)', () => {
      typeAndSearch('name', NAME);
      fail(500, 'internal_error');

      expect(el('#list-error')!.textContent).toContain('credentialManagement.messages.search.internalError');
      (el('#list-retry') as HTMLButtonElement).click();

      expect(calls[calls.length - 1].kind).toBe('search');
      expect(calls[calls.length - 1].criterion).toEqual({ subject: NAME });
    });

    it('repeats the search, never a listing, for "Cargar más" (EC-06)', () => {
      typeAndSearch('name', NAME);
      answer({ issuances: [summary({ id: 'a' })], next_cursor: 'c2' });

      (el('#load-more-btn') as HTMLButtonElement).click();

      const call = calls[calls.length - 1];
      expect(call.kind).toBe('search');
      expect(call.cursor).toBe('c2');
    });

    it('goes back to the listing with the filters when the search is taken off (EC-07)', () => {
      component.onStatusFilterChange(['VALID']);
      answer({ issuances: [summary()], next_cursor: null });
      typeAndSearch('name', NAME);
      answer({ issuances: [], next_cursor: null });

      (el('#search-clear') as HTMLButtonElement).click();
      fixture.detectChanges();

      const call = calls[calls.length - 1];
      expect(call.kind).toBe('list');
      expect(call.filters.life_cycle_status).toEqual(['VALID']);
      expect(component.search()).toBeNull();
    });

    it('leaves no trace of what was searched in the URL, the history or the browser storage (AC-07)', () => {
      const location = TestBed.inject(Location);
      sessionStorage.clear();
      localStorage.clear();
      const openDatabase = jest.fn();
      const indexedDbBefore = (globalThis as { indexedDB?: unknown }).indexedDB;
      (globalThis as { indexedDB?: unknown }).indexedDB = { open: openDatabase };
      jest.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({ afterClosed: () => new Subject(), close: jest.fn() } as never);

      try {
        typeAndSearch('identifier', IDENTIFIER);
        answer({ issuances: [summary()], next_cursor: null });
        typeAndSearch('name', NAME);
        answer({ issuances: [summary()], next_cursor: null });
        component.openCredentialDetails(summary());
        queryParamMap$.next(convertToParamMap({ id: ID }));

        const traces = [
          location.path(true),
          window.location.href,
          JSON.stringify(history.state ?? null),
          JSON.stringify((router.navigate as jest.Mock).mock.calls.map(([commands, extras]) =>
            [commands, extras?.queryParams, extras?.state])),
          JSON.stringify({ ...sessionStorage }),
          JSON.stringify({ ...localStorage }),
        ].join(' ');
        expect(traces).not.toContain(IDENTIFIER);
        expect(traces).not.toContain(encodeURIComponent(IDENTIFIER));
        expect(traces).not.toContain(NAME);
        expect(openDatabase).not.toHaveBeenCalled();
        // The only mark on the URL is the technical id of the open process.
        expect((router.navigate as jest.Mock).mock.calls).toEqual([
          [[], expect.objectContaining({ queryParams: { id: ID } })],
        ]);
      } finally {
        (globalThis as { indexedDB?: unknown }).indexedDB = indexedDbBefore;
      }
    });

    it('starts again from the default view when the page is reloaded: the search lives only in memory', () => {
      typeAndSearch('name', NAME);
      expect(component.search()).toEqual({ subject: NAME });

      // A reload builds a new application: nothing of the previous one is read back.
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [{ provide: IssuanceQueryService, useValue: { list: () => new Subject() } }] });
      const reloaded = TestBed.inject(CredentialListStateService).view('main');

      expect(reloaded.search()).toBeNull();
      expect(reloaded.filters()).toEqual({ statuses: [], entry: null, tenant: null });
    });
  });

  it('follows a language change in the names of the states and the entries', () => {
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', { credentialDetails: { VALID: 'VALID' } }, true);

    translate.use('en');

    expect(component.statusOptions().find(option => option.value === 'VALID')!.label).toBe('Valid');
    expect(component.entryOptions().find(option => option.value === 'doctor.sd.1')!.label).toBe('Doctor ID');
  });
  it('shows no tabs: the list looks as it did before the query API', () => {
    expect(el('#tab-main')).toBeNull();
    expect(el('#tab-archived')).toBeNull();
  });

  describe('archived view (AC-12, FR-11)', () => {
    let archived: CredentialManagementComponent;
    let archivedFixture: ComponentFixture<CredentialManagementComponent>;
    const archivedEl = (selector: string): HTMLElement | null => archivedFixture.nativeElement.querySelector(selector);

    beforeEach(() => {
      fixture.destroy();
      calls = [];
      (TestBed.inject(ActivatedRoute).snapshot as { data?: object }).data = { mode: 'archived' };
      archivedFixture = TestBed.createComponent(CredentialManagementComponent);
      archived = archivedFixture.componentInstance;
      archivedFixture.detectChanges();
    });

    const answerArchived = (list: IssuanceList): void => {
      const response = calls[calls.length - 1].response;
      response.next(list);
      response.complete();
      archivedFixture.detectChanges();
    };

    it('asks the API only for Archived', () => {
      expect(calls[0].filters.life_cycle_status).toEqual(['ARCHIVED']);
    });

    it('has no state filter, but keeps the type filter and the search', () => {
      expect(archivedEl('#status-filter')).toBeNull();
      expect(archivedEl('#type-filter')).not.toBeNull();
      expect(archivedEl('app-issuance-search')).not.toBeNull();
    });

    it('keeps its own filters apart from the main view', () => {
      archived.onTypeFilterChange(['doctor.sd.1']);

      expect(archived.selectedTypes()).toEqual(['doctor.sd.1']);
      expect(component.selectedTypes()).toEqual([]);
    });

    it('says "No hay atestaciones archivadas." when there is none, with no button to issue', () => {
      answerArchived({ issuances: [], next_cursor: null });

      expect(archivedEl('#empty-state-no-credentials')!.textContent).toContain('credentialManagement.listState.noArchived');
      expect(archivedEl('#empty-state-create-btn')).toBeNull();
    });

    it('opens the detail without any action', () => {
      const open = jest.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({
        afterClosed: () => new Subject(),
        close: jest.fn(),
      } as never);

      queryParamMap$.next(convertToParamMap({ id: ID }));

      expect(open.mock.calls[0][1]!.data as CredentialDetailsDrawerData).toEqual({ procedureId: ID, readOnly: true });
    });
  });

  // AC-13, FR-15: the platform administrator in the platform tenant, read only.
  describe('platform tenant (AC-13)', () => {
    let platform: CredentialManagementComponent;
    let platformFixture: ComponentFixture<CredentialManagementComponent>;
    const platformEl = (selector: string): HTMLElement | null => platformFixture.nativeElement.querySelector(selector);
    const platformHeaders = (): string[] =>
      Array.from(platformFixture.nativeElement.querySelectorAll('th') as NodeListOf<HTMLElement>).map(th => th.textContent!.trim());
    const answerPlatform = (list: IssuanceList): void => {
      const response = calls[calls.length - 1].response;
      response.next(list);
      response.complete();
      platformFixture.detectChanges();
    };

    beforeEach(() => {
      fixture.destroy();
      calls = [];
      metadataService.loadMetadata.mockClear();
      (TestBed.inject(AttestationCatalogService).searchIdentifierNames as jest.Mock).mockClear();
      configurations.set(null);
      authService.roleType.set(RoleType.SYSADMIN_READONLY);
      platformFixture = TestBed.createComponent(CredentialManagementComponent);
      platform = platformFixture.componentInstance;
      platformFixture.detectChanges();
    });

    it('is recognised by the read-only role', () => {
      expect(platform.isPlatform()).toBe(true);
      expect(platform.canWrite()).toBe(false);
    });

    it('reads neither the catalogue nor the metadata of a tenant', () => {
      expect(TestBed.inject(AttestationCatalogService).searchIdentifierNames).not.toHaveBeenCalled();
      expect(metadataService.loadMetadata).not.toHaveBeenCalled();
    });

    it('shows every tenant with the tenant column and each entry by its technical id', () => {
      configurations.set(CONFIGURATIONS);
      answerPlatform({ issuances: [summary({ tenant: 'sandbox' }), summary({ id: 'b', tenant: 'red-logistica', credential_configuration_id: 'label.w3c.1' })], next_cursor: null });

      expect(calls[0].filters.tenant).toBeUndefined();
      expect(platformHeaders()[0]).toBe('credentialManagement.tenant');
      const types = Array.from(platformFixture.nativeElement.querySelectorAll('td.mat-column-credential_type') as NodeListOf<HTMLElement>).map(td => td.textContent!.trim());
      expect(types).toEqual(expect.arrayContaining(['doctor.sd.1', 'credentialManagement.typeFamily.label']));
    });

    it('shows the tenant column even before any row arrives', () => {
      expect(platform.displayedColumns()[0]).toBe('tenant');
    });

    it('filters by one tenant on Enter and by every tenant once the field is blank (decision D2)', () => {
      const input = platformEl('#tenant-filter') as HTMLInputElement;
      expect(input.getAttribute('maxlength')).toBe('63');

      input.value = 'sandbox';
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      platformFixture.detectChanges();

      expect(calls[calls.length - 1].filters.tenant).toBe('sandbox');

      (platformEl('#tenant-filter-clear') as HTMLButtonElement).click();
      platformFixture.detectChanges();

      expect(calls[calls.length - 1].filters.tenant).toBeUndefined();
    });

    it('applies the tenant when the field loses the focus', () => {
      const input = platformEl('#tenant-filter') as HTMLInputElement;
      input.value = 'sandbox';
      input.dispatchEvent(new Event('blur'));

      expect(calls[calls.length - 1].filters.tenant).toBe('sandbox');
    });

    it('offers as types the technical id of the loaded entries and the one chosen, and sends it to the API', () => {
      answerPlatform({ issuances: [summary({ tenant: 'sandbox' }), summary({ id: 'b', tenant: 'kpmg', credential_configuration_id: 'label.w3c.1' })], next_cursor: null });

      expect(platform.typeOptions().map(option => option.value)).toEqual(['doctor.sd.1', 'label.w3c.1']);

      platform.onTypeFilterChange(['gone.sd.1']);

      expect(calls[calls.length - 1].filters.credential_configuration_id).toBe('gone.sd.1');
      expect(calls[calls.length - 1].filters.all_versions).toBeUndefined();
      expect(platform.typeOptions().map(option => option.label)).toContain('gone.sd.1');
    });

    it('searches by name only', () => {
      expect(platformEl('#search-by')).toBeNull();

      const search = platformEl('#search-input') as HTMLInputElement;
      search.value = 'garcia';
      search.dispatchEvent(new Event('input'));
      platformFixture.detectChanges();
      (platformEl('#search-submit') as HTMLButtonElement).click();

      expect(calls[calls.length - 1].kind).toBe('search');
      expect(calls[calls.length - 1].criterion).toEqual({ subject: 'garcia' });
    });

    it('shows no "Emitir" anywhere, not even in the empty state', () => {
      answerPlatform({ issuances: [], next_cursor: null });

      expect(platformEl('#create-button')).toBeNull();
      expect(platformEl('#admin-button')).toBeNull();
      expect(platformEl('#empty-state-create-btn')).toBeNull();
    });
  });
});

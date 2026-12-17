import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { IssuanceDetail, IssuanceList } from '../models/dto/issuance-query.dto';
import { IssuanceQueryService } from './issuance-query.service';
import { TenantService } from './tenant.service';

const SERVER_URL = 'https://sandbox.dev.eudistack.net/issuer';
const ISSUANCES_URL = `${SERVER_URL}/api/v1/issuances`;
const SEARCH_URL = `${ISSUANCES_URL}/search`;

const page: IssuanceList = {
  issuances: [
    {
      id: '0b6f1d2e-8c4a-4b1f-9e2d-7a5c3f8e1b90',
      organization_identifier: 'VATES-B00000000',
      credential_configuration_id: 'doctor.sd.1',
      life_cycle_status: 'VALID',
      subject: 'María García López',
      email: 'maria.garcia@red-logistica.example',
      delivery: 'email',
      valid_from: '2026-10-01T09:12:44Z',
      valid_until: '2027-10-01T09:12:44Z',
      created: '2026-10-01T09:10:02Z',
      created_by: 'admin@red-logistica.example',
      updated: '2026-10-01T09:12:44Z',
    },
  ],
  next_cursor: 'c2',
};

describe('IssuanceQueryService', () => {
  let service: IssuanceQueryService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: TenantService, useValue: { serverUrl: SERVER_URL } },
      ],
    });
    service = TestBed.inject(IssuanceQueryService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  describe('list', () => {
    it('asks the first page of the tenant, 50 at a time, with no other parameter when there is no filter', () => {
      let received: IssuanceList | undefined;
      service.list({}).subscribe(result => (received = result));

      const request = http.expectOne(req => req.url === ISSUANCES_URL);
      expect(request.request.method).toBe('GET');
      expect(request.request.params.keys()).toEqual(['limit']);
      expect(request.request.params.get('limit')).toBe('50');
      request.flush(page);

      expect(received).toEqual(page);
    });

    it('sends the states comma-separated, the catalogue entry, the tenant and the cursor', () => {
      service
        .list({ life_cycle_status: ['DRAFT', 'VALID'], credential_configuration_id: 'doctor.sd.1', tenant: 'sandbox' }, 'c2')
        .subscribe();

      const request = http.expectOne(req => req.url === ISSUANCES_URL);
      expect(request.request.params.get('life_cycle_status')).toBe('DRAFT,VALID');
      expect(request.request.params.get('credential_configuration_id')).toBe('doctor.sd.1');
      expect(request.request.params.get('tenant')).toBe('sandbox');
      expect(request.request.params.get('cursor')).toBe('c2');
      request.flush(page);
    });

    it('asks for every version of the entry only when told to, in the listing and in the search', () => {
      service.list({ credential_configuration_id: 'doctor.sd.1', all_versions: true }).subscribe();
      const all = http.expectOne(req => req.url === ISSUANCES_URL);
      expect(all.request.params.get('all_versions')).toBe('true');
      all.flush(page);

      service.list({ credential_configuration_id: 'doctor.sd.1' }).subscribe();
      const exact = http.expectOne(req => req.url === ISSUANCES_URL);
      expect(exact.request.params.has('all_versions')).toBe(false);
      exact.flush(page);

      service.search({ subject: 'garcia' }, { credential_configuration_id: 'doctor.sd.1', all_versions: true }).subscribe();
      const search = http.expectOne(req => req.url === SEARCH_URL);
      expect(search.request.body.all_versions).toBe(true);
      search.flush(page);
    });

    it('leaves out an empty state list', () => {
      service.list({ life_cycle_status: [] }).subscribe();

      const request = http.expectOne(req => req.url === ISSUANCES_URL);
      expect(request.request.params.has('life_cycle_status')).toBe(false);
      request.flush(page);
    });

    it('lets the problem of the API reach the caller untouched', () => {
      let failure: HttpErrorResponse | undefined;
      service.list({}).subscribe({ error: error => (failure = error) });

      http
        .expectOne(req => req.url === ISSUANCES_URL)
        .flush({ type: 'internal_error', title: 'x', status: 500, detail: 'd', instance: '/i' }, { status: 500, statusText: 'Server Error' });

      expect(failure?.status).toBe(500);
      expect(failure?.error.type).toBe('internal_error');
    });
  });

  describe('search', () => {
    it('sends the identifier and the filters in the body of a POST, never in the URL', () => {
      service
        .search({ identifier_type: 'colegiado', identifier: '28/12345' }, { life_cycle_status: ['VALID'], credential_configuration_id: 'doctor.sd.1' })
        .subscribe();

      const request = http.expectOne(req => req.url === SEARCH_URL);
      expect(request.request.method).toBe('POST');
      expect(request.request.params.keys()).toEqual([]);
      expect(request.request.urlWithParams).toBe(SEARCH_URL);
      expect(request.request.body).toEqual({
        identifier_type: 'colegiado',
        identifier: '28/12345',
        life_cycle_status: ['VALID'],
        credential_configuration_id: 'doctor.sd.1',
        limit: 50,
      });
      request.flush(page);
    });

    it('sends the name with the tenant and repeats the body with the cursor for the next page', () => {
      service.search({ subject: 'garcia' }, { tenant: 'sandbox' }, 'c2').subscribe();

      const request = http.expectOne(req => req.url === SEARCH_URL);
      expect(request.request.urlWithParams).toBe(SEARCH_URL);
      expect(request.request.body).toEqual({ subject: 'garcia', tenant: 'sandbox', limit: 50, cursor: 'c2' });
      request.flush(page);
    });
  });

  describe('detail', () => {
    it('asks the process by its identifier', () => {
      const detail: IssuanceDetail = { ...page.issuances[0], credential: { givenName: 'María' } };
      let received: IssuanceDetail | undefined;
      service.detail('0b6f1d2e-8c4a-4b1f-9e2d-7a5c3f8e1b90').subscribe(result => (received = result));

      const request = http.expectOne(`${ISSUANCES_URL}/0b6f1d2e-8c4a-4b1f-9e2d-7a5c3f8e1b90`);
      expect(request.request.method).toBe('GET');
      request.flush(detail);

      expect(received).toEqual(detail);
    });

    it('encodes the identifier in the path', () => {
      service.detail('a/b').subscribe({ error: () => undefined });

      http.expectOne(`${ISSUANCES_URL}/a%2Fb`).flush(null, { status: 400, statusText: 'Bad Request' });
    });
  });
});

import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_PATH } from '../constants/api-paths.constants';
import {
  ISSUANCE_PAGE_SIZE,
  IssuanceDetail,
  IssuanceFilters,
  IssuanceList,
  IssuanceSearchCriterion,
  IssuanceSearchRequest,
} from '../models/dto/issuance-query.dto';
import { TenantService } from './tenant.service';

/**
 * Client of the query API of the issuer: the listing, the search and the detail of the issuance processes.
 *
 * It only does HTTP. Errors reach the caller untouched, so the section turns the problem `type` into its
 * message in one place (design EUD-303 AD-4); nothing here reads or shows the `detail` of the API.
 */
@Injectable({ providedIn: 'root' })
export class IssuanceQueryService {
  private readonly http = inject(HttpClient);
  private readonly tenantService = inject(TenantService);

  private get issuancesUrl(): string {
    return `${this.tenantService.serverUrl}${API_PATH.PROCEDURES}`;
  }

  /** One page of the listing, ordered by last change, most recent first. */
  public list(filters: IssuanceFilters, cursor?: string): Observable<IssuanceList> {
    let params = new HttpParams().set('limit', ISSUANCE_PAGE_SIZE);
    if (filters.life_cycle_status?.length) {
      params = params.set('life_cycle_status', filters.life_cycle_status.join(','));
    }
    if (filters.credential_configuration_id) {
      params = params.set('credential_configuration_id', filters.credential_configuration_id);
    }
    if (filters.all_versions) {
      params = params.set('all_versions', true);
    }
    if (filters.tenant) {
      params = params.set('tenant', filters.tenant);
    }
    if (cursor) {
      params = params.set('cursor', cursor);
    }
    return this.http.get<IssuanceList>(this.issuancesUrl, { params });
  }

  /**
   * One page of a search by a search identifier or by name. The searched value and the filters travel in the
   * body, never in the URL (SEC-26): a next page repeats the same body with the cursor.
   */
  public search(criterion: IssuanceSearchCriterion, filters: IssuanceFilters, cursor?: string): Observable<IssuanceList> {
    const body: IssuanceSearchRequest = { ...criterion, limit: ISSUANCE_PAGE_SIZE };
    if (filters.life_cycle_status?.length) {
      body.life_cycle_status = [...filters.life_cycle_status];
    }
    if (filters.credential_configuration_id) {
      body.credential_configuration_id = filters.credential_configuration_id;
    }
    if (filters.all_versions) {
      body.all_versions = true;
    }
    if (filters.tenant) {
      body.tenant = filters.tenant;
    }
    if (cursor) {
      body.cursor = cursor;
    }
    return this.http.post<IssuanceList>(`${this.tenantService.serverUrl}${API_PATH.ISSUANCE_SEARCH}`, body);
  }

  /** The full issuance process, attestation data included. The API leaves an audit record of every access. */
  public detail(id: string): Observable<IssuanceDetail> {
    return this.http.get<IssuanceDetail>(`${this.issuancesUrl}/${encodeURIComponent(id)}`);
  }
}

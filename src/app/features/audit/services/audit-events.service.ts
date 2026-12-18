import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_PATH } from 'src/app/core/constants/api-paths.constants';
import { TenantService } from 'src/app/core/services/tenant.service';
import { AuditEventsPage, AuditQuery } from '../models/audit-event.model';

export const AUDIT_PAGE_SIZE = 100;

/** Longest `actor_id` the API accepts in a query (`openapi.yaml` of EUD-329, `maxLength: 200`). */
export const AUDIT_ACTOR_ID_MAX_LENGTH = 200;

/**
 * Reads the audit events of the tenant from the audit API (EUD-293), the only way the section gets them.
 *
 * The URL is built from `TenantService.auditUrl`, which `oidc-config.builder.ts` declares in
 * `secureRoutes`: only then does the auth interceptor attach the session token.
 */
@Injectable({ providedIn: 'root' })
export class AuditEventsService {
  private readonly http = inject(HttpClient);
  private readonly tenantService = inject(TenantService);

  /**
   * One page of the query, newest first. The actor (`actor_id`) and the event types (`event_type`, comma-separated)
   * are resolved by the API. Every page of a listing is asked with the same query and `order`: the cursor of the API
   * belongs to them.
   */
  public list(query: AuditQuery, cursor?: string): Observable<AuditEventsPage> {
    let params = new HttpParams()
      .set('from', query.period.from.toISOString())
      .set('to', query.period.to.toISOString())
      .set('order', 'desc')
      .set('limit', AUDIT_PAGE_SIZE);
    if (query.actorId) {
      params = params.set('actor_id', query.actorId);
    }
    if (query.eventTypes?.length) {
      params = params.set('event_type', query.eventTypes.join(','));
    }
    if (cursor) {
      params = params.set('cursor', cursor);
    }
    return this.http.get<AuditEventsPage>(`${this.tenantService.auditUrl}${API_PATH.AUDIT_EVENTS}`, { params });
  }
}

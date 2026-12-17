import { AUDIT_RESULTS } from '../constants/audit-catalogue.constants';

export type AuditResult = (typeof AUDIT_RESULTS)[number];

export interface AuditActor {
  kind: string;
  id: string;
  name?: string;
  email?: string;
  organization?: string;
}

/** The fields of an audit event the listing shows (`AuditEvent` of the audit API). */
export interface AuditEvent {
  event_id: string;
  event_type: string;
  occurred_at: string;
  organization?: string;
  actor: AuditActor;
  /** `<kind>:<id>`. */
  resource: string;
  result: string;
  reason?: string;
}

export interface AuditEventsPage {
  events: AuditEvent[];
  next_cursor: string | null;
}

export interface AuditPeriod {
  from: Date;
  to: Date;
}

/**
 * What one listing asks the API: the period and the actor, which the API resolves (design EUD-331 AD-3). The cursor
 * of the API belongs to it, so every next page is asked with the very same query. The event types are filtered in
 * the browser, over the events loaded (Tech Lead, 2026-12-09).
 */
export interface AuditQuery {
  period: AuditPeriod;
  /** Exact `actor.id`, sent as `actor_id`. */
  actorId?: string;
}

/** The query filters by actor, besides the period. */
export const hasFilters = (query: AuditQuery): boolean => !!query.actorId;

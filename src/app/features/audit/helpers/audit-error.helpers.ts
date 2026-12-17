import { HttpErrorResponse } from '@angular/common/http';

export interface AuditErrorMessage {
  /** i18n key of the message. */
  key: string;
  params?: { seconds: number };
  /** The session is no longer valid: the section offers to sign in again. */
  sessionExpired: boolean;
}

const SESSION_EXPIRED: AuditErrorMessage = { key: 'audit.error.session_expired', sessionExpired: true };
const NO_ACCESS: AuditErrorMessage = { key: 'audit.error.no_access', sessionExpired: false };
const GENERIC: AuditErrorMessage = { key: 'audit.error.generic', sessionExpired: false };

/**
 * The message for an error of the audit API: its RFC 9457 `type` decides (PRD EUD-331 §5), with the
 * status as the fallback for the two that carry a wait or a re-login (401 and 429) when no body came.
 */
export function toAuditErrorMessage(error: unknown): AuditErrorMessage {
  const response = error instanceof HttpErrorResponse ? error : null;
  switch (response?.error?.type) {
    case 'period_archived':
      return { key: 'audit.error.period_archived', sessionExpired: false };
    case 'BAD_REQUEST':
      return isPeriodError(response) ? { key: 'audit.error.bad_request', sessionExpired: false } : GENERIC;
    case 'insufficient_permission':
    case 'tenant_mismatch':
    case 'tenant_not_resolved':
      return NO_ACCESS;
    case 'invalid_token':
    case 'authentication_error':
      return SESSION_EXPIRED;
    case 'rate_limited':
      return rateLimited(response);
    default:
      return fromStatus(response);
  }
}

const PERIOD_FIELDS = new Set(['from', 'to']);

/**
 * The API answers `BAD_REQUEST` for the period, for any other parameter (`actor_id`, `limit`…) and for a cursor
 * that does not belong to the query. Only `violations[].field` tells them apart (design EUD-331 §8): the message
 * about the period is for a violation of `from` or `to`; anything else, `unknown_event_type` included, is generic.
 */
function isPeriodError(response: HttpErrorResponse): boolean {
  const violations: unknown = response.error?.violations;
  return Array.isArray(violations)
    && violations.some(violation => PERIOD_FIELDS.has(String((violation as { field?: unknown } | null)?.field)));
}

function fromStatus(response: HttpErrorResponse | null): AuditErrorMessage {
  if (response?.status === 401) {
    return SESSION_EXPIRED;
  }
  if (response?.status === 429) {
    return rateLimited(response);
  }
  return GENERIC;
}

function rateLimited(response: HttpErrorResponse): AuditErrorMessage {
  const seconds = Number.parseInt(response.headers?.get('Retry-After') ?? '', 10);
  return Number.isFinite(seconds) && seconds > 0
    ? { key: 'audit.error.rate_limited', params: { seconds }, sessionExpired: false }
    : { key: 'audit.error.rate_limited_short', sessionExpired: false };
}

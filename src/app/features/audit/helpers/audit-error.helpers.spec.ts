import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { toAuditErrorMessage } from './audit-error.helpers';

const problem = (type: string, status: number, headers?: Record<string, string>): HttpErrorResponse =>
  new HttpErrorResponse({ status, error: { type }, headers: new HttpHeaders(headers) });

const badRequest = (violations?: unknown): HttpErrorResponse =>
  new HttpErrorResponse({ status: 400, error: { type: 'BAD_REQUEST', violations } });

// The table of PRD EUD-331 §5: what the API answers, and the message the auditor reads.
describe('toAuditErrorMessage', () => {

  it.each([
    ['period_archived', 409, 'audit.error.period_archived'],
    ['insufficient_permission', 403, 'audit.error.no_access'],
    ['tenant_mismatch', 403, 'audit.error.no_access'],
    ['tenant_not_resolved', 403, 'audit.error.no_access'],
    ['invalid_token', 401, 'audit.error.session_expired'],
    ['authentication_error', 401, 'audit.error.session_expired'],
  ])('maps %s (status %s) to %s', (type, status, key) => {
    expect(toAuditErrorMessage(problem(type, status)).key).toBe(key);
  });

  it('asks to sign in again only when the session is no longer valid', () => {
    expect(toAuditErrorMessage(problem('invalid_token', 401)).sessionExpired).toBe(true);
    expect(toAuditErrorMessage(problem('authentication_error', 401)).sessionExpired).toBe(true);
    expect(toAuditErrorMessage(problem('insufficient_permission', 403)).sessionExpired).toBe(false);
  });

  // A 400 is about the period only when the API says so in violations[].field (design §8, AC-11).
  describe('400', () => {
    it.each(['from', 'to'])('explains the period for a violation of %s', field => {
      expect(toAuditErrorMessage(badRequest([{ field, message: 'The period must not exceed 31 days' }])).key)
        .toBe('audit.error.bad_request');
    });

    it('explains the period when one of several violations is of the period', () => {
      expect(toAuditErrorMessage(badRequest([{ field: 'actor_id', message: 'm' }, { field: 'to', message: 'm' }])).key)
        .toBe('audit.error.bad_request');
    });

    it.each([
      ['another parameter', [{ field: 'actor_id', message: 'actor_id must not exceed 200 characters' }]],
      ['a cursor of another query', [{ field: 'cursor', message: 'The cursor does not belong to this query' }]],
      ['no violations', undefined],
      ['empty violations', []],
      ['violations that are not objects', ['from', null]],
    ])('shows the generic message for %s', (_, violations) => {
      expect(toAuditErrorMessage(badRequest(violations)).key).toBe('audit.error.generic');
    });

    it('shows the generic message for an event type the API does not know', () => {
      expect(toAuditErrorMessage(problem('unknown_event_type', 400)).key).toBe('audit.error.generic');
    });
  });

  describe('rate_limited', () => {
    it('carries the seconds the API asks to wait', () => {
      const message = toAuditErrorMessage(problem('rate_limited', 429, { 'Retry-After': '37' }));

      expect(message).toEqual({ key: 'audit.error.rate_limited', params: { seconds: 37 }, sessionExpired: false });
    });

    it('says "a few seconds" when the API sends no valid wait', () => {
      expect(toAuditErrorMessage(problem('rate_limited', 429)).key).toBe('audit.error.rate_limited_short');
      expect(toAuditErrorMessage(problem('rate_limited', 429, { 'Retry-After': 'soon' })).key)
        .toBe('audit.error.rate_limited_short');
      expect(toAuditErrorMessage(problem('rate_limited', 429, { 'Retry-After': '0' })).key)
        .toBe('audit.error.rate_limited_short');
    });
  });

  describe('without a known type', () => {
    it('treats a 401 as an expired session', () => {
      expect(toAuditErrorMessage(new HttpErrorResponse({ status: 401 }))).toEqual(
        { key: 'audit.error.session_expired', sessionExpired: true });
    });

    it('treats a 429 as rate limiting, reading the wait from the header', () => {
      const error = new HttpErrorResponse({ status: 429, headers: new HttpHeaders({ 'Retry-After': '5' }) });

      expect(toAuditErrorMessage(error).params).toEqual({ seconds: 5 });
    });

    it.each([0, 404, 500, 503])('shows the generic message for status %s', status => {
      expect(toAuditErrorMessage(new HttpErrorResponse({ status, error: { type: 'service_unavailable' } })).key)
        .toBe('audit.error.generic');
    });

    it('shows the generic message for something that is not an HTTP error', () => {
      expect(toAuditErrorMessage(new Error('boom')).key).toBe('audit.error.generic');
      expect(toAuditErrorMessage(undefined).key).toBe('audit.error.generic');
    });

    it('survives a body that is not an object', () => {
      expect(toAuditErrorMessage(new HttpErrorResponse({ status: 500, error: 'plain text' })).key)
        .toBe('audit.error.generic');
    });
  });
});

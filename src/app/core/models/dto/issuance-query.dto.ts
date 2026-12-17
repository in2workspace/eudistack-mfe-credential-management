/**
 * Contract of the query API of the issuer (`listIssuances`, `searchIssuances`, `getIssuance`), as fixed by the
 * `openapi.yaml` of the query API (design 1.1). The portal reads only this shape: there is no fallback to the
 * former `credential_procedures` response (design EUD-303 AD-8).
 */

export const ISSUANCE_LIFE_CYCLE_STATUSES = [
  'DRAFT',
  'WITHDRAWN',
  'ISSUED',
  'VALID',
  'REVOKED',
  'EXPIRED',
  'ARCHIVED',
] as const;

export type IssuanceLifeCycleStatus = (typeof ISSUANCE_LIFE_CYCLE_STATUSES)[number];

export type IssuanceDelivery = 'email' | 'ui' | 'direct';

/** One issuance process of a page, without the attestation data. */
export interface IssuanceSummary {
  id: string;
  organization_identifier: string;
  credential_configuration_id: string;
  credential_format?: string;
  life_cycle_status: IssuanceLifeCycleStatus;
  subject?: string;
  email?: string;
  delivery?: IssuanceDelivery;
  valid_from?: string | null;
  valid_until?: string | null;
  created: string;
  created_by?: string;
  updated: string;
  /** Only from the platform tenant. */
  tenant?: string;
}

/** A page of the listing or of a search. `next_cursor` is null on the last page. */
export interface IssuanceList {
  issuances: IssuanceSummary[];
  next_cursor: string | null;
}

/** The full issuance process: the summary plus the attestation data received at issuance. */
export interface IssuanceDetail extends IssuanceSummary {
  credential: Record<string, unknown>;
}

/** Page size the section asks for (design EUD-303 AD-1). */
export const ISSUANCE_PAGE_SIZE = 50;

/** Filters shared by the listing and the search. Empty or missing values are not sent. */
export interface IssuanceFilters {
  life_cycle_status?: readonly IssuanceLifeCycleStatus[];
  credential_configuration_id?: string;
  /** Every version of the type and format of `credential_configuration_id`, which it needs; that exact one if missing. */
  all_versions?: boolean;
  /** Only accepted from the platform tenant. */
  tenant?: string;
}

/** A search is by a search identifier of the person or by the person's name, never both. */
export type IssuanceSearchCriterion =
  | { identifier_type: string; identifier: string }
  | { subject: string };

/** Body of `POST /api/v1/issuances/search`: the searched value travels only here, never in the URL (SEC-26). */
export type IssuanceSearchRequest = IssuanceSearchCriterion & {
  life_cycle_status?: IssuanceLifeCycleStatus[];
  credential_configuration_id?: string;
  all_versions?: boolean;
  tenant?: string;
  limit: number;
  cursor?: string;
};

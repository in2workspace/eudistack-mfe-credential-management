/* =============================================================================
 * LEGACY CREDENTIAL SUPPORT — TEMPORARY, SELF-CONTAINED, REMOVABLE
 * =============================================================================
 *
 * WHY THIS EXISTS
 * ---------------
 * Credentials migrated from an older issuer/wallet carry PRE-VERSIONED type
 * names in their `type[]` array — e.g. "LEARCredentialEmployee",
 * "LEARCredentialMachine", "gx:LabelCredential" — instead of the current
 * versioned configuration ids ("learcredential.employee.w3c.4", ...). Their
 * stored `credential_configuration_id` is also a legacy value
 * (e.g. "LEAR_CREDENTIAL_EMPLOYEE"), so an exact lookup against the issuer
 * metadata (`credential_configurations_supported`) FAILS and the details view
 * cannot resolve a schema.
 *
 * Additionally, the oldest (DOME v1) credentials use a different data shape:
 *   - powers use `tmf_domain` / `tmf_function` / `tmf_action`
 *     (current model: `domain` / `function` / `action`)
 *   - mandator uses `emailAddress` (current model: `email`)
 *   - mandatee may use `first_name` / `last_name` / `emailAddress`
 *     (current model: `firstName` / `lastName` / `email`)
 *
 * WHAT THIS DOES
 * --------------
 *   - matchLegacyConfig():     resolves a legacy `type[]` to the HIGHEST
 *                              versioned W3C config of the same type, whether or not
 *                              the tenant still publishes the versions that declare
 *                              the legacy name (employee -> w3c.4, machine -> w3c.3,
 *                              label -> w3c.2). Legacy and current credentials then
 *                              show the same fields.
 *   - normalizeLegacyCredential(): rewrites the old field names above so the
 *                              existing renderers work unchanged.
 *
 * HOW TO REMOVE (when no legacy issuances remain in the DB)
 * ---------------------------------------------------------
 *   1. Delete this folder (`legacy/`).
 *   2. In credential-details.service.ts, delete the two guarded
 *      "LEGACY fallback" blocks (resolveSchema + credentialDisplayName$).
 *   3. (Optional) drop CredentialIssuerMetadataService.getAllConfigurations()
 *      if unused elsewhere.
 * Behaviour then reverts to exact-lookup-only, with no residue.
 * ============================================================================= */

import { CredentialConfigurationDto } from 'src/app/core/models/dto/credential-issuer-metadata.dto';
import { parseCredentialConfigurationId } from 'src/app/core/helpers/credential-configuration-id';

export interface LegacyConfigMatch {
  configId: string;
  config: CredentialConfigurationDto;
}

/** Types that carry no credential-specific meaning and must be ignored when matching. */
const GENERIC_TYPES = new Set(['VerifiableCredential', 'VerifiableAttestation']);

/**
 * Resolves a legacy credential's `type[]` to the highest version among the W3C configurations
 * that declare its specific (non-generic) type or whose id names the same type
 * (`LEARCredentialEmployee` and `learcredential.employee.w3c.4`).
 *
 * Returns null when nothing matches (caller keeps its existing behaviour).
 */
export function matchLegacyConfig(
  vcTypes: readonly string[] | undefined,
  allConfigs: Record<string, CredentialConfigurationDto> | null | undefined,
): LegacyConfigMatch | null {
  if (!vcTypes?.length || !allConfigs) {
    return null;
  }

  const specificTypes = vcTypes.filter(t => !!t && !GENERIC_TYPES.has(t));
  if (specificTypes.length === 0) {
    return null;
  }

  const specificTypeNames = new Set(specificTypes.map(normalizeTypeName));
  let best: LegacyConfigMatch | null = null;
  let bestVersion = -Infinity;

  for (const [configId, config] of Object.entries(allConfigs)) {
    // Only W3C configurations declare types: a legacy credential never takes an SD-JWT schema.
    const declaredTypes = config.credential_definition?.type;
    if (!declaredTypes) {
      continue;
    }

    const parsed = parseCredentialConfigurationId(configId);
    const isSameType = parsed !== null
      && specificTypeNames.has(normalizeTypeName(parsed.lineage.slice(0, -(parsed.formatFamily.length + 1))));
    if (!isSameType && !declaredTypes.some(t => specificTypes.includes(t))) {
      continue;
    }

    const version = parsed?.version ?? 0;
    if (version > bestVersion) {
      bestVersion = version;
      best = { configId, config };
    }
  }

  return best;
}

/**
 * Returns a normalized COPY of a legacy credential so the standard schema
 * builder and renderers work unchanged. Idempotent on modern-shaped data.
 */
export function normalizeLegacyCredential<T>(vc: T): T {
  if (!vc || typeof vc !== 'object') {
    return vc;
  }

  // Plain-JSON deep clone — the credential is signed data, never mutate the original.
  const clone = JSON.parse(JSON.stringify(vc));
  const mandate = clone?.credentialSubject?.mandate;

  if (mandate) {
    if (Array.isArray(mandate.power)) {
      mandate.power = mandate.power.map(normalizePower);
    }

    const mandator = mandate.mandator;
    if (mandator && mandator.email == null && mandator.emailAddress != null) {
      mandator.email = mandator.emailAddress;
    }

    if (mandate.mandatee) {
      mandate.mandatee = normalizeMandatee(mandate.mandatee);
    }
  }

  return clone as T;
}

/**
 * Removes a trailing version-marker parenthetical from a display name
 * (e.g. "LEAR Credential Employee (DOME v3)" -> "LEAR Credential Employee").
 *
 * The legacy fallback may resolve a higher-versioned schema than the credential's
 * actual vintage, so the schema's own "(DOME vN)" suffix would be misleading.
 */
export function stripLegacyVersionSuffix(name: string): string {
  return name.replace(/\s*\((?:DOME\s*)?v\d+\)\s*$/i, '').trim();
}

/** `LEARCredentialEmployee` and `learcredential.employee` are the same type written in two ways. */
function normalizeTypeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Maps the old mandatee keys onto the current ones; a key the mandatee lacks is not added. */
function normalizeMandatee(mandatee: Record<string, unknown>): Record<string, unknown> {
  const m = { ...mandatee };
  if (m['firstName'] == null && m['first_name'] != null) {
    m['firstName'] = m['first_name'];
  }
  if (m['lastName'] == null && m['last_name'] != null) {
    m['lastName'] = m['last_name'];
  }
  if (m['email'] == null && m['emailAddress'] != null) {
    m['email'] = m['emailAddress'];
  }
  return m;
}

/** Maps DOME v1 `tmf_*` power keys onto the current `domain` / `function` / `action` keys. */
function normalizePower(power: unknown): unknown {
  if (!power || typeof power !== 'object') {
    return power;
  }

  const p = { ...(power as Record<string, unknown>) };
  if (p['domain'] == null && p['tmf_domain'] != null) {
    p['domain'] = p['tmf_domain'];
  }
  if (p['function'] == null && p['tmf_function'] != null) {
    p['function'] = p['tmf_function'];
  }
  if (p['action'] == null && p['tmf_action'] != null) {
    p['action'] = p['tmf_action'];
  }
  return p;
}

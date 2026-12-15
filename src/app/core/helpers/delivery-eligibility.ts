import { CredentialConfigurationDto } from '../models/dto/credential-issuer-metadata.dto';

/**
 * Whether a credential type is cryptographically bound to a holder key.
 *
 * `proof_types_supported` is the single signal behind that question (ADR-110, EUD-168): it is the
 * field obliging the wallet to send a signed key proof, and the key the issuer builds `cnf` from
 * comes out of that proof. Absent, there is no key to bind.
 *
 * Read this rather than `cryptographic_binding_methods_supported`, which describes how key material
 * is represented and not whether it is required. Deriving it from the published metadata is the
 * point: the issuer decides the same way from the same field.
 *
 * It no longer narrows the delivery modes: since EUD-406 (EUD-254 AD-9) a bound type may be delivered
 * by any mode, `direct` with the holder key in the request.
 */
export function requiresHolderBinding(config: CredentialConfigurationDto | undefined): boolean {
  const proofTypes = config?.proof_types_supported;
  return !!proofTypes && Object.keys(proofTypes).length > 0;
}

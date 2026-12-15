import { requiresHolderBinding } from './delivery-eligibility';
import { CredentialConfigurationDto } from '../models/dto/credential-issuer-metadata.dto';

describe('delivery-eligibility', () => {

  const bound: CredentialConfigurationDto = {
    format: 'jwt_vc_json',
    proof_types_supported: { jwt: { proof_signing_alg_values_supported: ['ES256'] } },
  };

  const unbound: CredentialConfigurationDto = { format: 'jwt_vc_json' };

  describe('requiresHolderBinding', () => {

    it('is true when proof_types_supported is present and non-empty', () => {
      expect(requiresHolderBinding(bound)).toBe(true);
    });

    it('is false when proof_types_supported is absent', () => {
      expect(requiresHolderBinding(unbound)).toBe(false);
    });

    it('treats an empty proof_types_supported as absent', () => {
      // ADR-110 asks for absence to be declared by removing the key, but an issuer that publishes the
      // empty form must not be read as demanding a proof it never asks for.
      expect(requiresHolderBinding({ format: 'jwt_vc_json', proof_types_supported: {} })).toBe(false);
    });

    it('is false for an unknown configuration', () => {
      expect(requiresHolderBinding(undefined)).toBe(false);
    });

    it('ignores cryptographic_binding_methods_supported', () => {
      // That field describes how key material is represented, not whether it is required. Reading it
      // as an obligation is the confusion ADR-110 removes.
      const misleading = {
        format: 'jwt_vc_json',
        cryptographic_binding_methods_supported: ['did:key'],
      } as CredentialConfigurationDto;

      expect(requiresHolderBinding(misleading)).toBe(false);
    });
  });
});

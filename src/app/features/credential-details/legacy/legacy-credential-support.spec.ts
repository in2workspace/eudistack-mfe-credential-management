import { matchLegacyConfig, normalizeLegacyCredential, stripLegacyVersionSuffix } from './legacy-credential-support';
import { CredentialConfigurationDto } from 'src/app/core/models/dto/credential-issuer-metadata.dto';

function cfg(type: string[]): CredentialConfigurationDto {
  return {
    format: 'jwt_vc_json',
    credential_definition: { type },
    credential_metadata: { display: [], claims: [] },
  };
}

// Mirrors the relevant shape of credential_configurations_supported.
const CONFIGS: Record<string, CredentialConfigurationDto> = {
  'learcredential.employee.w3c.2': cfg(['VerifiableCredential', 'LEARCredentialEmployee']),
  'learcredential.employee.w3c.3': cfg(['VerifiableCredential', 'LEARCredentialEmployee']),
  'learcredential.employee.w3c.4': cfg(['VerifiableCredential', 'learcredential.employee.w3c.4']),
  'learcredential.machine.w3c.1': cfg(['VerifiableCredential', 'LEARCredentialMachine']),
  'learcredential.machine.w3c.2': cfg(['VerifiableCredential', 'LEARCredentialMachine']),
  'learcredential.machine.w3c.3': cfg(['VerifiableCredential', 'learcredential.machine.w3c.3']),
  'gx.labelcredential.w3c.1': cfg(['VerifiableCredential', 'gx:LabelCredential']),
  'gx.labelcredential.w3c.2': cfg(['VerifiableCredential', 'gx.labelcredential.w3c.2']),
};

describe('matchLegacyConfig', () => {
  const EXPECTED = [
    ['LEARCredentialEmployee', 'learcredential.employee.w3c.4'],
    ['LEARCredentialMachine', 'learcredential.machine.w3c.3'],
    ['gx:LabelCredential', 'gx.labelcredential.w3c.2'],
  ];

  it.each(EXPECTED)('resolves %s to the current version when the old ones are published (%s)', (type, configId) => {
    expect(matchLegacyConfig([type, 'VerifiableCredential'], CONFIGS)?.configId).toBe(configId);
  });

  it.each(EXPECTED)('resolves %s to the current version when it is the only one published (%s)', (type, configId) => {
    const currentOnly = Object.fromEntries(EXPECTED.map(([, id]) => [id, CONFIGS[id]]));
    expect(matchLegacyConfig(['VerifiableCredential', type], currentOnly)?.configId).toBe(configId);
  });

  it('never resolves to an SD-JWT configuration', () => {
    const sdJwt: CredentialConfigurationDto = { ...cfg([]), format: 'dc+sd-jwt', credential_definition: undefined };
    expect(matchLegacyConfig(['LEARCredentialEmployee'], { 'learcredential.employee.sd.9': sdJwt })).toBeNull();
  });

  it('resolves by the declared type a configuration whose id names another one', () => {
    const configs = { 'other.name.w3c.1': cfg(['VerifiableCredential', 'LEARCredentialEmployee']) };
    expect(matchLegacyConfig(['LEARCredentialEmployee'], configs)?.configId).toBe('other.name.w3c.1');
  });

  it('returns null when no config declares the type', () => {
    expect(matchLegacyConfig(['SomethingUnknown'], CONFIGS)).toBeNull();
  });

  it('returns null for only-generic types', () => {
    expect(matchLegacyConfig(['VerifiableCredential'], CONFIGS)).toBeNull();
  });

  it('returns null for empty/undefined input', () => {
    expect(matchLegacyConfig(undefined, CONFIGS)).toBeNull();
    expect(matchLegacyConfig([], CONFIGS)).toBeNull();
    expect(matchLegacyConfig(['LEARCredentialEmployee'], null)).toBeNull();
  });
});

describe('stripLegacyVersionSuffix', () => {
  it('removes a trailing "(DOME vN)" suffix', () => {
    expect(stripLegacyVersionSuffix('LEAR Credential Employee (DOME v3)')).toBe('LEAR Credential Employee');
    expect(stripLegacyVersionSuffix('Credencial LEAR Máquina (DOME v2)')).toBe('Credencial LEAR Máquina');
  });

  it('removes a trailing "(vN)" suffix without the DOME prefix', () => {
    expect(stripLegacyVersionSuffix('Some Credential (v1)')).toBe('Some Credential');
  });

  it('leaves names without a version suffix unchanged', () => {
    expect(stripLegacyVersionSuffix('LEAR Credential Employee')).toBe('LEAR Credential Employee');
    expect(stripLegacyVersionSuffix('Gaia-X Label Credential')).toBe('Gaia-X Label Credential');
  });

  it('does not strip non-version parentheticals', () => {
    expect(stripLegacyVersionSuffix('Credential (Beta)')).toBe('Credential (Beta)');
  });
});

describe('normalizeLegacyCredential', () => {
  it('maps DOME v1 tmf_* power keys onto domain/function/action', () => {
    const vc = {
      type: ['VerifiableCredential', 'LEARCredentialMachine'],
      credentialSubject: {
        mandate: {
          power: [{ id: 'p1', tmf_domain: 'DOME', tmf_function: 'Certification', tmf_action: ['Attest', 'Upload'] }],
        },
      },
    };

    const out: any = normalizeLegacyCredential(vc);
    const power = out.credentialSubject.mandate.power[0];
    expect(power.domain).toBe('DOME');
    expect(power.function).toBe('Certification');
    expect(power.action).toEqual(['Attest', 'Upload']);
  });

  it('maps mandator.emailAddress onto email', () => {
    const vc = {
      credentialSubject: { mandate: { mandator: { emailAddress: 'jesus.ruiz@in2.es' } } },
    };
    const out: any = normalizeLegacyCredential(vc);
    expect(out.credentialSubject.mandate.mandator.email).toBe('jesus.ruiz@in2.es');
  });

  it('maps the old mandatee keys onto firstName, lastName and email', () => {
    const vc = {
      credentialSubject: { mandate: { mandatee: { first_name: 'Ada', last_name: 'Lovelace', emailAddress: 'ada@example.org' } } },
    };
    const out: any = normalizeLegacyCredential(vc);
    expect(out.credentialSubject.mandate.mandatee)
      .toMatchObject({ firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.org' });
  });

  it('adds no person fields to a machine mandatee', () => {
    const vc = { credentialSubject: { mandate: { mandatee: { domain: 'machine.example.org' } } } };
    const out: any = normalizeLegacyCredential(vc);
    expect(out.credentialSubject.mandate.mandatee).toEqual({ domain: 'machine.example.org' });
  });

  it('leaves modern-shaped data unchanged (idempotent)', () => {
    const vc = {
      credentialSubject: {
        mandate: {
          mandator: { email: 'a@b.c' },
          power: [{ domain: 'DOME', function: 'Onboarding', action: ['Execute'], type: 'domain' }],
        },
      },
    };
    const out: any = normalizeLegacyCredential(vc);
    expect(out.credentialSubject.mandate.mandator.email).toBe('a@b.c');
    expect(out.credentialSubject.mandate.power[0].function).toBe('Onboarding');
    expect(out.credentialSubject.mandate.power[0].action).toEqual(['Execute']);
  });

  it('does not mutate the original credential', () => {
    const vc: any = { credentialSubject: { mandate: { mandator: { emailAddress: 'x@y.z' } } } };
    normalizeLegacyCredential(vc);
    expect(vc.credentialSubject.mandate.mandator.email).toBeUndefined();
  });

  it('handles credentials without a mandate gracefully', () => {
    expect(() => normalizeLegacyCredential({ credentialSubject: {} })).not.toThrow();
    expect(normalizeLegacyCredential(null)).toBeNull();
  });
});

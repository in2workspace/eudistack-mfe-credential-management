import {
  MACHINE_CONFIGURATION_ID_PREFIXES_FOR_TEST,
  isMachineConfiguration,
  requiresRequestHolderKey,
} from './machine-holder-key';

describe('machine-holder-key', () => {

  /** Pins the reach of the key generation: changing it has to be deliberate. */
  it('covers exactly the two machine credential families', () => {
    expect(MACHINE_CONFIGURATION_ID_PREFIXES_FOR_TEST).toEqual([
      'learcredential.machine.sd.',
      'learcredential.machine.w3c.',
    ]);
  });

  it.each([
    'learcredential.machine.sd.1',
    'learcredential.machine.w3c.3',
    'learcredential.machine.sd.2',
    'learcredential.machine.w3c.4',
  ])('requires a holder key for %s delivered direct (AC-07)', configId => {
    expect(requiresRequestHolderKey(configId, 'direct')).toBe(true);
  });

  it.each([
    ['learcredential.machine.sd.1', 'ui'],
    ['learcredential.machine.w3c.3', 'ui'],
    ['learcredential.machine.sd.1', 'email'],
    ['learcredential.machine.w3c.3', 'email'],
  ] as const)('does not require one for %s delivered by %s: the wallet proves its key (AC-08)', (configId, mode) => {
    expect(requiresRequestHolderKey(configId, mode)).toBe(false);
  });

  it.each([
    'learcredential.employee.w3c.4',
    'gx.labelcredential.w3c.2',
    'eu.europa.ec.eudi.pid.1',
    'doctorid.sd.1',
  ])('does not require one for %s, even direct', configId => {
    expect(requiresRequestHolderKey(configId, 'direct')).toBe(false);
  });

  it('does not leak to a type that merely starts alike', () => {
    // 'learcredential.machinery' shares a prefix with 'learcredential.machine' up to the dot that
    // ends the family name, which is exactly why the prefixes carry that trailing dot.
    expect(isMachineConfiguration('learcredential.machinery.w3c.1')).toBe(false);
    expect(requiresRequestHolderKey('learcredential.machinery.w3c.1', 'direct')).toBe(false);
  });

  it('is false for an undefined configuration or mode', () => {
    expect(requiresRequestHolderKey(undefined, 'direct')).toBe(false);
    expect(requiresRequestHolderKey('learcredential.machine.w3c.3', undefined)).toBe(false);
  });
});

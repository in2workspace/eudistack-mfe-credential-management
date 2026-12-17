import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { CredentialDetailsService } from './credential-details.service';
import { FormBuilder } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { Router } from '@angular/router';
import { IssuanceQueryService } from 'src/app/core/services/issuance-query.service';
import { HttpErrorResponse } from '@angular/common/http';
import { EMPTY } from 'rxjs';
import { IssuanceActionOutcome } from './credential-actions.service';
import { DialogWrapperService } from 'src/app/shared/components/dialog/dialog-wrapper/dialog-wrapper.service';
import { CredentialActionsService } from './credential-actions.service';
import { CredentialIssuerMetadataService } from 'src/app/core/services/credential-issuer-metadata.service';
import { AuthService } from 'src/app/core/services/auth.service';
import { RoleType } from 'src/app/core/models/enums/auth-rol-type.enum';
import { of, Subject, throwError } from 'rxjs';
import { Injector } from '@angular/core';
import { DetailsKeyValueField, DetailsGroupField, ViewModelSchema } from 'src/app/core/models/entity/lear-credential-details';
import { ComponentPortal } from '@angular/cdk/portal';
import { LEARCredentialEmployee, LEARCredential } from 'src/app/core/models/entity/lear-credential';
import { LEARCredentialDataNormalizer } from '../utils/lear-credential-data-normalizer';

describe('CredentialDetailsService', () => {
  let service: CredentialDetailsService;

  const mockIssuanceQueryService = {
    detail: jest.fn(),
  };

  const mockCredentialActionsService = {
    credentialRevoked$: new Subject<string>(),
    openRevokeCredentialDialog: jest.fn(),
    openWithdrawCredentialDialog: jest.fn().mockReturnValue(EMPTY),
    openArchiveCredentialDialog: jest.fn().mockReturnValue(EMPTY),
  };

  const mockMetadataService = {
    loadMetadata: jest.fn().mockReturnValue(of(void 0)),
    getConfigurationById: jest.fn().mockReturnValue(undefined),
    getAllConfigurations: jest.fn().mockReturnValue(null),
  };

  const mockDialogWrapperService = {
    openErrorInfoDialog: jest.fn()
  } as any;
  const mockRouter = {} as any;

  const mockAuthService = {
    getUserRole: jest.fn().mockReturnValue(RoleType.LEAR),
    login: jest.fn(),
    roleType: signal(RoleType.LEAR),
    tenantType: signal('simple'),
    isSysAdminRole: signal(false),
    organizationIdentifier: signal(''),
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
    // SessionExpiryService remembers its last sign-in in sessionStorage: each test starts without one.
    sessionStorage.clear();
    mockCredentialActionsService.openWithdrawCredentialDialog.mockReturnValue(EMPTY);
    mockCredentialActionsService.openArchiveCredentialDialog.mockReturnValue(EMPTY);
    // Some tests switch the shared role to read only: each test starts from a role that can write.
    mockAuthService.roleType.set(RoleType.LEAR);

    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [
        CredentialDetailsService,
        FormBuilder,
        { provide: IssuanceQueryService, useValue: mockIssuanceQueryService },
        { provide: CredentialActionsService, useValue: mockCredentialActionsService },
        { provide: CredentialIssuerMetadataService, useValue: mockMetadataService },
        { provide: DialogWrapperService, useValue: mockDialogWrapperService },
        { provide: Router, useValue: mockRouter },
        { provide: AuthService, useValue: mockAuthService },
      ],
    });

    service = TestBed.inject(CredentialDetailsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should set the procedureId$ signal when setProcedureId is called', () => {
    service.setProcedureId('abc123');
    expect(service.procedureId$()).toBe('abc123');
  });

  it('getProcedureId ha de retornar el valor de procedureId$', () => {
  (service as any).procedureId$ = () => 'proc-123';
  expect((service as any).getProcedureId()).toBe('proc-123');
});



  describe('evaluateFieldMain', () => {
 it('should evaluate “key-value” and “group” correctly', () => {
    const credStub = { foo: 'bar' } as any;

    const kv: DetailsKeyValueField = {
      type: 'key-value',
      key: 'x',
      value: (c: any) => 'valX',
      custom: {
        token: 'T' as any,
        component: class {},
        value: (c: any) => 'V'
      }
    };

    const grp: DetailsGroupField = {
      type: 'group',
      key: 'g',
      value: (c: any) => [
        { type: 'key-value', key: 'y', value: 'valY' }
      ] as DetailsKeyValueField[]
    };

    const kvGroup: DetailsGroupField = {
      type: 'group',
      key: 'gKv',
      value: [ kv ]
    };

    const schema: ViewModelSchema = {
      main: [ kvGroup, grp ],
      side: []
    };

    const evaluated = (service as any).evaluateSchemaValues(schema, credStub);

    const evaluatedGroup = evaluated.main[0] as any;
    expect(evaluatedGroup.key).toBe('gKv');
    expect(Array.isArray(evaluatedGroup.value)).toBeTruthy();

    const evaluatedKv = evaluatedGroup.value[0] as any;
    expect(evaluatedKv.key).toBe('x');
    expect(evaluatedKv.value).toBe('valX');
    expect(evaluatedKv.custom!.value).toBe('V');

    const evaluatedDynGroup = evaluated.main[1] as any;
    expect(evaluatedDynGroup.key).toBe('g');
    expect(Array.isArray(evaluatedDynGroup.value)).toBeTruthy();
    expect((evaluatedDynGroup.value[0] as any).value).toBe('valY');
  });
});


  describe('computed signals', () => {
    const mockVc = {
      validFrom: '2024-01-01',
      validUntil: '2024-12-31',
      credentialStatus: 'VALID'
    } as any;

    beforeEach(() => {
      // reset signals
      service.procedureId$.set('');
      service.credentialProcedureDetails$.set(undefined);
      // for the computed‐override tests
      jest.restoreAllMocks();
    });

    it('lifeCycleStatus$() should be undefined when no data', () => {
      expect(service.lifeCycleStatus$()).toBeUndefined();
    });

    it('lifeCycleStatus$() should return data.life_cycle_status', () => {
      const payload = { life_cycle_status: 'PENDING' } as any;
      service.credentialProcedureDetails$.set(payload);
      expect(service.lifeCycleStatus$()).toBe('PENDING');
    });

    it('credential$() should return vc when present', () => {
      service.credentialProcedureDetails$.set({ credential: { vc: mockVc } } as any);
      expect(service.credential$()).toBe(mockVc);
    });

    it('credential$() should be undefined when no vc', () => {
      service.credentialProcedureDetails$.set({ credential: { vc: undefined } } as any);
      expect(service.credential$()).toBeUndefined();
    });

    describe('credentialFormat$', () => {
      const setProcedure = (configId: string | undefined, vcType: string[] = []) =>
        service.credentialProcedureDetails$.set({
          credential_configuration_id: configId,
          credential: { vc: { type: vcType } },
        } as any);

      it('credentialFormat$() maps a jwt_vc_json configuration to the W3C label key', () => {
        // Arrange
        mockMetadataService.getConfigurationById.mockReturnValue({ format: 'jwt_vc_json' });
        setProcedure('learcredential.employee.w3c.1');

        // Act
        const result = service.credentialFormat$();

        // Assert
        expect(result).toEqual({ labelKey: 'credentialIssuance.format.w3cVcDm', token: 'jwt_vc_json' });
      });

      it('credentialFormat$() maps a dc+sd-jwt configuration to the SD-JWT label key', () => {
        // Arrange
        mockMetadataService.getConfigurationById.mockReturnValue({ format: 'dc+sd-jwt' });
        setProcedure('learcredential.employee.sd.1');

        // Act
        const result = service.credentialFormat$();

        // Assert
        expect(result).toEqual({ labelKey: 'credentialIssuance.format.sdJwt', token: 'dc+sd-jwt' });
      });

      it('credentialFormat$() prefers the metadata format over the one in the configuration id', () => {
        // Arrange
        mockMetadataService.getConfigurationById.mockReturnValue({ format: 'dc+sd-jwt' });
        setProcedure('learcredential.employee.w3c.1');

        // Act
        const result = service.credentialFormat$();

        // Assert
        expect(result?.labelKey).toBe('credentialIssuance.format.sdJwt');
      });

      it('credentialFormat$() falls back to the configuration id format when metadata does not resolve it', () => {
        // Arrange
        mockMetadataService.getConfigurationById.mockReturnValue(undefined);
        mockMetadataService.getAllConfigurations.mockReturnValue(null);
        setProcedure('learcredential.employee.sd.1');

        // Act
        const result = service.credentialFormat$();

        // Assert
        expect(result).toEqual({ labelKey: 'credentialIssuance.format.sdJwt', token: 'sd' });
      });

      it('credentialFormat$() returns the raw token when the format has no label', () => {
        // Arrange
        mockMetadataService.getConfigurationById.mockReturnValue(undefined);
        mockMetadataService.getAllConfigurations.mockReturnValue(null);
        setProcedure('learcredential.employee.foo.1');

        // Act
        const result = service.credentialFormat$();

        // Assert
        expect(result).toEqual({ labelKey: null, token: 'foo' });
      });

      it('credentialFormat$() resolves a legacy credential through its VC type', () => {
        // Arrange
        mockMetadataService.getConfigurationById.mockReturnValue(undefined);
        mockMetadataService.getAllConfigurations.mockReturnValue({
          'learcredential.employee.w3c.2': {
            format: 'jwt_vc_json',
            credential_definition: { type: ['VerifiableCredential', 'LEARCredentialEmployee'] },
          },
        });
        setProcedure('LEAR_CREDENTIAL_EMPLOYEE', ['VerifiableCredential', 'LEARCredentialEmployee']);

        // Act
        const result = service.credentialFormat$();

        // Assert
        expect(result?.labelKey).toBe('credentialIssuance.format.w3cVcDm');
      });

      it('credentialFormat$() is undefined when nothing identifies the format', () => {
        // Arrange
        mockMetadataService.getConfigurationById.mockReturnValue(undefined);
        mockMetadataService.getAllConfigurations.mockReturnValue(null);
        setProcedure(undefined);

        // Act
        const result = service.credentialFormat$();

        // Assert
        expect(result).toBeUndefined();
      });
    });

    it('credentialValidFrom$() and credentialValidUntil$() fallback to empty string', () => {
      expect(service.credentialValidFrom$()).toBe('');
      expect(service.credentialValidUntil$()).toBe('');
    });

    it('credentialValidFrom$() and credentialValidUntil$() map from vc', () => {
      service.credentialProcedureDetails$.set({ credential: { vc: mockVc } } as any);
      expect(service.credentialValidFrom$()).toBe('2024-01-01');
      expect(service.credentialValidUntil$()).toBe('2024-12-31');
    });

    it('credentialStatus$() returns vc.credentialStatus', () => {
      service.credentialProcedureDetails$.set({ credential: { vc: mockVc } } as any);
      expect(service.credentialStatus$()).toBe('VALID');
    });

    it('credentialType$() returns credential_configuration_id from details', () => {
      service.credentialProcedureDetails$.set({
        credential_configuration_id: 'learcredential.employee.w3c.1',
        credential: { vc: mockVc }
      } as any);
      expect(service.credentialType$()).toBe('learcredential.employee.w3c.1');
    });

    it('issuerOrganization$() reads the organization of an object issuer', () => {
      service.credentialProcedureDetails$.set({
        credential: { vc: { ...mockVc, issuer: { id: 'did:elsi:x', organization: 'Engineering S.p.A.' } } }
      } as any);
      expect(service.issuerOrganization$()).toBe('Engineering S.p.A.');
    });

    it('issuerOrganization$() is undefined for a string issuer or none at all', () => {
      service.credentialProcedureDetails$.set({ credential: { vc: { ...mockVc, issuer: 'did:elsi:x' } } } as any);
      expect(service.issuerOrganization$()).toBeUndefined();
      service.credentialProcedureDetails$.set({ credential: { vc: mockVc } } as any);
      expect(service.issuerOrganization$()).toBeUndefined();
    });

    it('credentialTypeFamilyLabelKey$() names the family whatever the format and version', () => {
      service.credentialProcedureDetails$.set({
        credential_configuration_id: 'learcredential.employee.w3c.1',
        credential: { vc: mockVc }
      } as any);
      expect(service.credentialTypeFamilyLabelKey$()).toBe('credentialManagement.typeFamily.employee');
    });

    it('credentialTypeFamilyLabelKey$() falls back to the credential type when there is no configuration id', () => {
      service.credentialProcedureDetails$.set({
        credential: { vc: { ...mockVc, type: ['VerifiableCredential', 'LEARCredentialMachine'] } }
      } as any);
      expect(service.credentialTypeFamilyLabelKey$()).toBe('credentialManagement.typeFamily.machine');
    });

    it('showSideTemplateCard$() is false by default, true when sideViewModel has items', () => {
      expect(service.showSideTemplateCard$()).toBe(false);
      service.sideViewModel$.set([ { foo: 'bar' } as any ]);
      expect(service.showSideTemplateCard$()).toBe(true);
    });

      describe('revoke credential validation', () => {
        // dc+sd-jwt credentials carry an IETF Token Status List, and for a legacy status list (PlainListEntity)
        // the Issuer answers `not_revocable`: it decides what can be revoked, so the button shows for all of them.
        it.each([
          ['BitstringStatusListEntry', { type: 'BitstringStatusListEntry' }],
          ['TokenStatusListEntry', { type: 'TokenStatusListEntry' }],
          ['PlainListEntity', { type: 'PlainListEntity' }],
          ['no credential status', undefined],
        ])('showRevokeCredentialButton$() returns true for VALID and %s', (_label: string, credentialStatus: object | undefined) => {
          service.credentialProcedureDetails$.set({
            life_cycle_status: 'VALID',
            credential: {
              vc: {
                validFrom: '',
                validUntil: '',
                credentialStatus,
              },
            },
          } as any);

          expect(service.showRevokeCredentialButton$()).toBe(true);
        });

        it('showRevokeCredentialButton$() returns false for VALID when the role is read only', () => {
          mockAuthService.roleType.set(RoleType.SYSADMIN_READONLY);
          try {
            service.credentialProcedureDetails$.set({ life_cycle_status: 'VALID', credential: { vc: {} } } as any);

            expect(service.showRevokeCredentialButton$()).toBe(false);
          } finally {
            mockAuthService.roleType.set(RoleType.LEAR);
          }
        });

        it('showRevokeCredentialButton$() returns false for a non-VALID lifecycle status', () => {
          service.credentialProcedureDetails$.set({
            life_cycle_status: 'DRAFT',
            credential: {
              vc: {
                validFrom: '',
                validUntil: '',
                credentialStatus: {
                  type: 'BitstringStatusListEntry',
                },
              },
            },
          } as any);

          expect(service.showRevokeCredentialButton$()).toBe(false);
        });

        describe('multi_org tenant admin on an SD-JWT credential with root mandate (EUD-253 R1, AC-03)', () => {
          const buildSdCredential = (organizationIdentifier: string) => {
            const rawSdCredential: any = {
              vct: 'learcredential.employee.sd.1',
              status: { status_list: { uri: 'https://issuer.example/token/v1/credentials/status/3', idx: 1 } },
              mandate: {
                mandator: { organizationIdentifier },
                mandatee: { first_name: 'Alice', last_name: 'Wonder', email: 'alice@example.com' },
                power: [{ action: ['Execute'], domain: 'SANDBOX', function: 'Onboarding', type: 'domain' }],
              },
            };
            return new LEARCredentialDataNormalizer().normalizeLearCredential(rawSdCredential);
          };

          beforeEach(() => {
            mockAuthService.roleType.set(RoleType.TENANT_ADMIN);
            mockAuthService.tenantType.set('multi_org');
            mockAuthService.isSysAdminRole.set(false);
            mockAuthService.organizationIdentifier.set('VATES-A15456585');
          });

          afterEach(() => {
            mockAuthService.roleType.set(RoleType.LEAR);
            mockAuthService.tenantType.set('simple');
            mockAuthService.isSysAdminRole.set(false);
            mockAuthService.organizationIdentifier.set('');
          });

          it('showRevokeCredentialButton$() returns true when the credential belongs to the admin organization', () => {
            service.credentialProcedureDetails$.set({
              life_cycle_status: 'VALID',
              credential: { vc: buildSdCredential('VATES-A15456585') },
            } as any);

            expect(service.showRevokeCredentialButton$()).toBe(true);
          });

          it('showRevokeCredentialButton$() returns true when the credential belongs to another organization of the tenant', () => {
            service.credentialProcedureDetails$.set({
              life_cycle_status: 'VALID',
              credential: { vc: buildSdCredential('VATES-B00000000') },
            } as any);

            expect(service.showRevokeCredentialButton$()).toBe(true);
          });
        });
      });


      it('showRevokeCredentialButton$ is false by default', () => {
        expect(service.showRevokeCredentialButton$()).toBe(false);
      });

      it('showActionsButtonsContainer$() és true si almenys un botó està visible', () => {
        service.credentialProcedureDetails$.set({
          life_cycle_status: 'DRAFT',
          credential: { vc: { type: ['learcredential.employee.w3c.1'], validFrom: '', validUntil: '', credentialStatus: 'OK' } }
        } as any);

        expect(service.showWithdrawCredentialButton$()).toBe(true);
        expect(service.showActionsButtonsContainer$()).toBe(true);
      });
  });


describe('openRevokeCredentialDialog', () => {
  it('opens the revocation dialog of the issuance for a VALID credential, whatever its status list type', () => {
    service.credentialProcedureDetails$.set({
      id: 'issuance-1',
      life_cycle_status: 'VALID',
      credential: { vc: { credentialStatus: { type: 'PlainListEntity' } } },
    } as any);

    service.openRevokeCredentialDialog();

    expect(mockCredentialActionsService.openRevokeCredentialDialog).toHaveBeenCalledWith('issuance-1');
    expect(mockDialogWrapperService.openErrorInfoDialog).not.toHaveBeenCalled();
  });

  it('does not open the dialog when the credential is not VALID', () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    service.credentialProcedureDetails$.set({ id: 'issuance-1', life_cycle_status: 'REVOKED', credential: { vc: {} } } as any);

    service.openRevokeCredentialDialog();

    expect(mockCredentialActionsService.openRevokeCredentialDialog).not.toHaveBeenCalled();
    expect(mockDialogWrapperService.openErrorInfoDialog).toHaveBeenCalled();
  });
});

describe('after a revocation', () => {
  function loadProcedure(procedureId: string) {
    const svc: any = service;
    const vc = { foo: 'bar' };
    jest.spyOn(svc, 'loadCredentialDetails').mockReturnValue(of({ id: procedureId, credential: { vc } }));
    jest.spyOn(svc, 'resolveSchema').mockReturnValue({ schema: {}, vcForEvaluation: vc });
    jest.spyOn(svc, 'evaluateSchemaValues').mockReturnValue({});
    jest.spyOn(svc, 'setViewModels').mockImplementation(() => {});
    svc.loadCredentialModels();
    return svc;
  }

  it('reads the detail of its own attestation again, without leaving the drawer', () => {
    const svc = loadProcedure('issuance-1');
    svc.loadCredentialDetails.mockClear();

    mockCredentialActionsService.credentialRevoked$.next('issuance-1');

    expect(svc.loadCredentialDetails).toHaveBeenCalledTimes(1);
  });

  it('ignores the revocation of another attestation', () => {
    const svc = loadProcedure('issuance-1');
    svc.loadCredentialDetails.mockClear();

    mockCredentialActionsService.credentialRevoked$.next('issuance-2');

    expect(svc.loadCredentialDetails).not.toHaveBeenCalled();
  });

  it('flags a failed second read like any other failed request', () => {
    const svc = loadProcedure('issuance-1');
    svc.loadCredentialDetails.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500, error: { type: 'internal_error' } })));

    mockCredentialActionsService.credentialRevoked$.next('issuance-1');

    expect(svc.loadError$()?.key).toBe('credentialManagement.messages.detail.internalError');
  });

  it('stops listening once the service is destroyed', () => {
    const svc = loadProcedure('issuance-1');
    svc.loadCredentialDetails.mockClear();

    TestBed.resetTestingModule();
    mockCredentialActionsService.credentialRevoked$.next('issuance-1');

    expect(svc.loadCredentialDetails).not.toHaveBeenCalled();
  });
});

describe('Load models', () => {
  it('should load and evaluate credential models correctly', () => {
    const svc: any = service;

    const vc = { foo: 'bar' };
    const mockData = { credential: { vc } };
    jest.spyOn(svc, 'loadCredentialDetails').mockReturnValue(of(mockData));

    const schemaResult = { schema: { schemaKey: 'schemaVal' }, vcForEvaluation: vc };
    const resolveSchemaSpy = jest.spyOn(svc, 'resolveSchema').mockReturnValue(schemaResult);
    const evaluated = { evaluatedKey: 'evaluatedVal' };
    const evaluateSpy = jest.spyOn(svc, 'evaluateSchemaValues').mockReturnValue(evaluated);
    const templateSpy = jest.spyOn(svc, 'setViewModels').mockImplementation(() => {});

    svc.loadCredentialModels();

    expect(svc.loadCredentialDetails).toHaveBeenCalled();
    expect(resolveSchemaSpy).toHaveBeenCalledWith(mockData, vc);
    expect(evaluateSpy).toHaveBeenCalledWith(schemaResult.schema, vc);
    expect(templateSpy).toHaveBeenCalledWith(evaluated, svc.injector);
    expect(svc.loadError$()).toBeUndefined();
  });

  it('keeps the panel open with the message of the detail when the read fails (AC-14, ES-07)', () => {
    const svc: any = service;
    jest.spyOn(svc, 'loadCredentialDetails').mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 404, error: { type: 'issuance_not_found', detail: 'for integrators' } }))
    );

    svc.loadCredentialModels();

    expect(svc.loadError$()).toEqual(expect.objectContaining({ key: 'credentialManagement.messages.detail.internalError' }));
    expect(JSON.stringify(svc.loadError$())).not.toContain('integrators');
  });

  it('says the session expired and signs in again after a moment (AC-16)', () => {
    jest.useFakeTimers();
    try {
      const svc: any = service;
      jest.spyOn(svc, 'loadCredentialDetails').mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 401, error: { type: 'authentication_error' } }))
      );

      svc.loadCredentialModels();

      expect(svc.loadError$().key).toBe('credentialManagement.messages.sessionExpired');
      expect(mockAuthService.login).not.toHaveBeenCalled();
      jest.advanceTimersByTime(3000);
      expect(mockAuthService.login).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('clears a previous error once the detail loads', () => {
    const svc: any = service;
    svc.loadError$.set({ key: 'x' });
    const vc = { foo: 'bar' };
    jest.spyOn(svc, 'loadCredentialDetails').mockReturnValue(of({ credential: { vc } }));
    jest.spyOn(svc, 'resolveSchema').mockReturnValue({ schema: {}, vcForEvaluation: vc });
    jest.spyOn(svc, 'evaluateSchemaValues').mockReturnValue({});
    jest.spyOn(svc, 'setViewModels').mockImplementation(() => {});

    svc.loadCredentialModels();

    expect(svc.loadError$()).toBeUndefined();
  });

  it('flags a procedure carrying no credential instead of throwing', () => {
    const svc: any = service;
    jest.spyOn(svc, 'loadCredentialDetails').mockReturnValue(of({ credential: {} }));
    const templateSpy = jest.spyOn(svc, 'setViewModels');

    svc.loadCredentialModels();

    expect(svc.loadError$()).toBe('missingCredential');
    expect(templateSpy).not.toHaveBeenCalled();
  });
});

describe('resolveSchema legacy fallback', () => {
  it('resolves a legacy machine by VC type and normalizes tmf_ powers + emailAddress', () => {
    const machineConfig = {
      format: 'jwt_vc_json',
      credential_definition: { type: ['VerifiableCredential', 'LEARCredentialMachine'] },
      credential_metadata: {
        display: [{ name: 'LEAR Credential Machine (DOME v2)', locale: 'en' }],
        claims: [{ path: ['credentialSubject', 'mandate', 'power'], display: [] }],
      },
    };
    mockMetadataService.getConfigurationById.mockReturnValue(undefined);
    mockMetadataService.getAllConfigurations.mockReturnValue({ 'learcredential.machine.w3c.2': machineConfig });

    const vc = {
      type: ['VerifiableCredential', 'LEARCredentialMachine'],
      credentialSubject: {
        mandate: {
          power: [{ id: 'p1', tmf_domain: 'DOME', tmf_function: 'Certification', tmf_action: ['Attest'] }],
          mandator: { emailAddress: 'jesus.ruiz@in2.es' },
        },
      },
    } as any;
    const data = { credential_configuration_id: 'LEAR_CREDENTIAL_MACHINE', credential: { vc } } as any;

    const result = (service as any).resolveSchema(data, vc);

    expect(result.schema).toBeDefined();
    const normalizedPower = result.vcForEvaluation.credentialSubject.mandate.power[0];
    expect(normalizedPower.function).toBe('Certification');
    expect(normalizedPower.action).toEqual(['Attest']);
    expect(result.vcForEvaluation.credentialSubject.mandate.mandator.email).toBe('jesus.ruiz@in2.es');
  });

  it('shows a legacy label with the current schema when the tenant publishes no old version', () => {
    const claims = [{ path: ['credentialSubject', 'gx:labelLevel'], display: [{ name: 'Label Level', locale: 'en' }] }];
    mockMetadataService.getConfigurationById.mockReturnValue(undefined);
    mockMetadataService.getAllConfigurations.mockReturnValue({
      'gx.labelcredential.w3c.2': {
        format: 'jwt_vc_json',
        credential_definition: { type: ['VerifiableCredential', 'gx.labelcredential.w3c.2'] },
        credential_metadata: { display: [], claims },
      },
    });
    const vc = {
      type: ['gx:LabelCredential', 'VerifiableCredential'],
      issuer: 'did:elsi:VATES-B60645900',
      credentialSubject: { id: 'urn:label', 'gx:labelLevel': 'BL' },
    } as any;
    const data = { credential_configuration_id: 'LABEL_CREDENTIAL', credential: { vc } } as any;

    const result = (service as any).resolveSchema(data, vc);

    const [field] = result.schema.main[0].value;
    expect(field.label).toBe('Label Level');
    expect(field.value(result.vcForEvaluation)).toBe('credentialDetails.labelLevelValue.BL');
  });

  it('still throws when neither exact nor legacy resolution matches', () => {
    mockMetadataService.getConfigurationById.mockReturnValue(undefined);
    mockMetadataService.getAllConfigurations.mockReturnValue({});
    const vc = { type: ['VerifiableCredential', 'UnknownCredential'] } as any;
    const data = { credential_configuration_id: 'UNKNOWN', credential: { vc } } as any;
    expect(() => (service as any).resolveSchema(data, vc)).toThrow(/No schema available/);
  });
});

describe('resolveSchema hardcoded LEAR fallback', () => {
  beforeEach(() => {
    // Metadata that describes nothing: neither the exact lookup nor the legacy type match resolves.
    mockMetadataService.getConfigurationById.mockReturnValue(undefined);
    mockMetadataService.getAllConfigurations.mockReturnValue({});
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('describes a machine credential no metadata covers', () => {
    const vc = {
      type: ['LEARCredentialMachine', 'VerifiableCredential'],
      issuer: 'did:elsi:VATES-B60645900',
      credentialSubject: {
        mandate: {
          mandator: {
            commonName: 'Testa Mandatora',
            email: 'roger.miret@in2.es',
            organization: 'IN2 INGENIERIA DE LA INFORMACION SOCIEDAD LIMITADA',
            organizationIdentifier: 'VATES-B60645900',
          },
          mandatee: { id: 'did:key:zDnaey7Z', domain: 'issuer.dome-marketplace-sbx.org' },
          power: [{ action: ['Execute'], domain: 'DOME', function: 'Onboarding', type: 'domain' }],
        },
      },
    } as any;
    const data = { credential_configuration_id: 'LEAR_CREDENTIAL_MACHINE', credential: { vc } } as any;

    const result = (service as any).resolveSchema(data, vc);

    expect(result.schema.main.map((group: any) => group.key)).toEqual(['mandator', 'mandatee', 'power']);
    // The issuer side card comes from the credential itself, so it survives the missing metadata.
    expect(result.schema.side.map((group: any) => group.key)).toEqual(['issuer']);
  });

  it('describes an employee credential no metadata covers', () => {
    const vc = {
      type: ['LEARCredentialEmployee', 'VerifiableCredential'],
      credentialSubject: {
        mandate: {
          mandatee: { firstName: 'mandatee-inn', lastName: 'mandator-altia', email: 'roger.miret@in2.es' },
          mandator: { commonName: 'test manda', email: 'roger.miret@altia.es' },
          power: [{ action: ['Execute'], domain: 'DOME', function: 'Onboarding', type: 'domain' }],
        },
      },
    } as any;
    const data = { credential: { vc } } as any;

    const result = (service as any).resolveSchema(data, vc);

    const mandatee = result.schema.main.find((group: any) => group.key === 'mandatee');
    const resolved = mandatee.value.map((field: any) => field.value(result.vcForEvaluation));
    expect(resolved).toEqual(['mandatee-inn mandator-altia', 'roger.miret@in2.es']);
  });

  it('prefers the metadata claims over the fallback whenever they exist', () => {
    mockMetadataService.getConfigurationById.mockReturnValue({
      format: 'jwt_vc_json',
      credential_metadata: {
        display: [],
        claims: [{ path: ['credentialSubject', 'mandate', 'mandator', 'country'], display: [] }],
      },
    });
    const vc = { type: ['LEARCredentialEmployee'], credentialSubject: { mandate: { mandator: { country: 'ES' } } } } as any;
    const data = { credential_configuration_id: 'learcredential.employee.w3c.4', credential: { vc } } as any;

    const result = (service as any).resolveSchema(data, vc);

    // The single declared claim, not the fallback's mandator/mandatee pair.
    expect(result.schema.main).toHaveLength(1);
    expect((result.schema.main[0].value as any[]).map(field => field.key)).toEqual(['country']);
  });

  it('still throws for a credential that is neither employee nor machine', () => {
    const vc = { type: ['VerifiableCredential', 'UnknownCredential'] } as any;
    const data = { credential_configuration_id: 'UNKNOWN', credential: { vc } } as any;

    expect(() => (service as any).resolveSchema(data, vc)).toThrow(/No schema available/);
  });
});

describe('shouldIncludeSideField', () => {
  it('should include fields with a key other than "issuer"', () => {
    const field: any = { key: 'other', type: 'key-value', value: null };
    expect((service as any).shouldIncludeSideField(field)).toBe(true);
  });

  it('should exclude issuer when type is key-value and value is null', () => {
    const field: any = { key: 'issuer', type: 'key-value', value: null };
    expect((service as any).shouldIncludeSideField(field)).toBe(false);
  });

  it('should include issuer when type is key-value and value is not null', () => {
    const field: any = { key: 'issuer', type: 'key-value', value: 'foo' };
    expect((service as any).shouldIncludeSideField(field)).toBe(true);
  });

  it('should exclude issuer when type is group and all children values are null', () => {
    const field: any = {
      key: 'issuer',
      type: 'group',
      value: [
        { type: 'key-value', value: null },
        { type: 'key-value', value: null },
      ],
    };
    expect((service as any).shouldIncludeSideField(field)).toBe(false);
  });

  it('should include issuer when type is group and at least one child value is not null', () => {
    const field: any = {
      key: 'issuer',
      type: 'group',
      value: [
        { type: 'key-value', value: null },
        { type: 'key-value', value: 'bar' },
      ],
    };
    expect((service as any).shouldIncludeSideField(field)).toBe(true);
  });
});

describe('setViewModels', () => {
  let mockMainViewModel$: { set: jest.Mock<any, any> };
  let mockSideViewModel$: { set: jest.Mock<any, any> };

  beforeEach(() => {
    // Mock the internal template model subjects
    mockMainViewModel$ = { set: jest.fn() };
    mockSideViewModel$ = { set: jest.fn() };
    (service as any).mainViewModel$ = mockMainViewModel$;
    (service as any).sideViewModel$ = mockSideViewModel$;
  });

  it('should extend main and side schemas and set the template models', () => {
    // Arrange dummy schema and injector
    const dummySchema: any = { main: { foo: 'bar' }, side: { baz: 'qux' } };
    const dummyInjector = {} as Injector;

    // Prepare extended schemas
    const extendedMain = { foo: 'extended' };
    const extendedSide = { baz: 'extended' };
    // Spy on extendFields to return extended schemas in order
    const extendSpy = jest.spyOn(service as any, 'extendFields')
      .mockReturnValueOnce(extendedMain)
      .mockReturnValueOnce(extendedSide);

    // Act: call the private method
    (service as any).setViewModels(dummySchema, dummyInjector);

    // Assert extendFields calls
    expect(extendSpy).toHaveBeenCalledWith(dummySchema.main, dummyInjector);
    expect(extendSpy).toHaveBeenCalledWith(dummySchema.side, dummyInjector);

    // Assert that template models are set
    expect(mockMainViewModel$.set).toHaveBeenCalledWith(extendedMain);
    expect(mockSideViewModel$.set).toHaveBeenCalledWith(extendedSide);
  });
});

describe('extendFields', () => {
  it('should return identical fields array when no custom or group', () => {
    // Arrange
    const fields: any[] = [
      { key: 'field1', type: 'key-value', value: 'val', custom: null }
    ];
    const injector = Injector.create({ providers: [] });

    // Act
    const result = (service as any).extendFields(fields, injector);

    // Assert
    expect(result).toEqual(fields);
    expect(result[0].portal).toBeUndefined();
  });

  it('should add portal property when custom is defined', () => {
    // Arrange dummy component and token/value
    class DummyComponent {};
    const token = 'TEST_TOKEN';
    const tokenInjectionValue = 'injectedValue';

    const fields: any[] = [
      {
        key: 'field2',
        type: 'custom',
        value: 'val2',
        custom: {
          token,
          value: tokenInjectionValue,
          component: DummyComponent
        }
      }
    ];
    const injector = Injector.create({ providers: [] });

    // Act
    const result = (service as any).extendFields(fields, injector);
    const extended = result[0];

    // Assert portal instance and injector behavior
    expect(extended.portal).toBeInstanceOf(ComponentPortal);
    expect((extended.portal as ComponentPortal<any>).component).toBe(DummyComponent);
    // The portal.injector should provide the custom value
    expect(extended.portal.injector.get(token)).toBe(tokenInjectionValue);
  });

  it('should recursively extend group fields', () => {
    // Arrange a nested group field
    const nested: any = {
      key: 'nested',
      type: 'key-value',
      value: 'nestedVal',
      custom: null
    };
    const groupField: any = {
      key: 'groupField',
      type: 'group',
      value: [nested],
      custom: null
    };
    const injector = Injector.create({ providers: [] });

    // Spy on extendFields to track recursive calls
    const spy = jest.spyOn(service as any, 'extendFields');

    // Act
    const result = (service as any).extendFields([groupField], injector);
    const extendedGroup = result[0];

    // Assert top-level call and recursive call
      expect(spy).toHaveBeenCalledWith([nested], injector);
    expect(extendedGroup.value).toEqual([nested]);
  });
});

  describe('showArchiveCredentialButton$', () => {
    beforeEach(() => {
      service.credentialProcedureDetails$.set(undefined);
    });

    it('returns false when lifeCycleStatus is undefined', () => {
      expect(service.showArchiveCredentialButton$()).toBe(false);
    });

    it('returns true for terminal status WITHDRAWN', () => {
      service.credentialProcedureDetails$.set({ life_cycle_status: 'WITHDRAWN', credential: { vc: { credentialStatus: {} } } } as any);
      expect(service.showArchiveCredentialButton$()).toBe(true);
    });

    it('returns true for terminal status REVOKED', () => {
      service.credentialProcedureDetails$.set({ life_cycle_status: 'REVOKED', credential: { vc: { credentialStatus: {} } } } as any);
      expect(service.showArchiveCredentialButton$()).toBe(true);
    });

    it('returns true for terminal status EXPIRED', () => {
      service.credentialProcedureDetails$.set({ life_cycle_status: 'EXPIRED', credential: { vc: { credentialStatus: {} } } } as any);
      expect(service.showArchiveCredentialButton$()).toBe(true);
    });

    it('returns false for non-terminal status VALID', () => {
      service.credentialProcedureDetails$.set({ life_cycle_status: 'VALID', credential: { vc: { credentialStatus: {} } } } as any);
      expect(service.showArchiveCredentialButton$()).toBe(false);
    });

    it('returns false for non-terminal status DRAFT', () => {
      service.credentialProcedureDetails$.set({ life_cycle_status: 'DRAFT', credential: { vc: { credentialStatus: {} } } } as any);
      expect(service.showArchiveCredentialButton$()).toBe(false);
    });

    it('returns false when user has SYSADMIN_READONLY role (canWrite = false)', () => {
      mockAuthService.getUserRole.mockReturnValue(RoleType.SYSADMIN_READONLY);
      mockAuthService.roleType.set(RoleType.SYSADMIN_READONLY);
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [TranslateModule.forRoot()],
        providers: [
          CredentialDetailsService,
          FormBuilder,
          { provide: IssuanceQueryService, useValue: mockIssuanceQueryService },
          { provide: CredentialActionsService, useValue: mockCredentialActionsService },
          { provide: CredentialIssuerMetadataService, useValue: mockMetadataService },
          { provide: DialogWrapperService, useValue: mockDialogWrapperService },
          { provide: Router, useValue: mockRouter },
          { provide: AuthService, useValue: mockAuthService },
        ],
      });
      const readOnlyService = TestBed.inject(CredentialDetailsService);
      readOnlyService.credentialProcedureDetails$.set({ life_cycle_status: 'WITHDRAWN', credential: { vc: { credentialStatus: {} } } } as any);
      expect(readOnlyService.showArchiveCredentialButton$()).toBe(false);
    });
  });

  describe('openArchiveCredentialDialog', () => {
    let consoleErrorSpy: jest.SpyInstance;

    beforeEach(() => {
      consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      service.procedureId$.set('proc-archive-001');
    });

    afterEach(() => {
      consoleErrorSpy.mockRestore();
    });

    it('should open error dialog and NOT call actionsService when status is not terminal (VALID)', () => {
      service.credentialProcedureDetails$.set({ life_cycle_status: 'VALID', credential: { vc: { credentialStatus: {} } } } as any);
      service.openArchiveCredentialDialog();
      expect(mockDialogWrapperService.openErrorInfoDialog).toHaveBeenCalled();
      expect(mockCredentialActionsService.openArchiveCredentialDialog).not.toHaveBeenCalled();
    });

    it('should open error dialog and NOT call actionsService when status is DRAFT', () => {
      service.credentialProcedureDetails$.set({ life_cycle_status: 'DRAFT', credential: { vc: { credentialStatus: {} } } } as any);
      service.openArchiveCredentialDialog();
      expect(mockDialogWrapperService.openErrorInfoDialog).toHaveBeenCalled();
      expect(mockCredentialActionsService.openArchiveCredentialDialog).not.toHaveBeenCalled();
    });

    it('should open error dialog when procedureId is empty even with terminal status', () => {
      service.procedureId$.set('');
      service.credentialProcedureDetails$.set({ life_cycle_status: 'WITHDRAWN', credential: { vc: { credentialStatus: {} } } } as any);
      service.openArchiveCredentialDialog();
      expect(mockDialogWrapperService.openErrorInfoDialog).toHaveBeenCalled();
      expect(mockCredentialActionsService.openArchiveCredentialDialog).not.toHaveBeenCalled();
    });

    it('should call actionsService.openArchiveCredentialDialog with procedureId for WITHDRAWN status', () => {
      service.credentialProcedureDetails$.set({ life_cycle_status: 'WITHDRAWN', credential: { vc: { credentialStatus: {} } } } as any);
      service.openArchiveCredentialDialog();
      expect(mockCredentialActionsService.openArchiveCredentialDialog).toHaveBeenCalledWith('proc-archive-001');
      expect(mockDialogWrapperService.openErrorInfoDialog).not.toHaveBeenCalled();
    });

    it('should call actionsService.openArchiveCredentialDialog with procedureId for REVOKED status', () => {
      service.credentialProcedureDetails$.set({ life_cycle_status: 'REVOKED', credential: { vc: { credentialStatus: {} } } } as any);
      service.openArchiveCredentialDialog();
      expect(mockCredentialActionsService.openArchiveCredentialDialog).toHaveBeenCalledWith('proc-archive-001');
    });

    it('should call actionsService.openArchiveCredentialDialog with procedureId for EXPIRED status', () => {
      service.credentialProcedureDetails$.set({ life_cycle_status: 'EXPIRED', credential: { vc: { credentialStatus: {} } } } as any);
      service.openArchiveCredentialDialog();
      expect(mockCredentialActionsService.openArchiveCredentialDialog).toHaveBeenCalledWith('proc-archive-001');
    });
  });

  describe('reading the detail from the query API', () => {
    const detail = {
      id: 'issuance-1',
      organization_identifier: 'VATES-B00000000',
      credential_configuration_id: 'doctor.sd.1',
      life_cycle_status: 'VALID',
      subject: 'María García López',
      email: 'maria@red-logistica.example',
      created: '2026-10-01T09:10:02Z',
      updated: '2026-10-01T09:12:44Z',
    };

    it('asks the detail of its process and keeps the process data of the contract', done => {
      mockIssuanceQueryService.detail.mockReturnValue(of({ ...detail, credential: { vct: 'doctor.sd.1', givenName: 'María' } }));
      service.setProcedureId('issuance-1');

      (service as any).loadCredentialDetails().subscribe((loaded: any) => {
        expect(mockIssuanceQueryService.detail).toHaveBeenCalledWith('issuance-1');
        expect(loaded.id).toBe('issuance-1');
        expect(loaded.life_cycle_status).toBe('VALID');
        expect(loaded.subject).toBe('María García López');
        expect(loaded.rawVc).toEqual({ vct: 'doctor.sd.1', givenName: 'María' });
        expect(loaded.credential.vc).toBeDefined();
        done();
      });
    });

    it('unwraps a legacy JWT payload that keeps the credential in vc', done => {
      const vc = { type: ['VerifiableCredential', 'LEARCredentialEmployee'], credentialSubject: {} };
      mockIssuanceQueryService.detail.mockReturnValue(of({ ...detail, credential: { vc } }));

      (service as any).loadCredentialDetails().subscribe((loaded: any) => {
        expect(loaded.rawVc).toEqual(vc);
        done();
      });
    });
  });

  describe('withdraw and archive keep the panel open (AD-5)', () => {
    const outcome = (accepted: boolean, key: string, refreshDetail: boolean, sessionExpired = false): IssuanceActionOutcome => ({
      action: 'withdraw',
      accepted,
      message: { key, refreshDetail, sessionExpired, noResults: false },
    });

    let reload: jest.SpyInstance;

    beforeEach(() => {
      service.procedureId$.set('issuance-1');
      service.credentialProcedureDetails$.set({ id: 'issuance-1', life_cycle_status: 'DRAFT', credential: { vc: {} } } as any);
      reload = jest.spyOn(service, 'loadCredentialModels').mockImplementation(() => undefined);
    });

    it('shows the success message and reads the detail again when the API accepts (AC-09)', () => {
      mockCredentialActionsService.openWithdrawCredentialDialog.mockReturnValue(of(outcome(true, 'credentialManagement.messages.actions.withdrawn', true)));

      service.openWithdrawCredentialDialog();

      expect(mockCredentialActionsService.openWithdrawCredentialDialog).toHaveBeenCalledWith('issuance-1');
      expect(service.actionNotice$()).toEqual({ key: 'credentialManagement.messages.actions.withdrawn', kind: 'success' });
      expect(reload).toHaveBeenCalledTimes(1);
    });

    it('shows "already done" and reads the detail again (AC-10)', () => {
      service.credentialProcedureDetails$.set({ id: 'issuance-1', life_cycle_status: 'EXPIRED', credential: { vc: {} } } as any);
      mockCredentialActionsService.openArchiveCredentialDialog.mockReturnValue(of(outcome(false, 'credentialManagement.messages.actions.alreadyDone', true)));

      service.openArchiveCredentialDialog();

      expect(service.actionNotice$()).toEqual({ key: 'credentialManagement.messages.actions.alreadyDone', kind: 'error' });
      expect(reload).toHaveBeenCalledTimes(1);
    });

    it('shows the rejection and keeps the state as it was (AC-11, ES-02)', () => {
      mockCredentialActionsService.openWithdrawCredentialDialog.mockReturnValue(of(outcome(false, 'credentialManagement.messages.actions.forbidden', false)));

      service.openWithdrawCredentialDialog();

      expect(service.actionNotice$()).toEqual({ key: 'credentialManagement.messages.actions.forbidden', kind: 'error' });
      expect(reload).not.toHaveBeenCalled();
      expect(service.lifeCycleStatus$()).toBe('DRAFT');
    });

    it('signs in again after a moment when the session expired', () => {
      jest.useFakeTimers();
      try {
        mockCredentialActionsService.openWithdrawCredentialDialog.mockReturnValue(of(outcome(false, 'credentialManagement.messages.sessionExpired', false, true)));

        service.openWithdrawCredentialDialog();
        jest.advanceTimersByTime(3000);

        expect(mockAuthService.login).toHaveBeenCalledTimes(1);
      } finally {
        jest.useRealTimers();
      }
    });

    it('says nothing when the person cancels', () => {
      service.openWithdrawCredentialDialog();

      expect(service.actionNotice$()).toBeNull();
      expect(reload).not.toHaveBeenCalled();
    });

    it('offers no action in the archived view, whatever the state (AC-12)', () => {
      service.readOnlyView$.set(true);
      service.credentialProcedureDetails$.set({ id: 'issuance-1', life_cycle_status: 'VALID', credential: { vc: {} } } as any);
      expect(service.showRevokeCredentialButton$()).toBe(false);
      service.credentialProcedureDetails$.set({ id: 'issuance-1', life_cycle_status: 'DRAFT', credential: { vc: {} } } as any);
      expect(service.showWithdrawCredentialButton$()).toBe(false);
      service.credentialProcedureDetails$.set({ id: 'issuance-1', life_cycle_status: 'EXPIRED', credential: { vc: {} } } as any);
      expect(service.showArchiveCredentialButton$()).toBe(false);
    });
  });

  // ES-06: the detail is really read again (nothing stubbed between the action and the query client), and fails.
  it('keeps the message of an accepted action when reading the detail again fails, and shows why (ES-06)', () => {
    service.procedureId$.set('issuance-1');
    service.credentialProcedureDetails$.set({ id: 'issuance-1', life_cycle_status: 'DRAFT', credential: { vc: {} } } as any);
    mockIssuanceQueryService.detail.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500, error: { type: 'internal_error' } }))
    );
    mockCredentialActionsService.openWithdrawCredentialDialog.mockReturnValue(of({
      action: 'withdraw',
      accepted: true,
      message: { key: 'credentialManagement.messages.actions.withdrawn', refreshDetail: true, sessionExpired: false, noResults: false },
    } satisfies IssuanceActionOutcome));

    service.openWithdrawCredentialDialog();

    expect(mockIssuanceQueryService.detail).toHaveBeenCalledWith('issuance-1');
    expect(service.actionNotice$()).toEqual({ key: 'credentialManagement.messages.actions.withdrawn', kind: 'success' });
    expect(service.loadError$()).toEqual(expect.objectContaining({ key: 'credentialManagement.messages.detail.internalError' }));
  });

  // AC-13: from the platform tenant only to consult, a Draft offers no "Retirar".
  it('offers no action to the platform administrator, a Draft included', () => {
    mockAuthService.roleType.set(RoleType.SYSADMIN_READONLY);
    service.credentialProcedureDetails$.set({ id: 'issuance-1', life_cycle_status: 'DRAFT', credential: { vc: {} } } as any);

    expect(service.showWithdrawCredentialButton$()).toBe(false);
    expect(service.showActionsButtonsContainer$()).toBe(false);
  });
});

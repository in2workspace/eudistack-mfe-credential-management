import { inject, Injectable } from '@angular/core';
import { IssuancePayloadPower, IssuanceLEARCredentialEmployeePayload, IssuanceLEARCredentialPayload, IssuanceLEARCredentialMachinePayload, IssuanceLEARCredentialRequestDto, IssuanceGrantType } from 'src/app/core/models/dto/lear-credential-issuance-request.dto';
import { EmployeeMandatee, TmfAction, TmfFunction } from 'src/app/core/models/entity/lear-credential';
import { DeliveryModeToken, IssuanceCredentialType, IssuanceRawCredentialPayload, IssuanceRawPowerForm, IssuanceRawPowerScopeForm, POWER_SCOPES } from 'src/app/core/models/entity/lear-credential-issuance';
import { HolderBinding } from 'src/app/core/models/entity/holder-binding';
import { AuthService } from 'src/app/core/services/auth.service';
import { ThemeService } from 'src/app/core/services/theme.service';

@Injectable({
  providedIn: 'root'
})
export class IssuanceRequestFactoryService {

  private readonly authService = inject(AuthService);
  private readonly themeService = inject(ThemeService);

  private readonly credentialRequestFactoryMap: Record<
    IssuanceCredentialType,
    (credData: IssuanceRawCredentialPayload, holderBinding: HolderBinding | undefined) => IssuanceLEARCredentialPayload
  > = {
    'learcredential.employee': (data) => this.createLearCredentialEmployeeRequest(data),
    'learcredential.machine': (data, holderBinding) => this.createLearCredentialMachineRequest(data, holderBinding)
  }

  public createCredentialRequest(
      credentialData: IssuanceRawCredentialPayload,
      credentialType: IssuanceCredentialType,
      configId: string,
      holderBinding?: HolderBinding,
      deliveryMode: DeliveryModeToken = 'email',
      grantType: IssuanceGrantType = 'authorization_code'
  ): IssuanceLEARCredentialRequestDto {
        const payload = this.createCredentialRequestPayload(credentialData, credentialType, holderBinding);
        const email = this.getCredentialEmail(credentialData, credentialType);
        // EUD-253 FR-07: the Issuer files the attestation under the caller's organization unless the
        // request names another one -- it never reads it from the mandator. On-behalf must say so.
        const organization = credentialData.onBehalf ? payload.mandator?.organizationIdentifier : undefined;
        return this.buildRequestDto(configId, deliveryMode, payload, email, grantType, organization);
      }

  public createCredentialRequestPayload(
      credentialData: IssuanceRawCredentialPayload,
      credentialType: IssuanceCredentialType,
      holderBinding?: HolderBinding
    ): IssuanceLEARCredentialPayload{

     return this.credentialRequestFactoryMap[credentialType](credentialData, holderBinding);
    }

  private createLearCredentialEmployeeRequest(credentialData: IssuanceRawCredentialPayload): IssuanceLEARCredentialEmployeePayload{
    // Mandatee
    const mandatee = this.getMandateeFromCredentialData(credentialData) as unknown as EmployeeMandatee;
    
    // Mandator
    const mandator = this.getMandatorFromCredentialData(credentialData);
    if(!mandator){
      console.error('Error getting mandator.'); 
      return {} as IssuanceLEARCredentialEmployeePayload;
    }
    const country = mandator['country'];
    const orgIdSuffix = mandator['organizationIdentifier'];
    const orgId = this.createOrganizationId(country, orgIdSuffix);
    const mandatorId = this.createDidElsi(orgId);
    const mandatorCommonName = mandator['commonName'] ?? this.formatCommonName(mandator['firstName'], mandator['lastName']);

    // Power
    const parsedPower = this.parsePower(credentialData.formData['power'], 'learcredential.employee');

    // Payload
    const payload: IssuanceLEARCredentialEmployeePayload =    
      {
      mandator: {
            id: mandatorId,
            email: mandator['email'],
            organization: mandator['organization'],
            country:  country,
            commonName:  mandatorCommonName,
            serialNumber:  mandator['serialNumber'],
            organizationIdentifier: orgId
        },
        mandatee: {
            ...mandatee
        },
        power: parsedPower
      }
      return payload;
  }

  private createLearCredentialMachineRequest(
    credentialData: IssuanceRawCredentialPayload,
    holderBinding?: HolderBinding
  ): IssuanceLEARCredentialMachinePayload{
    // Mandatee
    const mandatee = this.getMandateeFromCredentialData(credentialData);

    // Mandator
    const mandator = this.getMandatorFromCredentialData(credentialData);
    if(!mandator){
      console.error('Error getting mandator.');
      return {} as IssuanceLEARCredentialMachinePayload;
    }
    const country = mandator['country'];
    const orgIdSuffix = mandator['organizationIdentifier'];
    const orgId = this.createOrganizationId(country, orgIdSuffix);
    const mandatorId = this.createDidElsi(orgId);
    const mandatorCommonName = mandator['commonName'] ?? this.formatCommonName(mandator['firstName'], mandator['lastName']);
    const mandatorEmail = mandator['email'];

    // Power
    const parsedPower = this.parsePower(credentialData.formData['power'], 'learcredential.machine');

    // EUD-406 (EUD-254 AD-8): a holder binding exists only for a direct delivery, where the form
    // generated the key (IssuanceHolderKeyService.generateForSubmission(), EUD-233 AD-6) and its
    // did:key is the mandatee.id. With ui or email there is none: the Issuer writes mandatee.id from
    // the key the wallet proves, so the request leaves it out.
    // Payload
    const payload: IssuanceLEARCredentialMachinePayload =
      {
      mandator: {
        commonName:  mandatorCommonName,
        serialNumber:  mandator['serialNumber'],
        email: mandatorEmail,
        organization: mandator['organization'],
        id: mandatorId,
        organizationIdentifier: orgId,
        country:  mandator['country'],
      },
      mandatee: {
          ...(holderBinding ? { id: holderBinding.didKey } : {}),
          domain:  mandatee['domain'],
          ipAddress:  mandatee["ipAddress"]
      },
      power: parsedPower
    }
    return payload;
  }

  private getCredentialEmail(credentialData: IssuanceRawCredentialPayload,
    credentialType: IssuanceCredentialType): string {
      if (credentialType === 'learcredential.employee') {
        return credentialData.formData['mandatee']?.['email'] ?? '';
      }
      if (!credentialData.onBehalf) {
        return this.authService.getMandateeEmail();
      }
      if (credentialType === 'learcredential.machine') {
        return credentialData.formData['mandator']?.['email'] ?? '';
      }
      return credentialData.formData['mandatee']?.['email'] ?? '';
  }

  private createDidElsi(orgId: string): string{
    return "did:elsi:" + orgId;
  }

  // Keep in sync with `toMandatorOrganizationId` (helpers/issuance-error.helpers.ts), which applies
  // the same `VAT<country>-` rule so the power selector can predict the mandator org id.
  private createOrganizationId(country: string, orgIdSuffix: string): string{
    const hasVAT = this.checkIfHasVAT(orgIdSuffix);
    return  hasVAT ? orgIdSuffix : ("VAT" + country + '-' + orgIdSuffix);
  }

  private checkIfHasVAT(orgId: string){
    const regex = /^VAT..-/;
    return regex.test(orgId);
  }

  private formatCommonName(name: string, lastName: string): string{
    return name + ' ' + lastName;
  }

  private parsePower(
    power: IssuanceRawPowerForm,
    credType: IssuanceCredentialType
  ): IssuancePayloadPower[] {
    const tenantDomain = this.themeService.tenantDomain;
    const catalogue = buildPowerMap(tenantDomain)[credType];

    return POWER_SCOPES.flatMap(scope =>
      this.parsePowerScope(power?.[scope] ?? {}, catalogue, { type: scope, domain: tenantDomain })
    );
  }

  private parsePowerScope(
    scopeForm: IssuanceRawPowerScopeForm,
    catalogue: Partial<Record<TmfFunction, IssuancePayloadPower>> | undefined,
    binding: { type: string; domain: string }
  ): IssuancePayloadPower[] {
    return Object.entries(scopeForm).reduce<IssuancePayloadPower[]>((acc, [funct, pow]) => {
      const tmfFunc = funct as TmfFunction;
      const base = catalogue?.[tmfFunc];

      if (!base) {
        console.error('Function key found in schema but not in received data:', funct);
        return acc;
      }

      const selectedActions = (Object.entries(pow ?? {}) as [TmfAction, boolean][])
        .filter(([_, enabled]) => enabled)
        .map(([action]) => action);

      if (selectedActions.length === 0) {
        console.error('Not actions found for this key:', funct);
        return acc;
      }

      const parsed: IssuancePayloadPower = {
        ...base,
        type: binding.type,
        domain: binding.domain,
        action: selectedActions
      };

      return [...acc, parsed];
    }, []);
  }

private getMandatorFromCredentialData(credentialData: IssuanceRawCredentialPayload): Record<string, string>{
  if(!credentialData.onBehalf){
    const unparsedMandator = credentialData.staticData?.mandator;
    if(!unparsedMandator) throw new Error('Could not get valid mandator on behalf');
    return Object.fromEntries(unparsedMandator.map(item => [item.key, item.value]));
  }
  return credentialData.formData['mandator'];
}
    
private getMandateeFromCredentialData(credentialData: IssuanceRawCredentialPayload): Record<string, string>{
  return this.stripNullValues(credentialData.formData['mandatee']);
}

private stripNullValues(obj: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(obj).filter(([_, v]) => v != null)
  ) as Record<string, string>;
}

  private buildRequestDto(configId: string, delivery: DeliveryModeToken, payload: IssuanceLEARCredentialPayload, email: string, grantType: IssuanceGrantType, organization?: string): IssuanceLEARCredentialRequestDto {
    return {
      credential_configuration_id: configId,
      payload,
      delivery,
      email,
      grant_type: grantType,
      ...(organization ? { organization } : {})
    };
  }
}

function buildPowerMap(tenantDomain: string): Record<IssuanceCredentialType, Partial<Record<TmfFunction, IssuancePayloadPower>>> {
  const powerBase = {
    type: "domain" as const,
    domain: tenantDomain
  };

  return {
    'learcredential.employee': {
      'Onboarding': {
        ...powerBase,
        function: 'Onboarding',
        action: ['Execute']
      },
      'ProductOffering': {
        ...powerBase,
        function: 'ProductOffering',
        action: ['Create', 'Update', 'Upload']
      },
      'Certification': {
        ...powerBase,
        function: 'Certification',
        action: ['Attest', 'Upload']
      }
    },
    'learcredential.machine': {
      'Onboarding': {
        ...powerBase,
        function: 'Onboarding',
        action: ['Execute']
      },
      'ProductOffering': {
        ...powerBase,
        function: 'ProductOffering',
        action: ['Create', 'Update', 'Delete']
      },
      'Certification': {
        ...powerBase,
        function: 'Certification',
        action: ['Attest', 'Upload']
      }
    },
  };
}
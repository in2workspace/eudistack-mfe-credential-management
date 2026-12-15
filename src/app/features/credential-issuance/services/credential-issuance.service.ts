import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { computed, DestroyRef, effect, inject, Injectable, Signal, signal, WritableSignal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup } from '@angular/forms';
import { CredentialProcedureService } from 'src/app/core/services/credential-procedure.service';
import { IssuanceGrantType, IssuanceLEARCredentialRequestDto, IssuanceResponseDto } from 'src/app/core/models/dto/lear-credential-issuance-request.dto';
import { IssuanceRequestFactoryService } from './issuance-request-factory.service';
import { catchError, defer, EMPTY, finalize, forkJoin, from, map, Observable, of, startWith, switchMap, tap, timeout } from 'rxjs';
import { IssuanceSchemaBuilder } from './issuance-schema-builders/issuance-schema-builder';
import { parseCredentialConfigurationId } from 'src/app/core/helpers/credential-configuration-id';
import { requiresRequestHolderKey } from 'src/app/core/helpers/machine-holder-key';
import { HolderKeyStoreService } from 'src/app/core/services/holder-key-store.service';
import { HolderPrivateKeyStore } from 'src/app/core/services/holder-private-key-store.service';
import { IssuanceHolderKeyService } from './issuance-holder-key.service';
import { HolderBinding } from 'src/app/core/models/entity/holder-binding';
import { HolderKeyGenerationError } from 'src/app/core/models/entity/holder-key-generation-error';
import { CredentialCatalogService } from 'src/app/core/services/credential-catalog.service';
import { DeliveryEligibilitySnapshot } from 'src/app/core/models/entity/delivery-eligibility-snapshot';
import { ChannelOutcome, resolveChannelOutcomes } from 'src/app/core/models/entity/issuance-channel-outcome';
import { CredentialFormatOption, CredentialIssuanceViewModelControlField, CredentialIssuanceViewModelField, CredentialIssuanceViewModelGroupField, CredentialIssuanceViewModelSchemaWithId, DELIVERY_MODE_OPTIONS, DeliveryModeOption, DeliveryModeToken, FORMAT_LABEL_MAP, GRANT_TYPE_OPTIONS, GrantTypeOption, IssuanceCredentialType, IssuanceRawCredentialPayload, IssuanceStaticViewModel, IssuedCredentialSummary, IssuanceViewModelsTuple, WALLET_DELIVERY_MODE_OPTIONS } from 'src/app/core/models/entity/lear-credential-issuance';
import { ExtendedValidatorFn, ValidatorEntry } from 'src/app/core/models/entity/validator-types';
import { ALL_VALIDATORS_FACTORY_MAP, ValidatorName } from 'src/app/shared/validators/credential-issuance/all-validators';
import { MatSelect } from '@angular/material/select';
import { TranslateService } from '@ngx-translate/core';
import { CanDeactivateType } from 'src/app/core/guards/can-component-deactivate.guard';
import { DialogComponent } from 'src/app/shared/components/dialog/dialog-component/dialog.component';
import { DialogData } from 'src/app/shared/components/dialog/dialog-data';
import { DialogWrapperService } from 'src/app/shared/components/dialog/dialog-wrapper/dialog-wrapper.service';
import { CredentialOfferDialogComponent, CredentialOfferDialogData } from 'src/app/shared/components/dialog/credential-offer-dialog/credential-offer-dialog.component';
import { DirectCredentialResultDialogComponent, DirectCredentialResultDialogData } from 'src/app/shared/components/dialog/direct-credential-result-dialog/direct-credential-result-dialog.component';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { CredentialIssuerMetadataService } from 'src/app/core/services/credential-issuer-metadata.service';
import { IssuanceUiPolicyService } from 'src/app/core/services/issuance-ui-policy.service';
import { ClaimDefinitionDto } from 'src/app/core/models/dto/credential-issuer-metadata.dto';
import { UnsavedChangesService } from 'src/app/shared/services/unsaved-changes.service';
import { AuthService } from 'src/app/core/services/auth.service';
import { convertToOrderedArray, holderPanelFieldsOrder } from '../helpers/fields-order-helpers';
import { IssuanceBusinessError, resolveIssuanceBusinessError } from '../helpers/issuance-error.helpers';

/** Issuance-specific wording for the shared "pending edits will be lost" prompt. */
const UNSAVED_ISSUANCE_ALERT_KEY = 'credentialIssuance.unloadAlert';

/**
 * Last line of defence for "one radio button per type+format".
 *
 * `findConfigurationsForType()` already keeps a single configuration per type+format lineage,
 * and the format segment of an id maps one-to-one to the declared `format` (`w3c` ->
 * `jwt_vc_json`, `sd` -> `dc+sd-jwt`, `mdoc` -> `mso_mdoc`), so under well-formed metadata
 * this is a no-op. It only bites if two different lineages ever declare the SAME format:
 * both would be labelled through FORMAT_LABEL_MAP with the same string, leaving the Operator
 * two indistinguishable controls and no way to know which one they are submitting.
 *
 * The survivor is the highest version, so the guard agrees with the rule it backs up rather
 * than depending on the order the metadata happens to declare things in; on a tie — or on ids
 * with no version, which the metadata service does not return anyway — the first wins.
 */
function oneOptionPerFormat(
  configs: readonly { configId: string; format: string }[]
): { configId: string; format: string }[] {
  const versionOf = (configId: string) => parseCredentialConfigurationId(configId)?.version ?? 0;
  const winnerByFormat = new Map<string, { configId: string; format: string }>();

  for (const config of configs) {
    const incumbent = winnerByFormat.get(config.format);
    if (!incumbent || versionOf(config.configId) > versionOf(incumbent.configId)) {
      winnerByFormat.set(config.format, config);
    }
  }
  // Map iteration follows insertion order => the metadata's declaration order is preserved.
  return [...winnerByFormat.values()];
}

@Injectable() //provided in Issuance Component
export class CredentialIssuanceService {

  // ES-05: without this limit, an Issuer that doesn't respond leaves the async dialog in a
  // loading state indefinitely. Generous value against the NFR-S-EUD71-01 threshold, which
  // is still pending definition by the team (proposed starting point: p95 < 2 s).
  private static readonly ISSUANCE_REQUEST_TIMEOUT_MS = 30_000;

  // CREDENTIAL TYPE SELECTOR
  private readonly _isLoadingCatalog$ = signal<boolean>(true);
  public readonly isLoadingCatalog$ = this._isLoadingCatalog$.asReadonly();

  // AD-1: derived from the tenant-filtered metadata (CredentialIssuerMetadataService). With no
  // metadata => empty list (fail-closed, EC-01/EC-04). Only recomputed when loadMetadata()
  // resolves, because getIssuableCredentialTypes() reads an internal signal of the metadata service.
  public readonly credentialTypesArr$ = computed<IssuanceCredentialType[]>(
    () => this.metadataService.getIssuableCredentialTypes()
  );

  // AD-11: a second, narrower narrowing of credentialTypesArr$ -- a type is retired only when
  // EVERY configuration the form would offer for it (the latest version per format) has an empty
  // tenant-resolved delivery set (catalogue state 3). Surviving one config is enough to keep the
  // type listed; only the dead format option disappears from availableFormats$.
  public readonly offerableCredentialTypes$ = computed<IssuanceCredentialType[]>(() =>
    this.credentialTypesArr$().filter(type => this.hasOfferableConfiguration(type))
  );

  // EC-04 vs EC-01: same empty list, different message. Resolved by the template (T3).
  //
  // Two sources can leave the selector empty for a reason the Operator cannot act on: the
  // issuer metadata, and the tenant's published issuance UI policy — which is fail-closed, so
  // an unusable document means "no forms", not "no restrictions". Neither is the same as a
  // policy that legitimately allows nothing, which stays on the EC-01 message.
  public readonly isCatalogUnavailable$ = computed<boolean>(
    () => this.metadataService.hasMetadataLoadFailed() || this.issuanceUiPolicy.loadFailed()
  );
  public selectedCredentialType$ = signal<IssuanceCredentialType|undefined>(undefined);

  // FORMAT SELECTOR
  // Options derived from the metadata endpoint; falls back to jwt_vc_json if metadata not loaded yet.
  //
  // findConfigurationsForType() already returns a single configuration per type+format — the
  // newest version of each — so the selector shows one radio button per format instead of one
  // per version. Picking one here means the claims read off it (selectedConfigClaims$) and the
  // configId sent on submit both belong to that newest version.
  public availableFormats$ = computed<CredentialFormatOption[]>(() => {
    const type = this.selectedCredentialType$();
    if (!type) return [];
    const configs = this.metadataService.findConfigurationsForType(type);
    if (configs.length === 0) {
      return [{ configId: type, format: 'jwt_vc_json', labelKey: FORMAT_LABEL_MAP['jwt_vc_json']! }];
    }
    // AD-11: a format option survives only if its own configId is offerable. This is the same
    // predicate offerableCredentialTypes$ aggregates over the whole lineage -- one place decides
    // "is this configId offerable", so the two lists cannot disagree about the same configId.
    return oneOptionPerFormat(configs)
      .filter(({ configId }) => this.isOfferableConfiguration(configId))
      .map(({ configId, format }) => ({
        configId,
        format: format as CredentialFormatOption['format'],
        labelKey: FORMAT_LABEL_MAP[format as CredentialFormatOption['format']] ?? format,
        disabled: format === 'mso_mdoc'
      }));
  });

  // Explicitly selected format option; auto-selects first non-disabled when null
  public selectedFormatOption$ = signal<CredentialFormatOption | null>(null);

  public effectiveFormatOption$ = computed<CredentialFormatOption | null>(() => {
    const sel = this.selectedFormatOption$();
    if (sel) return sel;
    const avail = this.availableFormats$();
    return avail.find(f => !f.disabled) ?? avail[0] ?? null;
  });

  // GRANT TYPE SELECTOR
  public readonly grantTypeOptions: Readonly<GrantTypeOption[]> = GRANT_TYPE_OPTIONS;
  public selectedGrantType$ = signal<GrantTypeOption>(GRANT_TYPE_OPTIONS[0]);

  // DELIVERY SELECTOR (EUD-233)
  //
  // The tenant's published delivery-eligibility snapshot governs all three modes in the nominal path
  // (AD-1): a modes array for the current configId, read literally, no re-derivation (AC-02.3). The
  // degraded states (2: pre-EUD-169 Issuer; 4: catalogue unreadable) fall back to the same schema-only
  // rule EUD-168 already had -- a type bound to a holder key cannot be delivered without a wallet --
  // scoped to WALLET_DELIVERY_MODE_OPTIONS, which never contains 'direct'.
  private readonly _deliveryEligibility$ = signal<DeliveryEligibilitySnapshot>({ status: 'unreadable' });

  public readonly offerableModes$ = computed<readonly DeliveryModeOption[]>(() => {
    const configId = this.effectiveFormatOption$()?.configId;
    return configId ? this.resolveOfferableModes(configId) : [];
  });

  // EUD-268: one mode per issuance -- the Issuer answers a list with 400 invalid_delivery_mode.
  public selectedDeliveryMode$: WritableSignal<DeliveryModeToken | undefined> = signal(undefined);

  // ES-08: the single trigger for the "catalogue unreadable" banner. States 1/2/3 show nothing --
  // only a fully failed read (state 4) does. Gated on `!isLoadingCatalog$`: `_deliveryEligibility$`
  // starts as `{ status: 'unreadable' }` as its fail-closed placeholder before the initial load
  // resolves (so `resolveOfferableModes` degrades safely if read mid-load), which otherwise made
  // this signal lie -- true for the whole loading window, not just on a genuine failed read --
  // flashing the banner on every normal page load.
  public readonly hasDeliveryCatalogReadFailed$ = computed<boolean>(
    () => !this._isLoadingCatalog$() && this._deliveryEligibility$().status === 'unreadable'
  );

  // AD-2: claims come from the config that will actually be sent to the backend
  // (effectiveFormatOption.configId), not from the type: two formats of the same
  // type can declare different definitions.
  public selectedConfigClaims$ = computed<readonly ClaimDefinitionDto[] | undefined>(() => {
    const configId = this.effectiveFormatOption$()?.configId;
    if (!configId) return undefined;
    return this.metadataService.getConfigurationById(configId)?.credential_metadata?.claims;
  });

  // BUILD SCHEMAS FROM CREDENTIAL TYPE
  public credentialViewModels$ = computed<IssuanceViewModelsTuple | null>(() =>
    this.selectedCredentialType$()
    ? this.issuanceViewModelsBuilder(this.selectedCredentialType$()!, this.onBehalf$(), this.selectedConfigClaims$())
    : null
  );

  // HOLDER PANEL
  private readonly authService = inject(AuthService);
  private readonly mandator$ = toSignal(this.authService.getMandator(), { initialValue: null });

  public holderInfo$ = computed<{ key: string; value: string }[]>(() => {
    if (this.onBehalf$()) return [];
    const mandator = this.mandator$();
    if (!mandator) return [];
    return convertToOrderedArray(mandator, holderPanelFieldsOrder)
      .map(({ key, value }) => ({ key: String(key), value: String(value ?? '') }));
  });

  // SIDE (STATIC CREDENTIAL DATA)
  public staticData$ = computed<IssuanceStaticViewModel | null>(() => {
    const schema = this.credentialViewModels$();
    const staticData = schema?.[1] ?? null;
    return staticData && Object.keys(staticData).length > 0
    ? staticData
    : null;
  });


  // MAIN (FORM SCHEMA AND FORM GROUP)
  public credentialFormSchema$ = computed<CredentialIssuanceViewModelSchemaWithId | null>(() => {
    const schema = this.credentialViewModels$();
    return schema ?
    schema[0] :
    null
  });

  // Bug fix: switching Credential format (W3C <-> SD-JWT) rebuilds this FormGroup from a new
  // schema (credentialFormSchema$ changes identity whenever the selected config's claims do),
  // which used to wipe every value the Operator had already typed. formBuilder() now reads the
  // FormGroup this rebuild is about to replace -- cached here, outside the signal graph, purely
  // so form$ can stay a plain computed() (every caller, in this file and outside it, relies on
  // form$() reflecting the current schema synchronously on read, with no separate flush) -- and
  // carries over the value (and dirty state) of any field that still exists at the same key path
  // in the new schema. Fields the destination format does not declare are simply dropped (AC-02).
  private lastBuiltForm: FormGroup | null = null;

  public form$ = computed<FormGroup>(() => {
    const schema = this.credentialFormSchema$();
    const nextForm = schema
      ? this.formBuilder(schema, this.onBehalf$(), this.lastBuiltForm)
      : new FormGroup({});
    this.lastBuiltForm = nextForm;
    return nextForm;
  });

  public formValue$ = toSignal(
    toObservable(this.form$).pipe(
      switchMap(f => f.valueChanges.pipe(startWith(f.getRawValue())))
    ),
    { initialValue: this.form$().getRawValue() }
  ) as Signal<Record<string, any>>;

  public isFormValid$ = toSignal(
    toObservable(this.form$).pipe(
      switchMap(f => f.statusChanges.pipe(startWith(f.status))),
      map(() => this.isSubmissionAllowed())
    ),
    { initialValue: this.isSubmissionAllowed() }
  );

  // OTHER STATES
  public onBehalf$ = signal<boolean>(false);
  // avoids "canLeave alert" after submitting and being redirected to home
  public hasSubmitted$ = signal<boolean>(false);

  // alert messages that are displayed above the submit button
  public bottomAlertMessages$: WritableSignal<string[]> = signal([]);

  private readonly credentialRequestFactory = inject(IssuanceRequestFactoryService);
  private readonly holderKeyStore = inject(HolderKeyStoreService);
  private readonly holderPrivateKeyStore = inject(HolderPrivateKeyStore);
  private readonly issuanceHolderKeyService = inject(IssuanceHolderKeyService);
  private readonly credentialProcedureService = inject(CredentialProcedureService);
  private readonly dialog = inject(DialogWrapperService);
  private readonly matDialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly schemaBuilder = inject(IssuanceSchemaBuilder);
  private readonly translate = inject(TranslateService);
  private readonly metadataService = inject(CredentialIssuerMetadataService);
  private readonly issuanceUiPolicy = inject(IssuanceUiPolicyService);
  private readonly unsavedChanges = inject(UnsavedChangesService);
  private readonly credentialCatalogService = inject(CredentialCatalogService);

  constructor() {
    // AD-6 cleanup point 6: substitutes for the deleted KeyGeneratorComponent's ngOnDestroy --
    // belt-and-suspenders alongside the per-attempt clears already threaded through the submit
    // flow below, for whatever a submission left behind if this service is torn down mid-flight.
    inject(DestroyRef).onDestroy(() => this.issuanceHolderKeyService.clear());

    // Load credential configurations once so format options are available,
    // and, since EUD-71, also the list of issuable types (AD-1).
    //
    // Alongside them, the tenant's issuance UI policy — this is the screen that needs it, and
    // the only one. `load()` is memoized, so this is normally already resolved by the
    // warm-up main.ts starts at bootstrap; when it is not (a slow document, or a future host
    // that does not run this app's bootstrap), the wait lands here instead of in front of
    // every other screen. Both are started at once rather than chained: neither needs the
    // other's result, and the selector reads them through signals that recompute on their own.
    //
    // Since EUD-233, a third source joins the same wait: the tenant's delivery-eligibility
    // snapshot (AD-11). `loadDeliveryEligibility()` never fails the stream (Task 7) -- it degrades
    // internally to catalogue state 4 -- so joining it here cannot leave `isLoadingCatalog$` stuck.
    //
    // Until all three settle the screen has nothing truthful to say about the catalogue, so it says
    // exactly that (isLoadingCatalog$) instead of letting the still-empty type list speak for it.
    forkJoin([
      defer(() => this.issuanceUiPolicy.load()),
      this.metadataService.loadMetadata(),
      this.credentialCatalogService.loadDeliveryEligibility(),
    ])
      .pipe(
        takeUntilDestroyed(),
        tap(([, , deliveryEligibility]) => this._deliveryEligibility$.set(deliveryEligibility)),
        // `finalize` rather than the subscriber's `complete`: none of the three sources can fail
        // the stream (loadMetadata() swallows its own error, load() never rejects,
        // loadDeliveryEligibility() degrades instead of erroring), so the flag would fall either
        // way — but if that ever changes, a spinner that never stops is a worse outcome than the
        // empty state it replaces.
        finalize(() => this._isLoadingCatalog$.set(false))
      )
      .subscribe();

    // Keeps the selected mode among the offerable ones: a mode the new type or format no longer
    // offers is replaced by the default -- direct, else email, else none (the Operator picks one).
    effect(() => {
      const offerable = new Set(this.offerableModes$().map(option => option.value));
      const current = this.selectedDeliveryMode$();
      if (current && offerable.has(current)) {
        return;
      }

      let next: DeliveryModeToken | undefined;
      if (offerable.has('direct')) {
        next = 'direct';
      } else if (offerable.has('email')) {
        next = 'email';
      }

      if (next !== current) {
        this.selectedDeliveryMode$.set(next);
      }
    });
  }

  public updateSelectedType(selectedCredentialType: IssuanceCredentialType, select: MatSelect) {
    const currentType = this.selectedCredentialType$();
    const hasChangedType = currentType !== undefined && currentType !== selectedCredentialType
    if (hasChangedType && !this.canLeave()) {
      const alertMsg = this.translate.instant("credentialIssuance.changeCredentialAlert");
      const shouldChange = globalThis.confirm(alertMsg);

      if (!shouldChange) {
        select.value = currentType;
        return;
      }
    }
    this.selectedCredentialType$.set(selectedCredentialType);
    this.selectedFormatOption$.set(null); // reset format when type changes
  }

  public updateSelectedFormat(option: CredentialFormatOption): void {
    this.selectedFormatOption$.set(option);
  }

  public updateSelectedGrantType(option: GrantTypeOption): void {
    this.selectedGrantType$.set(option);
  }

  /** EUD-268: a radio choice -- picking a mode replaces the previous one. */
  public selectDeliveryMode(token: DeliveryModeToken): void {
    this.selectedDeliveryMode$.set(token);
  }

  // if the message is new, add it; otherwise, delete it
  // this is called by some custom form child components
  public updateAlertMessages(messages: string[]): void{
    const currentMessages = this.bottomAlertMessages$();

    const updatedMessages = [...currentMessages];

    for (const message of messages) {
      const index = updatedMessages.indexOf(message);
      if (index !== -1) {
        updatedMessages.splice(index, 1);
      } else {
        updatedMessages.push(message);
      }
    }
    this.bottomAlertMessages$.set(updatedMessages);
}

  public canLeave(): boolean{
    const dataHasBeenUpdated = this.form$().dirty;
    return this.hasSubmitted$() || !dataHasBeenUpdated;
  }

  public canDeactivate(): CanDeactivateType {
      return this.unsavedChanges.canDeactivate(!this.canLeave(), UNSAVED_ISSUANCE_ALERT_KEY);
  }

  public openLeaveConfirm(): boolean{
    return this.unsavedChanges.confirmLeave(UNSAVED_ISSUANCE_ALERT_KEY);
  }

  // this is the default dialog to confirm the form submission
  public openSubmitDialog() {
    const dialogData: DialogData = {
      title: this.translate.instant("credentialIssuance.create-confirm-dialog.title"),
      message: this.translate.instant("credentialIssuance.create-confirm-dialog.message"),
      confirmationType: 'async',
      status: 'default',
      loadingData: {
        title: this.translate.instant("credentialIssuance.creating-credential"),
        message: ''
      }
    };

    this.dialog.openDialogWithCallback(DialogComponent, dialogData, this.submitAsCallback);
  }

  private issuanceViewModelsBuilder(
    credType: "learcredential.employee" | "learcredential.machine",
    onBehalf: boolean,
    claims?: readonly ClaimDefinitionDto[]
  ): IssuanceViewModelsTuple{
    return this.schemaBuilder.formSchemasBuilder(credType, onBehalf, claims);
  }

  private formBuilder(
    schema: CredentialIssuanceViewModelField[],
    onBehalf: boolean,
    previousGroup?: FormGroup | null
  ): FormGroup {
    const controls: Record<string, AbstractControl> = {};
    // Angular's dirty flag does not aggregate bottom-up on construction -- markAsDirty() only
    // propagates to a control's CURRENT parent, so calling it before the control is attached to
    // `group` below would stay local and never surface on `group.dirty` (or, once this group
    // itself becomes a child of an outer one, on that outer group either). Collected here and
    // applied once `group` exists, so the propagation chain is always correctly attached.
    const dirtyKeys: string[] = [];

    for (const field of schema) {
      if (this.isHiddenSideGroup(field, onBehalf)) {
        continue;
      }

      // AC-01/AC-02: a field survives a schema rebuild (credential type/format/onBehalf change)
      // by key path alone -- same key at the same nesting level is "the same field", regardless
      // of which schema declared it. A field absent from the previous form (new to this schema,
      // or the previous form had none yet) is simply built fresh, same as before this fix.
      const previousControl = previousGroup?.get(field.key) ?? null;

      const built = field.type === 'group'
        ? this.buildGroupField(field, onBehalf, previousControl)
        : this.buildControlField(field, previousControl);

      controls[field.key] = built.control;
      if (built.dirty) {
        dirtyKeys.push(field.key);
      }
    }

    const group = new FormGroup(controls);
    for (const key of dirtyKeys) {
      group.get(key)!.markAsDirty();
    }
    return group;
  }

  private isHiddenSideGroup(field: CredentialIssuanceViewModelField, onBehalf: boolean): boolean {
    return field.type === 'group' &&
      !onBehalf &&
      (field.display === 'pref_side' || field.display === 'side');
  }

  private buildControlField(
    field: CredentialIssuanceViewModelControlField,
    previousControl: AbstractControl | null
  ): { control: FormControl; dirty: boolean } {
    const validators = (field.validators ?? [])
      .map(this.getValidatorFn)
      .filter((v): v is ExtendedValidatorFn => !!v);

    const hasPreviousValue = previousControl instanceof FormControl;
    const initialValue = hasPreviousValue ? previousControl.value : (field.staticValueGetter?.() ?? null);

    // Preserves the "unsaved changes" signal (canLeave()) across the rebuild: the new
    // control is otherwise pristine even though it carries data the Operator already typed.
    return {
      control: new FormControl(initialValue, { validators }),
      dirty: hasPreviousValue && previousControl.dirty
    };
  }

  private buildGroupField(
    field: CredentialIssuanceViewModelGroupField,
    onBehalf: boolean,
    previousControl: AbstractControl | null
  ): { control: FormGroup; dirty: boolean } {
    const childGroup = this.formBuilder(
      field.groupFields ?? [],
      onBehalf,
      previousControl instanceof FormGroup ? previousControl : null
    );
    // The child already carries its own dirty state correctly (it was applied the same
    // way, one recursion level down) -- re-marking it here is what propagates that state
    // up through THIS group once it gains `group` as its parent.
    return { control: childGroup, dirty: childGroup.dirty };
  }

  /**
   * The one place that resolves "which delivery modes does this configId offer" (EUD-233 AD-9),
   * shared by offerableModes$ (the current selection) and isOfferableConfiguration (any configId
   * in the type/format lists) -- a second implementation of the same branching would risk the two
   * disagreeing about the same configId, which AC-02.3 forbids.
   */
  private resolveOfferableModes(configId: string): readonly DeliveryModeOption[] {
    const snapshot = this._deliveryEligibility$();
    const modes = snapshot.status === 'read' ? snapshot.modesByConfigId.get(configId) : undefined;

    if (modes !== undefined) {
      // States 1 and 3: literally what the tenant catalogue resolved. Filtering the fixed
      // DELIVERY_MODE_OPTIONS catalogue by membership (rather than mapping over `modes` directly)
      // keeps render order at direct -> ui -> email regardless of the wire array's own order.
      return DELIVERY_MODE_OPTIONS.filter(option => modes.includes(option.value));
    }

    // States 2 (no entry for this configId) and 4 (whole read unreadable) share the exact same
    // fallback per AD-9's table: the wallet-only catalogue, whatever the type's binding (EUD-406).
    return [...WALLET_DELIVERY_MODE_OPTIONS];
  }

  /**
   * AD-11's single predicate: a configId is offerable unless the tenant catalogue resolved it to
   * an explicit empty set (state 3) -- states 1/2/4 are never empty (the degraded fallback,
   * WALLET_DELIVERY_MODE_OPTIONS, always has two entries).
   */
  private isOfferableConfiguration(configId: string): boolean {
    return this.resolveOfferableModes(configId).length > 0;
  }

  /**
   * AD-11 aggregation rule: true if at least one configuration the form would offer for this type
   * (the latest version per format -- the same set availableFormats$ shows) is offerable. A type
   * with no declared configs at all (the synthetic jwt_vc_json fallback, predates AD-11) is never
   * filtered by this: there is no real configId to check a delivery snapshot against.
   */
  private hasOfferableConfiguration(type: IssuanceCredentialType): boolean {
    const configs = this.metadataService.findConfigurationsForType(type);
    if (configs.length === 0) {
      return true;
    }
    return oneOptionPerFormat(configs).some(({ configId }) => this.isOfferableConfiguration(configId));
  }

  private readonly submitAsCallback = (): Observable<any> => {
      return this.submitCredentialPayload();
  };

  /**
   * Fail-closed (ES-02): without a selected type/schema, or with an empty FormGroup (which
   * Angular treats as VALID by default), the trigger is not allowed. Re-evaluates the current
   * FormGroup state (ES-03) instead of relying on a cached flag.
   */
  private isSubmissionAllowed(): boolean {
    const schema = this.credentialFormSchema$();
    const type = this.selectedCredentialType$();
    const form = this.form$();

    if (!type || !schema || schema.length === 0) {
      return false;
    }
    if (Object.keys(form.controls).length === 0) {
      return false;
    }
    return form.valid;
  }

  private submitCredentialPayload(): Observable<any>{
      if(!this.isSubmissionAllowed()){
        console.error('Invalid form values or missing schema! Cannot submit.');
        return of(EMPTY);
      }

      const formValue = this.formValue$();
      const credentialType = this.selectedCredentialType$();
      const formatOption = this.effectiveFormatOption$();
      if(!credentialType){
        console.error('SubmitCredential: type missing!');
        return of(EMPTY);
      }

      const rawCredentialPayload: IssuanceRawCredentialPayload = {
        formData: formValue,
        staticData: this.staticData$(),
        onBehalf: this.onBehalf$()
      }

      const deliveryMode = this.selectedDeliveryMode$();
      if(!deliveryMode){
        console.error('SubmitCredential: delivery mode missing!');
        return of(EMPTY);
      }

      const configId = formatOption?.configId ?? credentialType;
      const grantType = this.selectedGrantType$().value;
      // AD-6: one submission, one crypto.randomUUID() -- correlates the private-key handoff's seal
      // (HolderPrivateKeyStore) with this exact attempt, never with a prior or later one. Not the
      // same value as X-Idempotency-Key, which CredentialProcedureService mints on its own, per
      // HTTP call (R-13, §3.4 carrera nº 5).
      const submissionId = globalThis.crypto.randomUUID();
      // AD-6 cleanup point 1: clear-then-set -- a fresh attempt never inherits a private key an
      // earlier, abandoned attempt generated but never completed.
      this.holderPrivateKeyStore.clear();
      // EUD-406: the form generates a key only for a machine delivered direct; with ui or email the
      // wallet proves its own key when it redeems the offer.
      const requiresHolderKey = requiresRequestHolderKey(configId, deliveryMode);
      const holderBinding$: Observable<HolderBinding | undefined> = requiresHolderKey
        ? from(this.issuanceHolderKeyService.generateForSubmission(configId, submissionId))
        : of(undefined);

      return holderBinding$.pipe(
        map(holderBinding => this.attachHolderKey(
          this.buildCredentialRequest(rawCredentialPayload, credentialType, configId, deliveryMode, grantType, holderBinding),
          requiresHolderKey,
          configId,
          submissionId
        )),
        switchMap(request => this.sendCredentialRequest(request).pipe(
          timeout(CredentialIssuanceService.ISSUANCE_REQUEST_TIMEOUT_MS)
        )),
        switchMap((response) => {
          // EUD-268: a success is always 200 with the one requested mode in responses[]. A failed
          // delivery never lands here: it is a problem+json error (503 + Retry-After, or 500) that
          // reaches catchError below, after the Issuer has withdrawn the process -- no credential
          // exists, so there is no partial success and no key owed. Defensive (ES-02): a 200 whose
          // entry is missing, or a direct entry with no signed_credential, is not a delivery either.
          const outcomes = resolveChannelOutcomes(response?.responses ?? [], [deliveryMode]);
          if (outcomes.get(deliveryMode) !== 'delivered') {
            this.holderPrivateKeyStore.clear();
            this.openFailedCreateDialog();
            return EMPTY;
          }
          // A credential exists in server: canLeave() must stay true so the Operator's own
          // canDeactivateGuard does not fight the close-guard AC-14 puts on the post-emission
          // surface (carrera nº 6, §3.4).
          this.hasSubmitted$.set(true);
          this.holderKeyStore.clear();

          // Only a machine delivered direct is bound to a key this attempt generated, so only then
          // is a private key owed to the Operator (EUD-406 AC-07, AC-08).
          const requiresHolderKeySection = requiresHolderKey;
          const privateKeyHex = requiresHolderKeySection
            ? this.takeSealedPrivateKey(configId, submissionId)
            : undefined;

          if (deliveryMode === 'direct') {
            return this.openDirectCredentialResultDialog(response, requiresHolderKeySection, privateKeyHex, outcomes);
          }
          // ui or email: the extended CredentialOfferDialogComponent, whether or not a QR URI came
          // back, so an email emission still gets its outcome box.
          return this.openCredentialOfferDialog(this.extractCredentialOfferUri(response), requiresHolderKeySection, privateKeyHex, outcomes);
        }),
        switchMap(() => from(this.navigateToCredentials())),
        catchError((error: unknown) => this.handleIssuanceFailure(error))
      );
    }

    /**
     * What the result surfaces echo back. The machine identifiers come from the form the Operator
     * just submitted, not from the response: the Issuer does not return them, and they are what the
     * Operator needs in order to confirm the credential went to the system they meant.
     */
    private buildIssuedSummary(): IssuedCredentialSummary | undefined {
      const credentialType = this.selectedCredentialType$();
      if (!credentialType) {
        return undefined;
      }
      const mandatee = this.formValue$()?.['mandatee'] ?? {};
      return {
        credentialType,
        typeLabel: this.translate.instant('credentialIssuance.' + credentialType),
        domain: mandatee['domain'] ?? undefined,
        ipAddress: mandatee['ipAddress'] ?? undefined
      };
    }

  /**
   * The offer URI, wherever in `responses[]` it landed. Backend only builds one when the requested
   * modes include `ui` (`returnsUri`), and only the `ui` channel's `body` ever carries it -- `email`'s
   * `body` is always absent, whether or not `ui` is also requested, since that URI was already
   * delivered inside the email itself. Reading across every channel rather than assuming a fixed index
   * still costs nothing and keeps this resilient if the backend ever adds another URI-bearing channel.
   */
  private extractCredentialOfferUri(response: IssuanceResponseDto | undefined): string | undefined {
    return response?.responses?.find(channel => channel.body?.credential_offer_uri)?.body?.credential_offer_uri;
  }

  /**
   * Attaches the holder key when this attempt generated one: a machine delivered `direct` (EUD-406,
   * EUD-254 AD-8). With `ui` or `email` no key is sent: the Issuer would refuse it with 400.
   *
   * Reads `HolderKeyStoreService` with `peek()`, not destructively: it is a plain carrier for
   * whatever `IssuanceHolderKeyService.generateForSubmission()` wrote moments earlier in this same
   * attempt (AD-6), not a queue to drain. Verifies the entry's seal against this exact attempt
   * (`configId` + `submissionId`, hardened 2026-09-17 to match `takeSealedPrivateKey`'s own check)
   * before trusting it -- a missing or mismatched entry is treated the same as no key at all and
   * left to the Issuer to reject, which answers with a 400 naming the field -- a better outcome
   * than issuing without one, or with one that belongs to a different attempt.
   */
  private attachHolderKey(
    request: IssuanceLEARCredentialRequestDto,
    requiresHolderKey: boolean,
    configId: string,
    submissionId: string
  ): IssuanceLEARCredentialRequestDto {
    if (!requiresHolderKey) {
      this.holderKeyStore.clear();
      return request;
    }
    const entry = this.holderKeyStore.peek();
    if (!entry) {
      return request;
    }
    const sealMatches = entry.credentialConfigurationId === configId && entry.submissionId === submissionId;
    return sealMatches ? { ...request, holder_key: entry.publicJwk } : request;
  }

  /**
   * Destructive read of the private-key handoff, verified against this exact attempt: a
   * seal mismatch -- or an empty store, e.g. a reload between submit and response destroying the
   * root store -- degrades exactly like absence, never surfaces a key that belongs to another
   * attempt.
   */
  private takeSealedPrivateKey(credentialConfigurationId: string, submissionId: string): string | undefined {
    const entry = this.holderPrivateKeyStore.take();
    if (!entry) {
      return undefined;
    }
    const sealMatches = entry.credentialConfigurationId === credentialConfigurationId
      && entry.submissionId === submissionId;
    return sealMatches ? entry.privateKeyHex : undefined;
  }

  private navigateToCredentials(): Promise<boolean> {
    return this.router.navigate(['/organization/credentials']);
  }

  private buildCredentialRequest(
    credentialData: IssuanceRawCredentialPayload,
    credentialType: IssuanceCredentialType,
    configId: string,
    deliveryMode: DeliveryModeToken,
    grantType: IssuanceGrantType,
    holderBinding: HolderBinding | undefined,
  ): IssuanceLEARCredentialRequestDto {
    return this.credentialRequestFactory.createCredentialRequest(credentialData, credentialType, configId, holderBinding, deliveryMode, grantType);
  }


  private getValidatorFn(entry: ValidatorEntry<ValidatorName>): ExtendedValidatorFn | null {
    const factory = ALL_VALIDATORS_FACTORY_MAP[entry.name];
    return factory ? factory(...(entry.args ?? [])) : null;
  }

  private sendCredentialRequest(credentialPayload: IssuanceLEARCredentialRequestDto): Observable<IssuanceResponseDto> {
    return this.credentialProcedureService.createProcedure(credentialPayload);
  }

  private openCredentialOfferDialog(
    credentialOfferUri: string | undefined,
    requiresHolderKeySection: boolean,
    privateKeyHex: string | undefined,
    outcomes: ReadonlyMap<DeliveryModeToken, ChannelOutcome>
  ): Observable<any> {
    const dialogData: CredentialOfferDialogData = {
      credentialOfferUri, requiresHolderKeySection, privateKeyHex, outcomes,
      summary: this.buildIssuedSummary()
    };
    const dialogRef = this.matDialog.open(CredentialOfferDialogComponent, {
      data: dialogData,
      autoFocus: false,
      width: '560px',
      panelClass: ['dialog-custom', 'result-dialog'],
      // closeOnNavigation must be false whenever UncopiedArtifactCloseGuard is active, or
      // Material closes the dialog on NavigationStart before the guard's popstate listener ever
      // gets a chance to react to the browser's back button.
      disableClose: requiresHolderKeySection,
      closeOnNavigation: !requiresHolderKeySection
    });
    return dialogRef.afterClosed().pipe(tap(() => this.holderPrivateKeyStore.clear()));
  }

  /**
   * The direct-delivery success surface: always opened with
   * `disableClose: true` + `closeOnNavigation: false`, per the contract documented on
   * `DirectCredentialResultDialogComponent` -- `UncopiedArtifactCloseGuard` is unconditionally
   * active here, since the signed credential is always at least one artifact to protect.
   */
  private openDirectCredentialResultDialog(
    response: IssuanceResponseDto,
    requiresHolderKeySection: boolean,
    privateKeyHex: string | undefined,
    outcomes: ReadonlyMap<DeliveryModeToken, ChannelOutcome>
  ): Observable<any> {
    const signedCredential = response.responses?.find(channel => channel.channel === 'direct')?.body?.signed_credential;
    if (!signedCredential) {
      // Defensive, should be unreachable: resolveChannelOutcomes() already treats a body-less
      // direct 2xx as 'missing', never 'delivered' (ES-02), so this branch is never selected for
      // a response that lacks the artifact this dialog exists to present.
      console.error('Direct channel resolved as delivered without a signed_credential body.');
      this.openFailedCreateDialog();
      return EMPTY;
    }
    const dialogData: DirectCredentialResultDialogData = {
      signedCredential,
      requiresHolderKeySection,
      privateKeyHex,
      outcomes,
      credentialOfferUri: this.extractCredentialOfferUri(response),
      summary: this.buildIssuedSummary()
    };
    const dialogRef = this.matDialog.open(DirectCredentialResultDialogComponent, {
      data: dialogData,
      autoFocus: false,
      width: '560px',
      disableClose: true,
      closeOnNavigation: false,
      panelClass: ['dialog-custom', 'result-dialog']
    });
    // AD-6 cleanup point 4: belt-and-suspenders alongside the take() that already drained this
    // attempt's entry before the dialog opened -- guards a future code path that reaches this
    // dialog without having taken it first.
    return dialogRef.afterClosed().pipe(tap(() => this.holderPrivateKeyStore.clear()));
  }

  /**
   * AC-06 / ES-01, ES-02, ES-04, ES-05.
   * DialogWrapperService.openDialogWithCallback() only does console.error() on a callback
   * error: it releases the loader but leaves the confirmation dialog open and the Operator
   * with no failure signal at all. This closes that gap without touching the generic wrapper
   * (other flows consume it): we return an observable that COMPLETES, so the wrapper's
   * `complete` closes the confirmation dialog and the failure one stays visible.
   *
   * The form is not reset and there's no navigation: the entered data must survive for the
   * retry. `hasSubmitted$` is not touched either, since it's only set inside the success
   * path's `tap`, so the canLeave() guard keeps protecting what was written.
   */
  private handleIssuanceFailure(error: unknown): Observable<any> {
    // AD-15: ES-09 already left its own closed-allowlist trace in IssuanceHolderKeyService --
    // logging the raw error here too would print its `cause`/stack, which that allowlist exists
    // to keep out of the console. No POST was sent for this case either, so the generic message
    // below would also be factually wrong for it.
    if (error instanceof HolderKeyGenerationError) {
      console.error({ event: 'issuance_submit_aborted', reason: 'holder_key_generation_failed' });
    } else {
      console.error('POST /api/v1/issuances failed', error);
    }
    // AD-6 cleanup point 2: a transport failure (incl. ES-09's HolderKeyGenerationError, which
    // reaches this same catchError) leaves nothing to hand over on any surface. Neither does a
    // failed delivery (EUD-268): the Issuer withdrew the process, so no credential binds to the key.
    this.holderPrivateKeyStore.clear();
    this.openFailedCreateDialog(resolveIssuanceBusinessError(error));
    return EMPTY;
  }

  private openFailedCreateDialog(businessError: IssuanceBusinessError | null = null): Observable<any> {
    // ES-02: generic message for any cause (400/403/5xx/timeout) -- distinguishing by status
    // code would leak to the Operator which configurations are enabled for their tenant. I-03's
    // only exception: a business rejection the Issuer names with a stable code (a LEAR issuance
    // policy reason, or the fields a payload validation rejected), which says nothing about the
    // tenant's configuration and is exactly what the Operator needs to fix the request. Since
    // EUD-268 also the 400 rejections the Issuer names (type not enabled, unknown organization) and
    // the delivery failures (503 worth retrying, 500 not), always by code, never by `detail`.
    const dialogData: DialogData = {
      title: this.translate.instant("credentialIssuance.create-error-dialog.title"),
      message: this.buildFailedCreateMessage(businessError),
      confirmationType: 'none',
      status: 'error'
    };

    const dialogRef = this.dialog.openDialog(DialogComponent, dialogData);
    return dialogRef.afterClosed();
  }

  private buildFailedCreateMessage(businessError: IssuanceBusinessError | null): string {
    const keep = this.translate.instant("credentialIssuance.create-error-dialog.data-kept");
    if (businessError?.kind === 'policy') {
      const reason = this.translate.instant(`credentialIssuance.create-error-dialog.reasons.${businessError.reason}`);
      return `${reason} ${keep}`;
    }
    if (businessError?.kind === 'rejection') {
      const rejection = this.translate.instant(`credentialIssuance.create-error-dialog.rejections.${businessError.type}`);
      return `${rejection} ${keep}`;
    }
    if (businessError?.kind === 'delivery') {
      const outcome = businessError.retryable ? 'retryable' : 'final';
      const delivery = this.translate.instant(`credentialIssuance.create-error-dialog.delivery.${outcome}`);
      return `${delivery} ${keep}`;
    }
    if (businessError?.kind === 'validation') {
      const fields = businessError.fields
        .map(({ group, field }) => {
          const label = this.translate.instant(`credentialIssuance.${field}`);
          if (!group) return label;
          const groupLabel = this.translate.instant(`credentialIssuance.${group}`);
          return `${groupLabel}: ${label}`;
        })
        .join(', ');
      const intro = this.translate.instant("credentialIssuance.create-error-dialog.invalid-fields");
      return `${intro} ${fields}. ${keep}`;
    }
    return this.translate.instant("credentialIssuance.create-error-dialog.message");
  }

}

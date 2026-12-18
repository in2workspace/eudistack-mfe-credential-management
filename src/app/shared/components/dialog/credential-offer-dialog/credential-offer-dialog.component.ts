import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogTitle, MatDialogContent, MatDialogActions } from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import { TranslatePipe } from '@ngx-translate/core';
import { DeliveryOutcomeListComponent } from '../delivery-outcome-list/delivery-outcome-list.component';
import { IssuedCredentialSummaryComponent } from '../issued-credential-summary/issued-credential-summary.component';
import { DeliveryModeToken, IssuedCredentialSummary } from 'src/app/core/models/entity/lear-credential-issuance';
import { ChannelOutcome } from 'src/app/core/models/entity/issuance-channel-outcome';

export interface CredentialOfferDialogData {
  /** Absent means email-only: no QR to show, the per-channel outcome box carries the acknowledgement instead. */
  credentialOfferUri?: string;
  outcomes: ReadonlyMap<DeliveryModeToken, ChannelOutcome>;
  summary?: IssuedCredentialSummary;
}

/**
 * The solo-Wallet post-emission surface (EUD-233 AD-8). It never carries a private key: since
 * EUD-406 (EUD-254 AD-8) a `ui` or `email` emission generates none -- the wallet proves its own key
 * when it redeems the offer -- so the key section, its close guard and the gated "Done" live only on
 * `DirectCredentialResultDialogComponent`. The per-channel outcome always renders through
 * `DeliveryOutcomeListComponent` (single channel or hybrid alike), the same bordered/titled box the
 * direct surface uses.
 */
@Component({
    selector: 'app-credential-offer-dialog',
    imports: [
        MatButton,
        MatDialogTitle,
        MatDialogContent,
        MatDialogActions,
        TranslatePipe,
        DeliveryOutcomeListComponent,
        IssuedCredentialSummaryComponent,
    ],
    templateUrl: './credential-offer-dialog.component.html',
    styleUrl: './credential-offer-dialog.component.scss'
})
export class CredentialOfferDialogComponent {
  public readonly data = inject<CredentialOfferDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<CredentialOfferDialogComponent>);

  protected readonly titleKey = 'credentialIssuance.result.title.pending';

  public close(): void {
    this.dialogRef.close();
  }
}

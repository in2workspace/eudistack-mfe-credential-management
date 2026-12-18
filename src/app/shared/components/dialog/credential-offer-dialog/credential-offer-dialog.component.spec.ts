import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Subject } from 'rxjs';
import { CredentialOfferDialogComponent, CredentialOfferDialogData } from './credential-offer-dialog.component';
import { CredentialOfferQrComponent } from '../credential-offer-qr/credential-offer-qr.component';
import { CopyableFieldComponent } from '../copyable-field/copyable-field.component';
import { DialogWrapperService } from '../dialog-wrapper/dialog-wrapper.service';
import { TenantService } from 'src/app/core/services/tenant.service';


describe('CredentialOfferDialogComponent', () => {
  let fixture: ComponentFixture<CredentialOfferDialogComponent>;
  let component: CredentialOfferDialogComponent;
  let mockDialogRef: {
    close: jest.Mock;
    disableClose?: boolean;
    backdropClick: jest.Mock;
    keydownEvents: jest.Mock;
    afterClosed: jest.Mock;
  };
  let backdropSubject: Subject<MouseEvent>;
  let keydownSubject: Subject<KeyboardEvent>;
  let closedSubject: Subject<unknown>;
  let dialogWrapperMock: { openDialog: jest.Mock };
  let confirmAfterClosed: Subject<boolean | undefined>;

  const mockData: CredentialOfferDialogData = {
    credentialOfferUri: 'openid-credential-offer://?credential_offer_uri=https%3A%2F%2Fexample.com%2Foffer%2F123',
    outcomes: new Map([['ui', 'delivered']]),
  };

  function setup(data: CredentialOfferDialogData) {
    backdropSubject = new Subject<MouseEvent>();
    keydownSubject = new Subject<KeyboardEvent>();
    closedSubject = new Subject<unknown>();
    mockDialogRef = {
      close: jest.fn(() => closedSubject.next(undefined)),
      backdropClick: jest.fn(() => backdropSubject.asObservable()),
      keydownEvents: jest.fn(() => keydownSubject.asObservable()),
      afterClosed: jest.fn(() => closedSubject.asObservable()),
    };
    confirmAfterClosed = new Subject<boolean | undefined>();
    dialogWrapperMock = { openDialog: jest.fn(() => ({ afterClosed: () => confirmAfterClosed.asObservable() })) };

    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot(), NoopAnimationsModule, CredentialOfferDialogComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: mockDialogRef },
        { provide: DialogWrapperService, useValue: dialogWrapperMock },
        { provide: TenantService, useValue: { walletUrl: jest.fn().mockReturnValue('https://wallet.env.es'), defaultWalletUrl: jest.fn().mockReturnValue(null) } },
      ],
    });

    fixture = TestBed.createComponent(CredentialOfferDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function keySectionEl(): HTMLElement | null {
    return fixture.nativeElement.querySelector('app-holder-private-key-section');
  }

  function closeButton(): HTMLButtonElement | null {
    return fixture.nativeElement.querySelector('.credential-offer-dialog__close');
  }

  function actionButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('[mat-dialog-actions] button');
  }

  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: jest.fn(() => Promise.resolve()) }, configurable: true });
    jest.spyOn(globalThis.history, 'pushState').mockImplementation(() => {});
    jest.spyOn(globalThis.history, 'back').mockImplementation(() => {});
  });

  afterEach(() => {
    // Same hygiene concern as uncopied-artifact-close-guard.spec.ts / the direct-result-dialog
    // spec: a guarded surface installs a real 'popstate' listener that must be retired.
    mockDialogRef?.close();
    jest.restoreAllMocks();
  });

  describe('regression: no key section', () => {
    beforeEach(() => setup(mockData));

    it('should create the component', () => expect(component).toBeTruthy());

    it('passes its data through to CredentialOfferQrComponent unchanged', () => {
      const qr = fixture.debugElement.query(sel => sel.componentInstance instanceof CredentialOfferQrComponent);
      expect(qr).toBeTruthy();
      expect(qr.componentInstance.credentialOfferUri()).toBe(mockData.credentialOfferUri);
    });

    it('renders no key section and the single AS-IS "Close" action', () => {
      expect(keySectionEl()).toBeNull();
      expect(actionButton().disabled).toBe(false);
    });

    it('close() calls dialogRef.close() directly, no guard involved', () => {
      component.close();
      expect(mockDialogRef.close).toHaveBeenCalled();
    });

    it('never installs the close guard: backdrop/Esc do not open a confirmation', () => {
      backdropSubject.next({} as MouseEvent);
      keydownSubject.next({ key: 'Escape' } as KeyboardEvent);

      expect(dialogWrapperMock.openDialog).not.toHaveBeenCalled();
    });
  });

  describe('embedded QR moves into the ui box, not duplicated (2026-09-17 polish)', () => {
    it('renders the QR only once, inside the ui box, when hybrid ui+email', () => {
      setup({ ...mockData, outcomes: new Map([['ui', 'delivered'], ['email', 'delivered']]) });

      const qrElements = fixture.nativeElement.querySelectorAll('app-credential-offer-qr');
      expect(qrElements).toHaveLength(1);
      const outcomeList = fixture.nativeElement.querySelector('app-delivery-outcome-list');
      expect(outcomeList.querySelector('app-credential-offer-qr')).toBeTruthy();
    });

    it('shows a bordered, titled box even for the single-channel case, consistent with the hybrid case', () => {
      setup(mockData); // single 'ui' channel, delivered

      expect(fixture.nativeElement.querySelector('app-delivery-outcome-list')).toBeTruthy();
      expect(fixture.nativeElement.querySelectorAll('.delivery-outcome-list__box')).toHaveLength(1);
      expect(fixture.nativeElement.querySelector('app-credential-offer-qr')).toBeTruthy();
    });
  });

  describe('EC-09.1: the declared Wallet channel fails', () => {
    beforeEach(() => setup({
      credentialOfferUri: undefined,
      outcomes: new Map([['email', 'failed']]),
    }));

    it('renders the failed-channel outcome, no key section and no credential block', () => {
      expect(keySectionEl()).toBeNull();
      expect(fixture.nativeElement.querySelector('.delivery-outcome-list__box')).toBeTruthy();
      expect(fixture.nativeElement.textContent).not.toContain('direct-result-dialog.credentialLabel');
    });

    it('keeps the "not delivered yet" title, QR or no QR: only the direct surface claims success', () => {
      expect(fixture.nativeElement.querySelector('app-credential-offer-qr')).toBeNull();
      // TranslateModule.forRoot() with no loader renders the untranslated key -- good enough to
      // assert which copy was picked without reaching into the component's protected members.
      expect(fixture.nativeElement.querySelector('h2').textContent).toContain('result.title.pending');
    });
  });

  describe('EUD-406 AC-08: this surface never carries a key or a credential', () => {
    it('has no copyable artifact and no header "X": nothing to guard', () => {
      setup(mockData);

      const fields = fixture.debugElement.queryAll(By.directive(CopyableFieldComponent));
      expect(fields).toEqual([]);
      expect(closeButton()).toBeNull();
    });
  });
});

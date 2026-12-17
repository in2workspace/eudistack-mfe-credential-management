import { Component } from '@angular/core';
import { MatAnchor } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { IAM_POST_LOGIN_ROUTE } from 'src/app/core/constants/iam.constants';

/**
 * Notice for whoever reaches `/audit` without the power to read the audit (EUD-293, FR-01).
 * It makes no request: the section is never queried for them.
 */
@Component({
  selector: 'app-audit-access-denied',
  imports: [MatAnchor, RouterLink, TranslatePipe],
  templateUrl: './audit-access-denied.component.html',
  styleUrl: './audit-access-denied.component.scss'
})
export class AuditAccessDeniedComponent {
  /** «Ir al inicio»: the page the portal opens after signing in, not `/home`, which is the sign-in page. */
  protected readonly homeRoute = IAM_POST_LOGIN_ROUTE;
}

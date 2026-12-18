import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { TitleCasePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { merge } from 'rxjs';
import { IssuanceSearchCriterion } from 'src/app/core/models/dto/issuance-query.dto';

export type IssuanceSearchBy = 'identifier' | 'name';

/** Minimum characters of a name, not counting spaces (PRD EUD-303 FR-14, the same minimum as the query API). */
export const NAME_MIN_CHARS = 3;

/** Longest value the query API accepts for an identifier or a name. */
export const SEARCH_MAX_LENGTH = 100;

const countWithoutSpaces = (text: string): number => text.replace(/\s/g, '').length;

/**
 * Search bar of the attestation section: by a business identifier of the person or by the person's name,
 * never both (PRD EUD-303 FR-13, FR-14).
 *
 * The search is sent only on Enter or on the magnifier (design AD-3): every search counts against the per-person
 * search limit of the API. What is typed lives in this component and, once sent, in the section state only:
 * there is no form to submit, no route parameter and no browser autocomplete history (AD-2, SEC-26).
 */
@Component({
  selector: 'app-issuance-search',
  standalone: true,
  imports: [MatButtonModule, MatFormFieldModule, MatIcon, MatInputModule, MatSelectModule, TitleCasePipe, TranslatePipe],
  templateUrl: './issuance-search.component.html',
  styleUrl: './issuance-search.component.scss',
})
export class IssuanceSearchComponent implements OnInit {
  /** Search identifiers declared by the catalogue entries of the tenant; none means search by name only (AD-7). */
  public readonly identifierTypes = input<string[]>([]);
  /** Only search by name, whatever the catalogue says (platform tenant, FR-15). */
  public readonly nameOnly = input(false);
  /** The search applied to the list, to show it again when the section is entered again. */
  public readonly current = input<IssuanceSearchCriterion | null>(null);

  public readonly searched = output<IssuanceSearchCriterion>();
  public readonly cleared = output<void>();

  protected readonly maxLength = SEARCH_MAX_LENGTH;
  protected readonly text = signal('');

  private readonly translate = inject(TranslateService);
  /**
   * The last translation event. Each event is a new object, so the label is computed again when the texts of
   * the language finish loading, not only when the language changes: the portal asks for the language before
   * its texts arrive, and the label would keep the key (ISSUER-LIST-02).
   */
  private readonly translationsChanged = toSignal(
    merge(this.translate.onLangChange, this.translate.onTranslationChange, this.translate.onDefaultLangChange),
    { initialValue: null }
  );
  private readonly chosenBy = signal<IssuanceSearchBy | null>(null);
  private readonly chosenType = signal<string | null>(null);

  protected readonly offersIdentifier = computed(() => !this.nameOnly() && this.identifierTypes().length > 0);
  protected readonly searchBy = computed<IssuanceSearchBy>(() =>
    this.offersIdentifier() ? this.chosenBy() ?? 'identifier' : 'name'
  );
  /** The chosen type, or the only one there is: with a single type the selector is not shown (FR-13). */
  protected readonly identifierType = computed<string | null>(() => {
    const types = this.identifierTypes();
    const chosen = this.chosenType();
    return chosen && types.includes(chosen) ? chosen : types[0] ?? null;
  });
  /** One selector for what to search by: `name` or `identifier:<type>`, shown only when there are identifiers. */
  protected readonly criterion = computed(() =>
    this.searchBy() === 'identifier' ? `identifier:${this.identifierType()}` : 'name'
  );
  /** "sujeto" for a name, otherwise the search identifier, after "Buscar por" in the field label. */
  protected readonly fieldLabel = computed(() => {
    this.translationsChanged();
    const type = this.identifierType();
    return this.searchBy() === 'identifier' && type
      ? this.identifierLabel(type)
      : this.translate.instant('credentialManagement.searchLabelSubject');
  });

  protected readonly missingChars = computed(() =>
    this.searchBy() === 'name' ? Math.max(0, NAME_MIN_CHARS - countWithoutSpaces(this.text())) : 0
  );
  protected readonly canSubmit = computed(() =>
    this.searchBy() === 'name'
      ? this.missingChars() === 0
      : this.text().trim().length > 0 && this.identifierType() !== null
  );
  protected readonly canClear = computed(() => this.current() !== null || this.text().length > 0);

  public ngOnInit(): void {
    const current = this.current();
    if (!current) return;
    if ('subject' in current) {
      this.chosenBy.set('name');
      this.text.set(current.subject);
    } else {
      this.chosenBy.set('identifier');
      this.chosenType.set(current.identifier_type);
      this.text.set(current.identifier);
    }
  }

  protected onCriterionChange(value: string): void {
    if (value.startsWith('identifier:')) {
      this.chosenBy.set('identifier');
      this.chosenType.set(value.slice('identifier:'.length));
    } else {
      this.chosenBy.set('name');
    }
  }

  protected onInput(event: Event): void {
    this.text.set((event.target as HTMLInputElement).value);
  }

  protected submit(): void {
    if (!this.canSubmit()) return;
    const value = this.text().trim();
    const type = this.identifierType();
    this.searched.emit(this.searchBy() === 'identifier' && type ? { identifier_type: type, identifier: value } : { subject: value });
  }

  protected clear(): void {
    this.text.set('');
    if (this.current() !== null) {
      this.cleared.emit();
    }
  }

  /** A search identifier by its translated name when the portal has one, otherwise by the name the catalogue gives. */
  protected identifierLabel(name: string): string {
    const key = `credentialManagement.identifierTypes.${name}`;
    const translated = this.translate.instant(key);
    return translated === key ? name : translated;
  }

  /** A search identifier in the "search by" selector: as in the field label, starting with a capital, like «Sujeto». */
  protected identifierOption(name: string): string {
    const label = this.identifierLabel(name);
    return label.charAt(0).toUpperCase() + label.slice(1);
  }
}

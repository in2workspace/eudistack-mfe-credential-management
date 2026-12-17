import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { IssuanceSearchCriterion } from 'src/app/core/models/dto/issuance-query.dto';
import { IssuanceSearchComponent } from './issuance-search.component';

describe('IssuanceSearchComponent', () => {
  let fixture: ComponentFixture<IssuanceSearchComponent>;
  let searched: IssuanceSearchCriterion[];
  let cleared: number;

  const el = <T extends HTMLElement = HTMLElement>(selector: string): T | null => fixture.nativeElement.querySelector(selector);
  const input = (): HTMLInputElement => el<HTMLInputElement>('#search-input')!;
  const submit = (): HTMLButtonElement => el<HTMLButtonElement>('#search-submit')!;

  const type = (text: string): void => {
    input().value = text;
    input().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const pressEnter = (): void => {
    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();
  };
  /** The "search by" selector: `name` or `identifier:<type>`. */
  const choose = (value: string): void => {
    (fixture.componentInstance as unknown as { onCriterionChange(value: string): void }).onCriterionChange(value);
    fixture.detectChanges();
  };
  const chooseBy = (by: 'identifier' | 'name'): void => choose(by === 'name' ? 'name' : 'identifier:colegiado');
  const label = (): string => el('mat-label')!.textContent!.trim();

  const create = (inputs: { identifierTypes?: string[]; nameOnly?: boolean; current?: IssuanceSearchCriterion | null } = {}): void => {
    fixture = TestBed.createComponent(IssuanceSearchComponent);
    fixture.componentRef.setInput('identifierTypes', inputs.identifierTypes ?? ['colegiado']);
    if (inputs.nameOnly !== undefined) fixture.componentRef.setInput('nameOnly', inputs.nameOnly);
    if (inputs.current !== undefined) fixture.componentRef.setInput('current', inputs.current);
    searched = [];
    cleared = 0;
    fixture.componentInstance.searched.subscribe(criterion => searched.push(criterion));
    fixture.componentInstance.cleared.subscribe(() => cleared++);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NoopAnimationsModule, TranslateModule.forRoot({}), IssuanceSearchComponent],
    }).compileComponents();
  });

  describe('by business identifier (FR-13)', () => {
    it('is the default when the catalogue declares a search identifier', () => {
      create({ identifierTypes: ['colegiado'] });

      expect(el('#search-by')).not.toBeNull();
      expect(label()).toBe('credentialManagement.search colegiado');

      type('28/12345');
      submit().click();

      expect(searched).toEqual([{ identifier_type: 'colegiado', identifier: '28/12345' }]);
    });

    it('lets the person choose the type when the catalogue declares several, each once', () => {
      create({ identifierTypes: ['colegiado', 'dni'] });

      choose('identifier:dni');
      type('12345678Z');
      pressEnter();

      expect(searched).toEqual([{ identifier_type: 'dni', identifier: '12345678Z' }]);
    });

    it('shows a type by its translation when the portal has one, otherwise by the name of the catalogue', () => {
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation('es', { credentialManagement: { identifierTypes: { dni: 'DNI' } } });
      translate.use('es');
      create({ identifierTypes: ['colegiado', 'dni'] });
      const label = (fixture.componentInstance as unknown as { identifierLabel(name: string): string }).identifierLabel.bind(fixture.componentInstance);

      expect(label('dni')).toBe('DNI');
      expect(label('colegiado')).toBe('colegiado');
    });

    it('starts each type in the selector with a capital, like the name', () => {
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation('en', { credentialManagement: { identifierTypes: { organization_identifier: 'organization ID' } } });
      translate.use('en');
      create({ identifierTypes: ['organization_identifier', 'colegiado'] });
      const option = (fixture.componentInstance as unknown as { identifierOption(name: string): string }).identifierOption.bind(fixture.componentInstance);

      expect(option('organization_identifier')).toBe('Organization ID');
      expect(option('colegiado')).toBe('Colegiado');
    });

    it('translates the label once the texts of the language arrive after the bar is shown (ISSUER-LIST-02)', () => {
      const translate = TestBed.inject(TranslateService);
      translate.use('en');
      create({ identifierTypes: ['organization_identifier'] });
      expect(label()).toBe('credentialManagement.search organization_identifier');

      translate.setTranslation('en', {
        credentialManagement: { search: 'Search by', searchLabelSubject: 'subject', identifierTypes: { organization_identifier: 'organization ID' } },
      });
      fixture.detectChanges();
      expect(label()).toBe('Search by organization ID');

      chooseBy('name');
      expect(label()).toBe('Search by subject');
    });

    it('cannot be sent empty', () => {
      create();

      type('   ');

      expect(submit().disabled).toBe(true);
      pressEnter();
      expect(searched).toEqual([]);
    });

    it('is not offered when the catalogue declares none or cannot be read (AD-7): only the name remains', () => {
      create({ identifierTypes: [] });

      expect(el('#search-by')).toBeNull();
      type('garcia');
      submit().click();

      expect(searched).toEqual([{ subject: 'garcia' }]);
    });

    it('is not offered when only the name is allowed', () => {
      create({ identifierTypes: ['colegiado'], nameOnly: true });

      expect(el('#search-by')).toBeNull();
      type('garcia');
      submit().click();

      expect(searched).toEqual([{ subject: 'garcia' }]);
    });
  });

  describe('by name (FR-14)', () => {
    beforeEach(() => {
      create();
      chooseBy('name');
    });

    it('is labelled as before the query API: "Buscar por sujeto"', () => {
      expect(label()).toBe('credentialManagement.search credentialManagement.searchLabelSubject');
    });

    it('sends at least 3 characters, trimmed', () => {
      type('  garcia ');
      submit().click();

      expect(searched).toEqual([{ subject: 'garcia' }]);
    });

    it('is disabled with fewer than 3 characters and says how many are missing (AC-06)', () => {
      type('ga');

      expect(submit().disabled).toBe(true);
      expect(el('#search-hint')!.textContent).toContain('credentialManagement.issuanceSearch.missingOne');
      expect(input().getAttribute('aria-describedby')).toBe('search-hint');

      type('g');
      expect(el('#search-hint')!.textContent).toContain('credentialManagement.issuanceSearch.missingMany');

      pressEnter();
      expect(searched).toEqual([]);
    });

    it('does not count the spaces (EC-07)', () => {
      type('g a');

      expect(submit().disabled).toBe(true);
      expect(el('#search-hint')).not.toBeNull();
    });

    it('says nothing while the field is empty', () => {
      expect(el('#search-hint')).toBeNull();
    });
  });

  describe('sending (AD-3)', () => {
    it('sends nothing while the person types', () => {
      create();
      chooseBy('name');

      type('g');
      type('ga');
      type('gar');
      type('garcia');

      expect(searched).toEqual([]);
    });

    it('sends on the magnifier and on Enter', () => {
      create();
      chooseBy('name');
      type('garcia');

      submit().click();
      pressEnter();

      expect(searched).toHaveLength(2);
    });
  });

  describe('clearing', () => {
    it('empties the field and takes the search off the list when one is applied', () => {
      create({ current: { subject: 'garcia' } });

      (el('#search-clear') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(input().value).toBe('');
      expect(cleared).toBe(1);
    });

    it('only empties the field when nothing was searched yet', () => {
      create();
      type('28/');

      (el('#search-clear') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(input().value).toBe('');
      expect(cleared).toBe(0);
      expect(el('#search-clear')).toBeNull();
    });
  });

  it('shows again the search applied to the list when the section is entered again', () => {
    create({ identifierTypes: ['colegiado', 'dni'], current: { identifier_type: 'dni', identifier: '12345678Z' } });

    expect(input().value).toBe('12345678Z');
    submit().click();
    expect(searched).toEqual([{ identifier_type: 'dni', identifier: '12345678Z' }]);
  });

  it('leaves the browser no history of what is typed: no form, autocomplete off, at most 100 characters', () => {
    create();

    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(input().getAttribute('autocomplete')).toBe('off');
    expect(input().getAttribute('maxlength')).toBe('100');
  });
});

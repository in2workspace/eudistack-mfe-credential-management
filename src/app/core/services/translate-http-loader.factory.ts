import { HttpClient } from '@angular/common/http';
import { TranslateHttpLoader } from '@ngx-translate/http-loader';
import { I18N_VERSION } from '../i18n/generated/i18n-version';

/**
 * Loads `assets/i18n/{lang}.json?v=<I18N_VERSION>` (EUD-409). The identifier changes with the texts, so after a
 * deployment the browser asks for them again instead of using the copy it kept; the path stays the same, so a tab
 * open with an earlier version can still change language.
 */
export function httpTranslateLoader(http: HttpClient): TranslateHttpLoader {
  return new TranslateHttpLoader(http, 'assets/i18n/', `.json?v=${I18N_VERSION}`);
}

import { of } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { TranslateHttpLoader } from '@ngx-translate/http-loader';
import { httpTranslateLoader } from './translate-http-loader.factory';
import { I18N_VERSION } from '../i18n/generated/i18n-version';

describe('httpTranslateLoader factory', () => {
  test('should create a TranslateHttpLoader instance using the provided HttpClient', () => {
    // Arrange
    const getMock = jest.fn().mockReturnValue(of({}));
    const httpMock: Partial<HttpClient> = { get: getMock };

    // Act
    const loader = httpTranslateLoader(httpMock as HttpClient);

    // Assert
    // Ensure we returned the correct loader type
    expect(loader).toBeInstanceOf(TranslateHttpLoader);
  });

  test('EUD-409: should ask for the texts at their usual path with the build identifier', (done) => {
    // Arrange
    const responses = { en: { HELLO: 'world' } };
    const getMock = jest.fn().mockImplementation((url: string) => {
      if (url === `assets/i18n/en.json?v=${I18N_VERSION}`) return of(responses.en);
      return of({});
    });
    const httpMock: Partial<HttpClient> = { get: getMock };
    const loader = httpTranslateLoader(httpMock as HttpClient);

    // Act
    loader.getTranslation('en').subscribe((payload: any) => {
      expect(getMock).toHaveBeenCalledTimes(1);

      const firstCallArgs = getMock.mock.calls[0];
      expect(firstCallArgs[0]).toBe(`assets/i18n/en.json?v=${I18N_VERSION}`);

      expect(payload).toEqual(responses.en);

      done();
    });
  });

  test('EUD-409: the build identifier is a hash of the texts, not the package version', () => {
    expect(I18N_VERSION).toMatch(/^[0-9a-f]{16}$/);
  });
});

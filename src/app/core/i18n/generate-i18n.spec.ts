/// <reference types="node" />
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/** EUD-409: scripts/generate-i18n.mjs, run in a scratch copy of the folders it reads and writes. */
describe('generate-i18n', () => {
  const script = resolve(__dirname, '../../../../scripts/generate-i18n.mjs');
  let dir: string;

  const writeTexts = (texts: Record<string, string>) => {
    rmSync(join(dir, 'src/assets/i18n'), { recursive: true, force: true });
    mkdirSync(join(dir, 'src/assets/i18n'), { recursive: true });
    for (const [name, content] of Object.entries(texts)) {
      writeFileSync(join(dir, 'src/assets/i18n', name), content);
    }
  };
  const run = () => spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf-8' });
  const versionFile = () => join(dir, 'src/app/core/i18n/generated/i18n-version.ts');
  const version = () => /I18N_VERSION = '([0-9a-f]+)'/.exec(readFileSync(versionFile(), 'utf-8'))?.[1];

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'eud-409-'));
  });

  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('writes a build identifier of 16 hexadecimal characters and leaves the texts where they are', () => {
    writeTexts({ 'es.json': '{"a":"Hola"}', 'en.json': '{"a":"Hello"}' });

    expect(run().status).toBe(0);

    expect(version()).toMatch(/^[0-9a-f]{16}$/);
    expect(readFileSync(join(dir, 'src/assets/i18n/es.json'), 'utf-8')).toBe('{"a":"Hola"}');
    expect(existsSync(join(dir, 'build'))).toBe(false);
  });

  it('a change in any text gives a new identifier', () => {
    writeTexts({ 'es.json': '{"a":"Hola"}', 'en.json': '{"a":"Hello"}' });
    run();
    const before = version();

    writeTexts({ 'es.json': '{"a":"Hola"}', 'en.json': '{"a":"Hello","b":"New"}' });
    expect(run().status).toBe(0);

    expect(version()).not.toBe(before);
  });

  it('the same texts keep the same identifier, so the browser can reuse them', () => {
    writeTexts({ 'es.json': '{"a":"Hola"}', 'en.json': '{"a":"Hello"}' });
    run();
    const first = version();

    run();

    expect(version()).toBe(first);
  });

  it('a text file that is not valid JSON stops the build, naming it', () => {
    writeTexts({ 'es.json': '{"a":"Hola",}', 'en.json': '{"a":"Hello"}' });

    const result = run();

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('es.json is not valid JSON');
    expect(existsSync(versionFile())).toBe(false);
  });
});

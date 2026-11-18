// @vitest-environment node
//
// jsdom's global shims (TextEncoder included) break esbuild's own
// environment sanity check, so this file runs under the plain Node
// environment instead of the project-wide jsdom default.
import { describe, it, expect } from 'vitest';
import { build } from 'esbuild';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

async function rebuildBundleInMemory(): Promise<string> {
  const result = await build({
    entryPoints: [join(root, 'src', 'browser-entry.ts')],
    bundle: true,
    format: 'iife',
    globalName: 'CareerCatalystDOM',
    target: 'es2020',
    minify: false,
    platform: 'browser',
    write: false,
  });
  return result.outputFiles[0].text;
}

/**
 * Guarantees the two committed, generated artifacts (dist/browser-bundle.js
 * and the chrome-extension's copy of it) can never silently drift from
 * src/*.ts — the exact failure mode that caused the original connect/note
 * bug to be fixed in the wrong file. If someone edits src/ and forgets to
 * rebuild, or hand-edits either generated copy, this fails.
 */
describe('generated browser-bundle artifacts stay in sync with src/', () => {
  it('dist/browser-bundle.js matches a fresh rebuild from src/', async () => {
    const distPath = join(root, 'dist', 'browser-bundle.js');
    if (!existsSync(distPath)) {
      throw new Error(`${distPath} is missing — run \`npm run build\` in components/linkedin-dom-kit first.`);
    }
    const fresh = await rebuildBundleInMemory();
    expect(readFileSync(distPath, 'utf8')).toBe(fresh);
  });

  it("chrome-extension's generated copy matches a fresh rebuild from src/ (banner aside)", async () => {
    const extensionCopyPath = join(
      root,
      '..',
      'chrome-extension',
      'extension',
      'components',
      'linkedin-networking',
      'dom-kit.generated.js'
    );
    if (!existsSync(extensionCopyPath)) {
      throw new Error(
        `${extensionCopyPath} is missing — run \`npm run build\` in components/linkedin-dom-kit first.`
      );
    }
    const fresh = await rebuildBundleInMemory();
    const committed = readFileSync(extensionCopyPath, 'utf8');
    // sync-extension-copy.mjs prepends a "GENERATED FILE" banner made only
    // of comment lines — strip every leading comment line before comparing,
    // rather than searching for a substring that can also appear mid-bundle
    // (e.g. inside esbuild's own "use strict" + var declaration).
    const withoutBanner = committed.replace(/^(\/\/.*\n)+/, '');
    expect(withoutBanner).toBe(fresh);
  });
});

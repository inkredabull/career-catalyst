#!/usr/bin/env node
// Bundles src/browser-entry.ts into a single, dependency-free IIFE
// (`var CareerCatalystDOM = (function() { ... })();`) with no import/export
// statements, safe to inject into a page or splice into a template literal
// verbatim. Not minified, so it stays debuggable in the browser console and
// readable in diffs — matches this repo's existing preference (see the GAS
// webpack config) for readable generated output over minified output.
import { build } from 'esbuild';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

await build({
  entryPoints: [join(root, 'src', 'browser-entry.ts')],
  outfile: join(root, 'dist', 'browser-bundle.js'),
  bundle: true,
  format: 'iife',
  globalName: 'CareerCatalystDOM',
  target: 'es2020',
  minify: false,
  platform: 'browser',
});

console.log('[linkedin-dom-kit] Built dist/browser-bundle.js');

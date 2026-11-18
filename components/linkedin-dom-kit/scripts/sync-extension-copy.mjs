#!/usr/bin/env node
// Copies dist/browser-bundle.js verbatim into the chrome-extension's
// content-script directory. The extension has no install-time build step
// (it's loaded unpacked, straight from disk), so this generated file must
// be committed to git — never hand-edited. bundle-freshness.test.ts fails
// if this copy ever drifts from dist/browser-bundle.js.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

const bundleSource = readFileSync(join(root, 'dist', 'browser-bundle.js'), 'utf8');

const banner = `// GENERATED FILE — do not edit by hand.
// Source: components/linkedin-dom-kit/src/browser-entry.ts
// Regenerate with: npm run build --workspace=@inkredabull/career-catalyst-linkedin-dom
// (bundle-freshness.test.ts in that package fails CI/local tests if this drifts.)
`;

const destination = join(root, '..', 'chrome-extension', 'extension', 'components', 'linkedin-networking', 'dom-kit.generated.js');
writeFileSync(destination, banner + bundleSource);

console.log(`[linkedin-dom-kit] Synced browser bundle to ${destination}`);

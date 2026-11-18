import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export { connectWithNote } from './connect-with-note.js';
export type { ConnectHooks, ConnectResult } from './connect-with-note.js';
export {
  deepQ,
  findAddNote,
  pollFor,
  getDegreeBadge,
  isPendingInvite,
  isVisible,
  findExcludedRegions,
  makeScope,
  matchConnect,
  matchMore,
  makeConnectMenuFinder,
  fillTextarea,
  sleep,
} from './primitives.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Reads the esbuild-bundled, dependency-free browser snippet (built by
 * scripts/build-browser-bundle.mjs into dist/browser-bundle.js) as text,
 * for splicing into an injected script. Throws if the package hasn't been
 * built yet.
 */
export function getBrowserBundleSource(): string {
  return readFileSync(join(__dirname, '..', 'dist', 'browser-bundle.js'), 'utf8');
}

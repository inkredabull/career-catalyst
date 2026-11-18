import { getBrowserBundleSource } from '@inkredabull/career-catalyst-linkedin-dom';

/**
 * Generates a self-contained IIFE that runs inside a LinkedIn profile page.
 * Delegates the actual DOM automation to the canonical implementation in
 * @inkredabull/career-catalyst-linkedin-dom (the same code the chrome-extension's
 * content script calls directly) — see that package's connectWithNote() for
 * the click/poll/fill sequence and its degree-badge/pending-invite guards.
 *
 * Pure function — no I/O, safe to unit test.
 */
export function generateConnectScript(message: string): string {
  return `(function() {
    const LOG = msg => console.log('[CC] ' + msg);
    ${getBrowserBundleSource()}
    return CareerCatalystDOM.connectWithNote(${JSON.stringify(message)}, { onLog: LOG });
  })();`;
}

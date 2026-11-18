import { describe, it, expect } from 'vitest';
import { generateConnectScript } from '../src/scripts/connect.js';

// Shared DOM-automation behavior (degree-badge/pending guards, "Add a
// note" lookup, textarea fill, dropdown handling, etc.) is now owned by
// @inkredabull/career-catalyst-linkedin-dom and tested there — see
// components/linkedin-dom-kit/__tests__/. These assertions cover only
// what's specific to this package: splicing the shared bundle in and the
// outer IIFE's own contract.
describe('generateConnectScript', () => {
  it('embeds the message into the script', () => {
    const script = generateConnectScript('Hi Alice!');
    expect(script).toContain(JSON.stringify('Hi Alice!'));
  });

  it('escapes special characters in the message safely', () => {
    const msg = 'Hi "Bob" & <Alice>';
    const script = generateConnectScript(msg);
    expect(script).toContain(JSON.stringify(msg));
  });

  it('returns a self-invoking function wrapping the shared bundle', () => {
    const script = generateConnectScript('test');
    expect(script.trim()).toMatch(/^\(function\(\)/);
    expect(script.trim()).toMatch(/\(\);$/s);
    expect(script).toContain('CareerCatalystDOM');
  });

  it('calls connectWithNote synchronously (no .then()/await on the result)', () => {
    const script = generateConnectScript('test');
    expect(script).toContain('return CareerCatalystDOM.connectWithNote(');
    expect(script).not.toMatch(/connectWithNote\([^)]*\)\s*\.then/);
  });
});

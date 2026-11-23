/**
 * Canonical LinkedIn-profile-page DOM helpers shared by the chrome-extension
 * content script and the linkedin-automation CLI's injected scripts.
 *
 * Everything here runs inside a live LinkedIn tab (browser globals only —
 * no Node APIs). Pure/stateless where possible so it's unit-testable with
 * jsdom fixtures.
 */

export const sleep = (ms: number): Promise<void> => new Promise(r => setTimeout(r, ms));

/** `innerText` is an HTMLElement-only property; this works for any Element (SVG included). */
function textOf(el: Element): string {
  return (el as HTMLElement).innerText || el.textContent || '';
}

/**
 * Shadow-DOM-aware query, scoped to `root` (defaults to the whole document).
 * Scoping matters: a LinkedIn profile page can have other, unrelated
 * `<textarea>`s already in the DOM (hidden comment boxes, chat widgets)
 * before the invite-note modal even opens — an unscoped search can silently
 * fill the wrong one and report success. Checks `root` first, then the two
 * known LinkedIn shadow hosts (document-level, since modals aren't nested
 * inside them), then every shadow root under `root`.
 */
export function deepQ(sel: string, root: ParentNode = document): Element | null {
  let el = root.querySelector(sel);
  if (el) return el;
  for (const id of ['interop-shadowdom', 'interop-outlet']) {
    const host = document.querySelector(`[data-testid="${id}"]`) || document.getElementById(id);
    if (host?.shadowRoot) {
      el = host.shadowRoot.querySelector(sel);
      if (el) return el;
    }
  }
  for (const host of root.querySelectorAll('*')) {
    if (host.shadowRoot) {
      el = host.shadowRoot.querySelector(sel);
      if (el) return el;
    }
  }
  return null;
}

/**
 * LinkedIn's invite-note modal has rendered as a `<div role="dialog">`, but
 * also (per a live DOM capture) as a native `<dialog data-testid="dialog">`
 * with no `role` attribute at all — so this has to match on whichever of
 * those markers is present, not just role. Other, unrelated UI already open
 * on the page (e.g. a persistent messaging overlay) can also carry one of
 * these markers, and simply picking "whichever match is last in the
 * document" can land on one of those instead. Call this once, before
 * clicking anything, to snapshot what's already open; the returned finder
 * then only ever considers dialogs that didn't exist at that point — the
 * same before/after diffing `makeConnectMenuFinder` already uses for the
 * "More" dropdown, applied here to the note modal. Falls back to `document`
 * if no new dialog has appeared, which preserves plain document-wide search.
 */
const DIALOG_SELECTOR = 'dialog, [role="dialog"], [role="alertdialog"], [data-testid="dialog"]';

export function makeDialogScopeFinder(): () => ParentNode {
  const preExisting = new Set(document.querySelectorAll(DIALOG_SELECTOR));
  return function findDialogScope(): ParentNode {
    const dialogs = Array.from(document.querySelectorAll(DIALOG_SELECTOR)).filter(
      d => isVisible(d) && !preExisting.has(d)
    );
    return dialogs[dialogs.length - 1] ?? document;
  };
}

/**
 * The note field itself isn't always a `<textarea>` — LinkedIn's invite-note
 * modal has also rendered it as a contenteditable ProseMirror/tiptap rich-text
 * editor (`<div contenteditable="true" role="textbox">`), which has no
 * `<textarea>` anywhere in its markup. Checks for a real textarea first
 * since that's simpler to fill, then falls back to the contenteditable case.
 */
export function findNoteInput(scope: ParentNode = document): HTMLElement | null {
  return (deepQ('textarea', scope) ||
    deepQ('[contenteditable="true"][role="textbox"]', scope) ||
    deepQ('[contenteditable="true"]', scope)) as HTMLElement | null;
}

/**
 * Fills a contenteditable rich-text editor (e.g. ProseMirror/tiptap) by
 * simulating a paste. These editors manage their own internal document model
 * and intercept native events to update it — directly setting `textContent`
 * or `innerHTML` only changes the rendered DOM, not that internal model, so
 * it desyncs the moment the editor next re-renders (e.g. on blur or further
 * input) and the inserted text can silently vanish. Dispatching a real
 * `paste` event lets the editor's own paste handler do the insertion the way
 * it would for a real user paste. Falls back to a direct textContent/input-event
 * write for environments without full Clipboard/DataTransfer support (e.g. jsdom).
 */
function fillContentEditable(el: HTMLElement, value: string): void {
  el.focus();
  try {
    const dt = new DataTransfer();
    dt.setData('text/plain', value);
    const pasted = el.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })
    );
    if (pasted) return; // not cancelled/preventDefault'd — assume the editor handled it
  } catch {
    // DataTransfer/ClipboardEvent unavailable (e.g. jsdom) — fall through.
  }
  el.textContent = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Fills whatever `findNoteInput` returned — a real `<textarea>` or a contenteditable editor. */
export function fillNoteInput(el: HTMLElement, value: string): void {
  if (el instanceof HTMLTextAreaElement) {
    fillTextarea(el, value);
  } else {
    fillContentEditable(el, value);
  }
}

/**
 * "Add a note" has rendered as both a <button> and an <a> depending on
 * LinkedIn's current A/B test — a fix here is the whole point of this
 * package existing (see the connect-with-note.test.ts regression test).
 */
export function findAddNote(scope: ParentNode = document): Element | null {
  let btn = deepQ('button[aria-label="Add a note"]', scope) || deepQ('a[aria-label="Add a note"]', scope);
  if (btn) return btn;
  const roots: (ParentNode | ShadowRoot)[] = [
    scope,
    ...Array.from(scope.querySelectorAll('*'))
      .filter((h): h is Element & { shadowRoot: ShadowRoot } => !!h.shadowRoot)
      .map(h => h.shadowRoot),
  ];
  for (const root of roots) {
    btn = Array.from(root.querySelectorAll('button, a')).find(b =>
      textOf(b).trim().toLowerCase().includes('add a note')
    ) ?? null;
    if (btn) return btn;
  }
  return null;
}

/** Polls `fn` until it returns a truthy value or `timeoutMs` elapses. */
export async function pollFor<T>(
  fn: () => T | null | undefined,
  timeoutMs: number,
  intervalMs = 200
): Promise<T | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const result = fn();
    if (result) return result;
    await sleep(intervalMs);
  }
  return null;
}

/** "1st"/"2nd"/"3rd" degree badge renders as a short span near the profile's <h1>. */
export function getDegreeBadge(): string | null {
  const h1 = document.querySelector('h1');
  if (!h1) return null;
  let node: Element | null = h1.parentElement;
  let hops = 0;
  while (node && node !== document.body && hops < 4) {
    const span = Array.from(node.querySelectorAll('span')).find(s => {
      const t = textOf(s).trim();
      return t === '1st' || t === '2nd' || t === '3rd';
    });
    if (span) return textOf(span).trim();
    node = node.parentElement;
    hops++;
  }
  return null;
}

export function isPendingInvite(): boolean {
  return Array.from(document.querySelectorAll('button')).some(
    b => textOf(b).trim().toLowerCase() === 'pending'
  );
}

export function isVisible(el: Element): boolean {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

const RAIL_HEADINGS = ['more profiles for you', 'people you may know', 'people also viewed', 'similar profiles'];

/**
 * LinkedIn's hero/Topcard markup uses hashed CSS classes with no stable
 * selector, and nesting depth between the profile <h1> and its action
 * buttons varies by profile — a fixed ancestor-hop cap misses some layouts.
 * So instead of positively scoping to "the hero region," this takes the
 * opposite, negative-scoping approach: search the whole page, but exclude
 * the suggestion rails ("More profiles for you", "People you may know",
 * etc.) that render OTHER people's own Connect buttons on the same page.
 * Those rails are identified by their (English-only — fine for now)
 * heading text, which is far more stable than any class or component-key
 * naming.
 */
export function findExcludedRegions(): Element[] {
  const excludedRegions: Element[] = [];
  for (const el of document.querySelectorAll('h2, h3, span, div')) {
    const text = textOf(el).trim().toLowerCase();
    if (!RAIL_HEADINGS.includes(text)) continue;
    let node: Element | null = el.parentElement;
    let hops = 0;
    while (node && node !== document.body && hops < 6) {
      if (node.tagName === 'ASIDE' || node.querySelectorAll('a[href*="/in/"]').length > 1) {
        excludedRegions.push(node);
        break;
      }
      node = node.parentElement;
      hops++;
    }
  }
  return excludedRegions;
}

export function makeScope(): { inScope: (el: Element) => boolean } {
  const excludedRegions = findExcludedRegions();
  const isExcluded = (el: Element) => excludedRegions.some(region => region.contains(el));
  return { inScope: (el: Element) => isVisible(el) && !isExcluded(el) };
}

export function matchConnect(b: Element): boolean {
  const label = (b.getAttribute('aria-label') || '').toLowerCase();
  const text = textOf(b).toLowerCase().replace(/[^a-z ]/g, '').trim();
  return label.startsWith('invite ') || text === 'connect';
}

export function matchMore(b: Element): boolean {
  const label = (b.getAttribute('aria-label') || '').trim().toLowerCase();
  const text = textOf(b).trim();
  if (b.querySelector('svg[id="overflow-web-ios-small"]')) return true;
  return label === 'more' || label.startsWith('more actions') || text === '...' || text === '…' || text === '•••';
}

/**
 * LinkedIn's "More actions" dropdown has no stable role/class to target the
 * "Connect" menu item either, so instead of guessing selectors this diffs
 * the DOM before/after opening the menu and looks for whatever
 * newly-appeared (or newly-visible) element's text is exactly "Connect" —
 * still subject to the same rail exclusion. Markup-agnostic by design,
 * since selector/role assumptions are exactly what breaks when LinkedIn
 * reshuffles its markup.
 */
export function makeConnectMenuFinder(inScope: (el: Element) => boolean): () => Element | null {
  const allEls = () => Array.from(document.querySelectorAll('*'));
  const beforeEls = new Set(allEls());
  const beforeVisible = new Set(allEls().filter(isVisible));

  return function findConnectInMenu(): Element | null {
    const candidates = allEls().filter(el => {
      const isNew = !beforeEls.has(el);
      const becameVisible = !beforeVisible.has(el) && isVisible(el);
      if (!isNew && !becameVisible) return false;
      if (!inScope(el)) return false;
      const text = textOf(el)
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase()
        .replace(/[^a-z ]/g, '')
        .trim();
      if (text === 'connect') return true;
      const label = (el.getAttribute('aria-label') || '').toLowerCase();
      const href = (el.getAttribute('href') || '').toLowerCase();
      return label.startsWith('connect') || label.includes('invite') || href.includes('invite');
    });
    if (!candidates.length) return null;
    // Several nested ancestors of the item can all satisfy the text match
    // (the row div, its text span, etc.) — the one with the fewest
    // descendant elements is the tightest wrapper, closest to what a real
    // click would land on.
    candidates.sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length);
    return candidates[0];
  };
}

export function fillTextarea(ta: HTMLTextAreaElement, value: string): void {
  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
  nativeSetter.call(ta, value);
  ta.dispatchEvent(new Event('input', { bubbles: true }));
  ta.dispatchEvent(new Event('change', { bubbles: true }));
}

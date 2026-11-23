import {
  deepQ,
  fillTextarea,
  findAddNote,
  getDegreeBadge,
  isPendingInvite,
  makeConnectMenuFinder,
  makeDialogScopeFinder,
  makeScope,
  matchConnect,
  matchMore,
  pollFor,
  sleep,
} from './primitives.js';

export type ConnectResult = 'CONNECTED' | 'PENDING' | 'STARTED' | 'NO_BUTTON' | 'NO_MENU_ITEM' | 'NO_TEXTAREA';

export interface ConnectHooks {
  onLog?: (msg: string) => void;
  /** Fired for a non-fatal-but-notable outcome the caller may want to surface (e.g. an alert()). */
  onError?: (code: ConnectResult) => void;
}

/**
 * Finds the Connect button (direct, or via the "More actions" dropdown),
 * clicks it, waits for the invitation modal, clicks "Add a note", and
 * fills the textarea with `message`.
 *
 * Bails early with 'CONNECTED' if the profile is already a 1st-degree
 * connection, or 'PENDING' if an invite is already pending — no point
 * sending another invite to someone you can already message, or re-sending
 * one that's already out.
 *
 * Deliberately NOT an `async function`: callers that inject this as a
 * fire-and-forget script (AppleScript's "execute javascript" does not
 * await a returned Promise) need the string value itself, synchronously —
 * wrapping this in `async` would silently turn every return into an
 * unawaited Promise and break that contract. Returns 'STARTED' the moment
 * the async click/poll/fill sequence is under way; callers that need the
 * final outcome should rely on `onError`/`onLog`, not the return value,
 * since that sequence keeps running after this returns.
 */
export function connectWithNote(message: string, hooks: ConnectHooks = {}): ConnectResult {
  const LOG = (msg: string) => hooks.onLog?.(msg);
  LOG('Connect flow started. Message: ' + message.slice(0, 40) + '…');

  const degreeBadge = getDegreeBadge();
  if (degreeBadge === '1st') {
    LOG('Skipping — already a 1st-degree connection');
    hooks.onError?.('CONNECTED');
    return 'CONNECTED';
  }

  if (isPendingInvite()) {
    LOG('Skipping — already pending');
    hooks.onError?.('PENDING');
    return 'PENDING';
  }

  // Kick off the click/poll/fill sequence without awaiting it so this
  // function can return 'STARTED' immediately — matches the contract
  // expected by callers that inject this as a fire-and-forget script.
  void runConnectSequence(message, hooks);

  return 'STARTED';
}

async function runConnectSequence(message: string, hooks: ConnectHooks): Promise<void> {
  const LOG = (msg: string) => hooks.onLog?.(msg);
  const { inScope } = makeScope();
  // Snapshot before any clicking, so the note modal is identified by "appeared after this
  // point" rather than "last [role=dialog] on the page" — a persistent LinkedIn UI element
  // (e.g. the messaging overlay) can also carry that role and would otherwise be mistaken
  // for the modal we're waiting on.
  const findDialogScope = makeDialogScopeFinder();

  const directConnect = Array.from(document.querySelectorAll('button, a')).find(
    b => inScope(b) && matchConnect(b)
  );

  if (directConnect) {
    (directConnect as HTMLElement).click();
    await sleep(3000);
  } else {
    const moreBtn = Array.from(document.querySelectorAll('button')).find(b => inScope(b) && matchMore(b));
    if (!moreBtn) {
      LOG('ERROR: no Connect or More button found');
      hooks.onError?.('NO_BUTTON');
      return;
    }

    const findConnectInMenu = makeConnectMenuFinder(inScope);
    (moreBtn as HTMLElement).click();

    LOG('Polling for the More dropdown to open (up to 5s)');
    const conn = await pollFor(findConnectInMenu, 5000);
    if (!conn) {
      LOG('ERROR: Connect not found in dropdown');
      hooks.onError?.('NO_MENU_ITEM');
      return;
    }
    (conn as HTMLElement).click();
    await sleep(1000);
  }

  LOG('Polling for "Add a note" (up to 10s)');
  // Scope each lookup to whichever dialog is active *at that moment*, not the whole page — a
  // profile page can already have other, unrelated <textarea>s in the DOM (hidden comment boxes,
  // chat widgets) before any modal opens, so an unscoped search can silently fill the wrong one.
  // Re-resolving fresh each time (rather than reusing one scope captured before the "Add a note"
  // click) matters too: LinkedIn sometimes replaces the whole dialog element with a new one for
  // the note step rather than mutating it in place, which would leave a captured-once scope
  // pointing at a stale, already-removed node.
  const addNote = await pollFor(() => findAddNote(findDialogScope()), 10000);
  if (addNote) {
    (addNote as HTMLElement).click();
    await pollFor(() => deepQ('textarea', findDialogScope()), 5000);
  }

  // A single one-shot lookup here was too brittle: on flows where the note
  // box is already expanded in the invite modal (no separate "Add a note"
  // button ever appears, so the poll above always exhausts its full 10s),
  // LinkedIn can still be slow enough to not have rendered the textarea the
  // instant that poll gives up — this gives it another window to show up
  // rather than failing on a single mistimed check.
  LOG('Polling for the textarea itself (up to 8s)');
  const ta = (await pollFor(
    () => deepQ('textarea', findDialogScope()),
    8000
  )) as HTMLTextAreaElement | null;
  if (ta) {
    fillTextarea(ta, message);
    LOG('Textarea filled');
  } else {
    LOG('ERROR: no textarea — modal may not have opened');
    hooks.onError?.('NO_TEXTAREA');
  }
}

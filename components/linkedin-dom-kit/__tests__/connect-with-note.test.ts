import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { connectWithNote } from '../src/connect-with-note.js';

beforeEach(() => {
  document.body.innerHTML = '';
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('connectWithNote', () => {
  it('returns CONNECTED synchronously and does not click anything for a 1st-degree profile', async () => {
    document.body.innerHTML = `
      <div>
        <h1>Jane Doe</h1><span>1st</span>
        <button aria-label="Invite Jane Doe to connect">Connect</button>
      </div>
    `;
    const clicked = vi.fn();
    document.querySelector('button')!.addEventListener('click', clicked);

    const result = connectWithNote('hi there');
    expect(result).toBe('CONNECTED');
    expect(clicked).not.toHaveBeenCalled();
  });

  it('returns PENDING synchronously for an already-pending invite', () => {
    document.body.innerHTML = `<h1>Jane Doe</h1><button>Pending</button>`;
    const result = connectWithNote('hi there');
    expect(result).toBe('PENDING');
  });

  it('returns STARTED and, via the direct Connect button, opens the note modal and fills it', async () => {
    document.body.innerHTML = `
      <h1>Jane Doe</h1>
      <button aria-label="Invite Jane Doe to connect">Connect</button>
    `;
    const connectBtn = document.querySelector('button')!;
    connectBtn.addEventListener('click', () => {
      // Simulate LinkedIn's invitation modal appearing after Connect is clicked.
      const addNote = document.createElement('a');
      addNote.textContent = 'Add a note';
      addNote.addEventListener('click', () => {
        document.body.insertAdjacentHTML('beforeend', '<textarea></textarea>');
      });
      document.body.appendChild(addNote);
    });

    const logs: string[] = [];
    const result = connectWithNote('Great to meet you!', { onLog: m => logs.push(m) });
    expect(result).toBe('STARTED');

    // Flush the 3s post-click sleep + the "Add a note" / textarea polling.
    await vi.advanceTimersByTimeAsync(15000);

    const ta = document.querySelector('textarea') as HTMLTextAreaElement | null;
    expect(ta).not.toBeNull();
    expect(ta?.value).toBe('Great to meet you!');
  });

  it('fills the modal\'s own textarea, not an unrelated one already on the page', async () => {
    document.body.innerHTML = `
      <textarea id="unrelated-comment-box"></textarea>
      <h1>Jane Doe</h1>
      <button aria-label="Invite Jane Doe to connect">Connect</button>
    `;
    const connectBtn = document.querySelector('button[aria-label="Invite Jane Doe to connect"]')!;
    connectBtn.addEventListener('click', () => {
      // Simulate LinkedIn's invitation modal appearing with the note textarea already visible —
      // no separate "Add a note" click needed, as some of LinkedIn's own flows behave.
      document.body.insertAdjacentHTML(
        'beforeend',
        '<div role="dialog"><textarea id="note-textarea"></textarea></div>'
      );
    });

    const result = connectWithNote('Great to meet you!');
    expect(result).toBe('STARTED');

    await vi.advanceTimersByTimeAsync(15000);

    const unrelated = document.getElementById('unrelated-comment-box') as HTMLTextAreaElement;
    const modalTextarea = document.getElementById('note-textarea') as HTMLTextAreaElement;
    expect(unrelated.value).toBe('');
    expect(modalTextarea.value).toBe('Great to meet you!');
  });

  it('fills the textarea after the "Add a note" click swaps in a brand-new dialog element', async () => {
    document.body.innerHTML = `
      <h1>Jane Doe</h1>
      <button aria-label="Invite Jane Doe to connect">Connect</button>
    `;
    const connectBtn = document.querySelector('button[aria-label="Invite Jane Doe to connect"]')!;
    connectBtn.addEventListener('click', () => {
      // First dialog: just the "Add a note" / "Send without a note" choice, no textarea yet.
      // The "Add a note" button's own click handler is wired up here too (not after some delay),
      // so there's no race between the test attaching it and runConnectSequence's poll firing it.
      document.body.insertAdjacentHTML(
        'beforeend',
        '<div role="dialog" id="choice-dialog"><button aria-label="Add a note">Add a note</button></div>'
      );
      document.querySelector('button[aria-label="Add a note"]')!.addEventListener('click', () => {
        // LinkedIn replaces the first dialog outright with a second, distinct dialog element
        // containing the textarea — not a mutation of the same node.
        document.getElementById('choice-dialog')!.remove();
        document.body.insertAdjacentHTML(
          'beforeend',
          '<div role="dialog" id="note-dialog"><textarea id="note-textarea"></textarea></div>'
        );
      });
    });

    const result = connectWithNote('Great to meet you!');
    expect(result).toBe('STARTED');

    await vi.advanceTimersByTimeAsync(20000);

    const modalTextarea = document.getElementById('note-textarea') as HTMLTextAreaElement | null;
    expect(modalTextarea).not.toBeNull();
    expect(modalTextarea?.value).toBe('Great to meet you!');
  });

  it('ignores a pre-existing role="dialog" element (e.g. a messaging overlay) already open on the page', async () => {
    document.body.innerHTML = `
      <div role="dialog" id="messaging-overlay"><textarea id="chat-box"></textarea></div>
      <h1>Jane Doe</h1>
      <button aria-label="Invite Jane Doe to connect">Connect</button>
    `;
    const connectBtn = document.querySelector('button[aria-label="Invite Jane Doe to connect"]')!;
    connectBtn.addEventListener('click', () => {
      document.body.insertAdjacentHTML(
        'beforeend',
        '<div role="dialog" id="note-dialog"><textarea id="note-textarea"></textarea></div>'
      );
    });

    const result = connectWithNote('Great to meet you!');
    expect(result).toBe('STARTED');

    await vi.advanceTimersByTimeAsync(15000);

    const chatBox = document.getElementById('chat-box') as HTMLTextAreaElement;
    const modalTextarea = document.getElementById('note-textarea') as HTMLTextAreaElement;
    expect(chatBox.value).toBe('');
    expect(modalTextarea.value).toBe('Great to meet you!');
  });

  it('fills the textarea even when the modal (with no separate "Add a note" button) renders slowly', async () => {
    document.body.innerHTML = `
      <h1>Jane Doe</h1>
      <button aria-label="Invite Jane Doe to connect">Connect</button>
    `;
    const connectBtn = document.querySelector('button[aria-label="Invite Jane Doe to connect"]')!;
    connectBtn.addEventListener('click', () => {
      // Slow-rendering LinkedIn flow: no "Add a note" button ever appears (the note box is
      // already expanded by default), and the dialog itself only shows up well after the
      // "Add a note" poll (10s) would already have given up — proving the final textarea
      // lookup needs its own poll window, not a single point-in-time check.
      setTimeout(() => {
        document.body.insertAdjacentHTML(
          'beforeend',
          '<div role="dialog" id="note-dialog"><textarea id="note-textarea"></textarea></div>'
        );
      }, 15000);
    });

    const result = connectWithNote('Great to meet you!');
    expect(result).toBe('STARTED');

    await vi.advanceTimersByTimeAsync(25000);

    const modalTextarea = document.getElementById('note-textarea') as HTMLTextAreaElement | null;
    expect(modalTextarea).not.toBeNull();
    expect(modalTextarea?.value).toBe('Great to meet you!');
  });

  it('fills a contenteditable rich-text note editor inside a native <dialog> (no role attribute, no <textarea>)', async () => {
    // Mirrors a live LinkedIn DOM capture: the invite modal is a native
    // <dialog data-testid="dialog"> with no role attribute at all, and the
    // note field is a ProseMirror/tiptap contenteditable div, not a
    // <textarea> — both the old role="dialog" scoping and the old
    // deepQ('textarea', ...) lookup would silently find nothing here.
    document.body.innerHTML = `
      <h1>Jane Doe</h1>
      <button aria-label="Invite Jane Doe to connect">Connect</button>
    `;
    const connectBtn = document.querySelector('button[aria-label="Invite Jane Doe to connect"]')!;
    connectBtn.addEventListener('click', () => {
      document.body.insertAdjacentHTML(
        'beforeend',
        `<dialog data-testid="dialog" open>
           <div contenteditable="true" role="textbox" id="note-editor"></div>
         </dialog>`
      );
    });

    const result = connectWithNote('Great to meet you!');
    expect(result).toBe('STARTED');

    await vi.advanceTimersByTimeAsync(25000);

    const editor = document.getElementById('note-editor')!;
    expect(editor.textContent).toBe('Great to meet you!');
  });

  it('reports NO_BUTTON via onError when neither Connect nor More can be found', async () => {
    document.body.innerHTML = `<h1>Jane Doe</h1>`;
    const onError = vi.fn();
    connectWithNote('hi', { onError });
    await vi.advanceTimersByTimeAsync(1000);
    expect(onError).toHaveBeenCalledWith('NO_BUTTON');
  });
});

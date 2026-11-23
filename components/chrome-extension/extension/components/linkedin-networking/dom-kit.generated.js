// GENERATED FILE — do not edit by hand.
// Source: components/linkedin-dom-kit/src/browser-entry.ts
// Regenerate with: npm run build --workspace=@inkredabull/career-catalyst-linkedin-dom
// (bundle-freshness.test.ts in that package fails CI/local tests if this drifts.)
"use strict";
var CareerCatalystDOM = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/browser-entry.ts
  var browser_entry_exports = {};
  __export(browser_entry_exports, {
    connectWithNote: () => connectWithNote,
    deepQ: () => deepQ,
    fillNoteInput: () => fillNoteInput,
    fillTextarea: () => fillTextarea,
    findAddNote: () => findAddNote,
    findExcludedRegions: () => findExcludedRegions,
    findNoteInput: () => findNoteInput,
    getDegreeBadge: () => getDegreeBadge,
    isPendingInvite: () => isPendingInvite,
    isVisible: () => isVisible,
    makeConnectMenuFinder: () => makeConnectMenuFinder,
    makeDialogScopeFinder: () => makeDialogScopeFinder,
    makeScope: () => makeScope,
    matchConnect: () => matchConnect,
    matchMore: () => matchMore,
    pollFor: () => pollFor,
    sleep: () => sleep
  });

  // src/primitives.ts
  var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function textOf(el) {
    return el.innerText || el.textContent || "";
  }
  function deepQ(sel, root = document) {
    let el = root.querySelector(sel);
    if (el) return el;
    for (const id of ["interop-shadowdom", "interop-outlet"]) {
      const host = document.querySelector(`[data-testid="${id}"]`) || document.getElementById(id);
      if (host?.shadowRoot) {
        el = host.shadowRoot.querySelector(sel);
        if (el) return el;
      }
    }
    for (const host of root.querySelectorAll("*")) {
      if (host.shadowRoot) {
        el = host.shadowRoot.querySelector(sel);
        if (el) return el;
      }
    }
    return null;
  }
  var DIALOG_SELECTOR = 'dialog, [role="dialog"], [role="alertdialog"], [data-testid="dialog"]';
  function makeDialogScopeFinder() {
    const preExisting = new Set(document.querySelectorAll(DIALOG_SELECTOR));
    return function findDialogScope() {
      const dialogs = Array.from(document.querySelectorAll(DIALOG_SELECTOR)).filter(
        (d) => isVisible(d) && !preExisting.has(d)
      );
      return dialogs[dialogs.length - 1] ?? document;
    };
  }
  function findNoteInput(scope = document) {
    return deepQ("textarea", scope) || deepQ('[contenteditable="true"][role="textbox"]', scope) || deepQ('[contenteditable="true"]', scope);
  }
  function fillContentEditable(el, value) {
    el.focus();
    try {
      const dt = new DataTransfer();
      dt.setData("text/plain", value);
      const pasted = el.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })
      );
      if (pasted) return;
    } catch {
    }
    el.textContent = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function fillNoteInput(el, value) {
    if (el instanceof HTMLTextAreaElement) {
      fillTextarea(el, value);
    } else {
      fillContentEditable(el, value);
    }
  }
  function findAddNote(scope = document) {
    let btn = deepQ('button[aria-label="Add a note"]', scope) || deepQ('a[aria-label="Add a note"]', scope);
    if (btn) return btn;
    const roots = [
      scope,
      ...Array.from(scope.querySelectorAll("*")).filter((h) => !!h.shadowRoot).map((h) => h.shadowRoot)
    ];
    for (const root of roots) {
      btn = Array.from(root.querySelectorAll("button, a")).find(
        (b) => textOf(b).trim().toLowerCase().includes("add a note")
      ) ?? null;
      if (btn) return btn;
    }
    return null;
  }
  async function pollFor(fn, timeoutMs, intervalMs = 200) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const result = fn();
      if (result) return result;
      await sleep(intervalMs);
    }
    return null;
  }
  function getDegreeBadge() {
    const h1 = document.querySelector("h1");
    if (!h1) return null;
    let node = h1.parentElement;
    let hops = 0;
    while (node && node !== document.body && hops < 4) {
      const span = Array.from(node.querySelectorAll("span")).find((s) => {
        const t = textOf(s).trim();
        return t === "1st" || t === "2nd" || t === "3rd";
      });
      if (span) return textOf(span).trim();
      node = node.parentElement;
      hops++;
    }
    return null;
  }
  function isPendingInvite() {
    return Array.from(document.querySelectorAll("button")).some(
      (b) => textOf(b).trim().toLowerCase() === "pending"
    );
  }
  function isVisible(el) {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  var RAIL_HEADINGS = ["more profiles for you", "people you may know", "people also viewed", "similar profiles"];
  function findExcludedRegions() {
    const excludedRegions = [];
    for (const el of document.querySelectorAll("h2, h3, span, div")) {
      const text = textOf(el).trim().toLowerCase();
      if (!RAIL_HEADINGS.includes(text)) continue;
      let node = el.parentElement;
      let hops = 0;
      while (node && node !== document.body && hops < 6) {
        if (node.tagName === "ASIDE" || node.querySelectorAll('a[href*="/in/"]').length > 1) {
          excludedRegions.push(node);
          break;
        }
        node = node.parentElement;
        hops++;
      }
    }
    return excludedRegions;
  }
  function makeScope() {
    const excludedRegions = findExcludedRegions();
    const isExcluded = (el) => excludedRegions.some((region) => region.contains(el));
    return { inScope: (el) => isVisible(el) && !isExcluded(el) };
  }
  function matchConnect(b) {
    const label = (b.getAttribute("aria-label") || "").toLowerCase();
    const text = textOf(b).toLowerCase().replace(/[^a-z ]/g, "").trim();
    return label.startsWith("invite ") || text === "connect";
  }
  function matchMore(b) {
    const label = (b.getAttribute("aria-label") || "").trim().toLowerCase();
    const text = textOf(b).trim();
    if (b.querySelector('svg[id="overflow-web-ios-small"]')) return true;
    return label === "more" || label.startsWith("more actions") || text === "..." || text === "\u2026" || text === "\u2022\u2022\u2022";
  }
  function makeConnectMenuFinder(inScope) {
    const allEls = () => Array.from(document.querySelectorAll("*"));
    const beforeEls = new Set(allEls());
    const beforeVisible = new Set(allEls().filter(isVisible));
    return function findConnectInMenu() {
      const candidates = allEls().filter((el) => {
        const isNew = !beforeEls.has(el);
        const becameVisible = !beforeVisible.has(el) && isVisible(el);
        if (!isNew && !becameVisible) return false;
        if (!inScope(el)) return false;
        const text = textOf(el).replace(/\s+/g, " ").trim().toLowerCase().replace(/[^a-z ]/g, "").trim();
        if (text === "connect") return true;
        const label = (el.getAttribute("aria-label") || "").toLowerCase();
        const href = (el.getAttribute("href") || "").toLowerCase();
        return label.startsWith("connect") || label.includes("invite") || href.includes("invite");
      });
      if (!candidates.length) return null;
      candidates.sort((a, b) => a.querySelectorAll("*").length - b.querySelectorAll("*").length);
      return candidates[0];
    };
  }
  function fillTextarea(ta, value) {
    const nativeSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    nativeSetter.call(ta, value);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    ta.dispatchEvent(new Event("change", { bubbles: true }));
  }

  // src/connect-with-note.ts
  function connectWithNote(message, hooks = {}) {
    const LOG = (msg) => hooks.onLog?.(msg);
    LOG("Connect flow started. Message: " + message.slice(0, 40) + "\u2026");
    const degreeBadge = getDegreeBadge();
    if (degreeBadge === "1st") {
      LOG("Skipping \u2014 already a 1st-degree connection");
      hooks.onError?.("CONNECTED");
      return "CONNECTED";
    }
    if (isPendingInvite()) {
      LOG("Skipping \u2014 already pending");
      hooks.onError?.("PENDING");
      return "PENDING";
    }
    void runConnectSequence(message, hooks);
    return "STARTED";
  }
  async function runConnectSequence(message, hooks) {
    const LOG = (msg) => hooks.onLog?.(msg);
    const { inScope } = makeScope();
    const findDialogScope = makeDialogScopeFinder();
    const directConnect = Array.from(document.querySelectorAll("button, a")).find(
      (b) => inScope(b) && matchConnect(b)
    );
    if (directConnect) {
      directConnect.click();
      await sleep(3e3);
    } else {
      const moreBtn = Array.from(document.querySelectorAll("button")).find((b) => inScope(b) && matchMore(b));
      if (!moreBtn) {
        LOG("ERROR: no Connect or More button found");
        hooks.onError?.("NO_BUTTON");
        return;
      }
      const findConnectInMenu = makeConnectMenuFinder(inScope);
      moreBtn.click();
      LOG("Polling for the More dropdown to open (up to 5s)");
      const conn = await pollFor(findConnectInMenu, 5e3);
      if (!conn) {
        LOG("ERROR: Connect not found in dropdown");
        hooks.onError?.("NO_MENU_ITEM");
        return;
      }
      conn.click();
      await sleep(1e3);
    }
    LOG('Polling for "Add a note" (up to 10s)');
    const addNote = await pollFor(() => findAddNote(findDialogScope()), 1e4);
    if (addNote) {
      addNote.click();
      await pollFor(() => findNoteInput(findDialogScope()), 5e3);
    }
    LOG("Polling for the note input itself (up to 8s)");
    const input = await pollFor(() => findNoteInput(findDialogScope()), 8e3);
    if (input) {
      fillNoteInput(input, message);
      LOG("Note input filled");
    } else {
      LOG("ERROR: no note input \u2014 modal may not have opened");
      hooks.onError?.("NO_TEXTAREA");
    }
  }
  return __toCommonJS(browser_entry_exports);
})();

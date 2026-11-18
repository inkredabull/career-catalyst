import { describe, it, expect, beforeEach } from 'vitest';
import {
  deepQ,
  findAddNote,
  getDegreeBadge,
  isPendingInvite,
  makeScope,
  makeConnectMenuFinder,
  matchConnect,
  matchMore,
  fillTextarea,
  pollFor,
} from '../src/primitives.js';

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('deepQ', () => {
  it('finds an element in the light DOM', () => {
    document.body.innerHTML = '<div id="target">hi</div>';
    expect(deepQ('#target')).not.toBeNull();
  });

  it('finds an element nested inside a shadow root', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<span id="in-shadow">hi</span>';
    expect(deepQ('#in-shadow')).not.toBeNull();
  });
});

describe('findAddNote — regression for the button-vs-anchor LinkedIn A/B test', () => {
  it('finds it when rendered as a <button aria-label="Add a note">', () => {
    document.body.innerHTML = '<button aria-label="Add a note">Add a note</button>';
    expect(findAddNote()).not.toBeNull();
  });

  it('finds it when rendered as a bare <a> with no aria-label (the regression case)', () => {
    document.body.innerHTML = '<a href="/in/someone/"><span><span>Add a note</span></span></a>';
    const found = findAddNote();
    expect(found).not.toBeNull();
    expect(found?.tagName).toBe('A');
  });

  it('does not match "Send without a note"', () => {
    document.body.innerHTML = '<button>Send without a note</button>';
    expect(findAddNote()).toBeNull();
  });
});

describe('getDegreeBadge', () => {
  it('reads the degree badge near the profile h1', () => {
    document.body.innerHTML = '<div><h1>Jane Doe</h1><span>1st</span></div>';
    expect(getDegreeBadge()).toBe('1st');
  });

  it('returns null when no badge is present', () => {
    document.body.innerHTML = '<div><h1>Jane Doe</h1></div>';
    expect(getDegreeBadge()).toBeNull();
  });
});

describe('isPendingInvite', () => {
  it('detects a Pending button', () => {
    document.body.innerHTML = '<button>Pending</button>';
    expect(isPendingInvite()).toBe(true);
  });

  it('is false with no Pending button', () => {
    document.body.innerHTML = '<button>Connect</button>';
    expect(isPendingInvite()).toBe(false);
  });
});

describe('rail exclusion scoping', () => {
  it('excludes a Connect button under a "People you may know" rail heading', () => {
    document.body.innerHTML = `
      <button aria-label="Invite Jane Doe to connect">Connect</button>
      <aside>
        <h2>People you may know</h2>
        <a href="/in/decoy1/">Decoy One</a>
        <a href="/in/decoy2/">Decoy Two</a>
        <button>Connect</button>
      </aside>
    `;
    const { inScope } = makeScope();
    const buttons = Array.from(document.querySelectorAll('button')).filter(matchConnect);
    const scoped = buttons.filter(inScope);
    expect(buttons.length).toBe(2);
    expect(scoped.length).toBe(1);
    expect(scoped[0].getAttribute('aria-label')).toContain('Jane Doe');
  });
});

describe('matchConnect / matchMore', () => {
  it('matches a Connect button by text', () => {
    const el = document.createElement('button');
    el.textContent = 'Connect';
    expect(matchConnect(el)).toBe(true);
  });

  it('matches an Invite-* aria-label', () => {
    const el = document.createElement('button');
    el.setAttribute('aria-label', 'Invite Jane Doe to connect');
    expect(matchConnect(el)).toBe(true);
  });

  it('matches a More button via the overflow icon', () => {
    const el = document.createElement('button');
    el.innerHTML = '<svg id="overflow-web-ios-small"></svg>';
    expect(matchMore(el)).toBe(true);
  });
});

describe('makeConnectMenuFinder — diff-based dropdown lookup', () => {
  it('picks the tightest newly-visible wrapper whose text is exactly Connect', () => {
    document.body.innerHTML = '<div id="menu-root"></div>';
    const { inScope } = makeScope();
    const findConnectInMenu = makeConnectMenuFinder(inScope);

    // Simulate the dropdown opening after the "before" snapshot was taken.
    const root = document.getElementById('menu-root')!;
    root.innerHTML = `
      <div class="menu-item-row">
        <span class="icon"></span>
        <span class="label">Connect</span>
      </div>
    `;
    Object.defineProperty(root.querySelector('.menu-item-row')!, 'getBoundingClientRect', {
      value: () => ({ width: 100, height: 20 }),
    });
    Object.defineProperty(root.querySelector('.label')!, 'getBoundingClientRect', {
      value: () => ({ width: 60, height: 20 }),
    });

    const found = findConnectInMenu();
    expect(found).not.toBeNull();
    expect(found?.className).toBe('label');
  });
});

describe('fillTextarea', () => {
  it('sets the value via the native setter and dispatches input/change', () => {
    document.body.innerHTML = '<textarea></textarea>';
    const ta = document.querySelector('textarea')!;
    let inputFired = false;
    let changeFired = false;
    ta.addEventListener('input', () => (inputFired = true));
    ta.addEventListener('change', () => (changeFired = true));

    fillTextarea(ta, 'Hello there');

    expect(ta.value).toBe('Hello there');
    expect(inputFired).toBe(true);
    expect(changeFired).toBe(true);
  });
});

describe('pollFor', () => {
  it('resolves as soon as the predicate returns truthy', async () => {
    let calls = 0;
    const result = await pollFor(() => (++calls >= 3 ? 'done' : null), 1000, 1);
    expect(result).toBe('done');
    expect(calls).toBe(3);
  });

  it('resolves null after the timeout if the predicate never succeeds', async () => {
    const result = await pollFor(() => null, 20, 5);
    expect(result).toBeNull();
  });
});

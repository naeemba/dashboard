import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStatusError } from '../src/renderer/errors/status-error';

// Here and not beside the stylesheet: a renderer test may not read a file, and vitest empties a .css import.
const styles = readFileSync('src/renderer/app/chrome.css', 'utf8');

// No DOM here, so the span is a stand-in with only what the status bar sets on it.
function fakeSpan() {
  const classes = new Set();
  return {
    className: '',
    textContent: '',
    addEventListener: () => {},
    classList: {
      contains: (name) => classes.has(name),
      toggle: (name, isOn) => { if (isOn) classes.add(name); else classes.delete(name); },
    },
  };
}

describe("the status bar's dot", () => {
  let status;
  const isPlain = () => status.element.classList.contains('plain');
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('document', { createElement: fakeSpan, hasFocus: () => true });
    vi.stubGlobal('window', { addEventListener: () => {} });
    status = createStatusError({ writeLog: () => {}, notify: () => {}, onFailure: () => {} }, () => false);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('is red by default and muted on a plain line', () => {
    expect(styles).toMatch(/:is\(\.needs-notice, \.error:not\(:empty\)\)::before \{[^}]*background: var\(--red\);/);
    expect(styles).toMatch(/\.error\.plain::before \{\s*background: var\(--muted\);/);
  });

  it('is red for an error', () => {
    status.show('board', 'Board not saved: EACCES');
    expect(isPlain()).toBe(false);
  });

  it.each([
    ['a notice', {}],
    ['a standing line', { stays: true }],
    ['a held line', { held: true }],
  ])('is not red for %s', (_line, options) => {
    status.notice('update', 'Downloading 3.0.1', options);
    expect(status.element.textContent).toBe('Downloading 3.0.1');
    expect(isPlain()).toBe(true);
  });

  it('stays red while a standing line waits under an error, and not once that line is shown', () => {
    status.show('board', 'Board not saved: EACCES');
    status.notice('update', '3.0.1 is out', { stays: true });
    expect(isPlain()).toBe(false);
    status.show('board', '');
    expect(status.element.textContent).toBe('3.0.1 is out');
    expect(isPlain()).toBe(true);
  });
});

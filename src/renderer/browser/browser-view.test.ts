import { afterEach, expect, it, vi } from 'vitest';
import type { BrowserOptions } from './browser-view';

const ignored = () => undefined;

type FakeElement = { tag: string; tabIndex: number };

afterEach(() => { vi.unstubAllGlobals(); });

it('keeps back, forward and reload out of the Tab order', async () => {
  const created: FakeElement[] = [];
  // No DOM here, so the elements are stand-ins with only what the view uses.
  const fakeElement = (tag: string) => {
    const element = {
      tag, tabIndex: 0, title: '', classList: { toggle: ignored },
      append: ignored, appendChild: ignored, replaceChildren: ignored, setAttribute: ignored, addEventListener: ignored,
      cloneNode: () => fakeElement(tag),
    };
    created.push(element);
    return element;
  };
  class FakeObserver { observe = ignored; }
  vi.stubGlobal('window', { addEventListener: ignored });
  vi.stubGlobal('document', {
    createElement: fakeElement, createElementNS: (_space: string, tag: string) => fakeElement(tag),
    body: fakeElement('body'), activeElement: null,
  });
  vi.stubGlobal('ResizeObserver', FakeObserver);
  vi.stubGlobal('MutationObserver', FakeObserver);
  // Imported here: the module watches the body as it loads.
  const { createBrowserView } = await import('./browser-view');

  createBrowserView({
    bridge: { readBrowser: () => new Promise(ignored) } as unknown as BrowserOptions['bridge'],
    projectPath: '/shop', onError: ignored, onNotice: ignored, onChanged: ignored, binding: () => '',
  });

  const buttons = created.filter((element) => element.tag === 'button');
  expect(buttons.map((button) => button.tabIndex)).toEqual([-1, -1, -1]);
});

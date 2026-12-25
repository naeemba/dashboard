import { afterEach, expect, it, vi } from 'vitest';
import { bringIntoView } from './bring-into-view';

afterEach(() => { vi.unstubAllGlobals(); });

it('scrolls at once in the order given, and one more time after the layout', () => {
  let laidOut = (): void => undefined;
  const observe = vi.fn();
  const disconnect = vi.fn();
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { laidOut = callback; }
    observe = observe;
    disconnect = disconnect;
  });
  const scrolled: string[] = [];
  const element = (name: string): Element => ({ scrollIntoView: () => { scrolled.push(name); } }) as unknown as Element;
  const card = element('card');

  bringIntoView(element('section'), card);
  expect(scrolled).toEqual(['section', 'card']);
  expect(observe).toHaveBeenCalledExactlyOnceWith(card);

  laidOut();
  expect(scrolled).toEqual(['section', 'card', 'section', 'card']);
  expect(disconnect).toHaveBeenCalledOnce();
});

it('does nothing with no element, as on a board with no card selected', () => {
  vi.stubGlobal('ResizeObserver', class { constructor() { throw new Error('observed nothing'); } });
  expect(() => bringIntoView()).not.toThrow();
});

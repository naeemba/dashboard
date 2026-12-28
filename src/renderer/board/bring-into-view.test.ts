import { afterEach, expect, it, vi } from 'vitest';
import { bringIntoView, showSelection } from './bring-into-view';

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

it('brings in the column of an empty selection, and the card with its column', () => {
  vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); disconnect = vi.fn(); });
  const scrolled: string[] = [];
  const element = (name: string): Element => ({ scrollIntoView: () => { scrolled.push(name); } }) as unknown as Element;
  const board = (cards: readonly Element[]): Element => ({
    querySelectorAll: (selector: string) => (selector === '.board-column' ? [element('Todo'), element('Doing')] : cards),
  }) as unknown as Element;

  showSelection(board([]), 1, '.selected');
  expect(scrolled).toEqual(['Doing']);

  showSelection(board([element('card')]), 0, '.selected');
  expect(scrolled).toEqual(['Doing', 'Todo', 'card']);
});

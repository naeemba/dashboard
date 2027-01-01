import { afterEach, expect, it, vi } from 'vitest';
import { addDrawerEdge } from './drawer-edge';

const ignored = () => undefined;
const BORDERS = 2;

afterEach(() => { vi.unstubAllGlobals(); });

it('steps the bordered panel wider and back to the width it started at', () => {
  const stored = new Map<string, string>();
  let width = 0;
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
  vi.stubGlobal('requestAnimationFrame', ignored);
  // No DOM here: the panel is as wide as the CSS variable says, its borders inside that width.
  vi.stubGlobal('document', {
    createElement: () => ({ addEventListener: ignored }),
    documentElement: { style: { setProperty: (_property: string, value: string) => { width = Number(/\d+/.exec(value)?.[0]); } } },
  });
  const panel = { append: ignored, get offsetWidth() { return width; }, get clientWidth() { return width - BORDERS; } };
  const step = addDrawerEdge(
    { parentElement: { clientWidth: 1600 } } as HTMLElement, panel as unknown as HTMLElement, ignored,
  );

  expect(width).toBe(380);
  step(1);
  expect(width).toBe(420);
  step(-1);
  expect(width).toBe(380);
  expect(stored.get('drawer-width')).toBe('380');
});

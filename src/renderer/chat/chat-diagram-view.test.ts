import { expect, it, vi } from 'vitest';
import { drawing } from './chat-diagram-view';

const library = vi.hoisted(() => ({ loaded: false }));
vi.mock('pele', async (importActual) => {
  library.loaded = true;
  return importActual();
});

it('loads the library only once a diagram is drawn', async () => {
  expect(library.loaded).toBe(false);
  const result = await drawing('flowchart TB\n  A --> B', 'Inter', () => import('./chat-diagram'));
  expect(library.loaded).toBe(true);
  expect(result).toHaveProperty('svg');
});

it('says why the library did not load, and that a restart may help', async () => {
  const result = await drawing('flowchart TB\n  A --> B', 'Inter', () => Promise.reject(new Error('no such file')));
  expect(result).toEqual({ refused: expect.stringMatching(/no such file[\s\S]*restarting the app may help/i) });
});

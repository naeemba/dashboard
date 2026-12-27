import { describe, expect, it } from 'vitest';
import type { Session, SessionPage } from '../../shared/app/bridge';
import { createSessionKeeper, type SessionKeeper, type SessionKeeperPorts } from './session-keeper';

const session = (...paths: string[]): Session => ({ activeIndex: 0, pages: paths.map((path) => ({ path }) as SessionPage) });

function keeper(overrides: Partial<SessionKeeperPorts> = {}) {
  const done: string[] = [];
  const at = { session: session('/a') };
  const made: SessionKeeper = createSessionKeeper({
    current: () => at.session,
    save: (saved) => done.push(`save ${saved.pages.map(({ path }) => path).join()}`),
    // Each project opened redraws, which asks for a save.
    openProject: async (path) => { done.push(`open ${path}`); made.save(); },
    failed: (path) => done.push(`failed ${path}`),
    apply: () => done.push('apply'),
    land: () => { done.push('land'); made.save(); },
    ...overrides,
  });
  return { keeper: made, done, at };
}

describe('createSessionKeeper', () => {
  it('saves nothing until the last run\'s projects are all back', async () => {
    const { keeper: kept, done } = keeper();
    kept.save();
    await kept.restore(session('/a', '/b'));
    expect(done).toEqual(['open /a', 'open /b', 'apply', 'land', 'save /a']);
    expect(kept.isRestoring()).toBe(false);
  });

  it('opens the rest past a project that throws, and says which', async () => {
    const opened: string[] = [];
    const { keeper: kept, done } = keeper({
      openProject: async (path) => { if (path === '/a') throw new Error('no'); opened.push(path); },
    });
    await kept.restore(session('/a', '/b'));
    expect([opened, done]).toEqual([['/b'], ['failed /a', 'apply', 'land', 'save /a']]);
  });

  it('lands and saves again though the layout could not be put back', async () => {
    const { keeper: kept, done } = keeper({ apply: () => { throw new Error('no'); } });
    await expect(kept.restore(session())).rejects.toThrow('no');
    expect(done).toEqual(['land', 'save /a']);
  });

  it('saves a layout once, and none while held', () => {
    const { keeper: kept, done, at } = keeper();
    kept.resume();
    kept.save();
    kept.save();
    kept.hold();
    at.session = session('/b');
    kept.save();
    kept.resume();
    kept.save();
    expect(done).toEqual(['save /a', 'save /b']);
  });
});

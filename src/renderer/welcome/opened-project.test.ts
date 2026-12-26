import { describe, expect, it } from 'vitest';
import { openChosen, type OpenedProject } from './opened-project';

const SHOP = { name: 'shop', path: '/shop' };
const API = { name: 'api', path: '/api' };
const opened = (project: typeof SHOP, slot: number, isNew: boolean): OpenedProject => ({ ...project, slot, isNew });

function app(answer: Awaited<ReturnType<Parameters<typeof openChosen>[2]['openProject']>> = { slot: 2, isNew: true }) {
  const did: string[] = [];
  return { did, ports: {
    openProject: async (path: string) => { did.push(`open ${path}`); return answer; },
    closeProject: async (slot: number, name: string) => { did.push(`close ${slot} ${name}`); },
  } };
}

describe('the project chosen on the welcome screen', () => {
  it('is opened, and does nothing when it is chosen again', async () => {
    const { did, ports } = app();
    expect(await openChosen(SHOP, null, ports)).toEqual(opened(SHOP, 2, true));
    const before = opened(SHOP, 2, true);
    expect(await openChosen(SHOP, before, ports)).toBe(before);
    expect(did).toEqual(['open /shop']);
  });

  it('closes the one this visit opened before it, for another or for none', async () => {
    const { did, ports } = app();
    expect(await openChosen(API, opened(SHOP, 1, true), ports)).toEqual(opened(API, 2, true));
    expect(await openChosen(null, opened(SHOP, 1, true), ports)).toBeNull();
    expect(did).toEqual(['open /api', 'close 1 shop', 'close 1 shop']);
  });

  it('never closes one that was open before the visit', async () => {
    const { did, ports } = app({ slot: 1, isNew: false });
    const before = await openChosen(SHOP, null, ports);
    expect(before).toEqual(opened(SHOP, 1, false));
    expect(await openChosen(null, before as OpenedProject, ports)).toBeNull();
    expect(did).toEqual(['open /shop']);
  });

  it('keeps the one before when the next is refused, or is the same folder by another path', async () => {
    const before = opened(SHOP, 1, true);
    const refusing = app({ refused: 'no such folder' });
    expect(await openChosen(API, before, refusing.ports)).toEqual({ refused: 'no such folder' });
    const linked = app({ slot: 1, isNew: false });
    expect(await openChosen(API, before, linked.ports)).toBe(before);
    expect([...refusing.did, ...linked.did]).toEqual(['open /api', 'open /api']);
  });
});

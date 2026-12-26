import { describe, expect, it, vi } from 'vitest';
import type { PaneShell } from './pane-shell';
import { paneInterrupt, panePrompt, resizeShellsToScreens, typeIntoPane } from './pane-channels';
import { screenKey } from '../../shared/workers/screen-key';
import { screens } from '../../shared/remote-host/screens';

function shell(cols: number, rows: number) {
  const resizes: number[][] = [];
  const fake = { cols, rows, resize(nextCols: number, nextRows: number) { resizes.push([nextCols, nextRows]); } };
  return { fake: fake as unknown as PaneShell, resizes };
}

describe('resizeShellsToScreens', () => {
  it('resizes a shell to the smallest size its screens report', () => {
    const one = shell(120, 40);
    const sizes = screens();
    sizes.resize('local', '0:0', { cols: 120, rows: 40 });
    sizes.resize('couch', '0:0', { cols: 100, rows: 30 });
    resizeShellsToScreens(new Map([['0:0', one.fake]]), sizes);
    expect(one.resizes).toEqual([[100, 30]]);
  });

  it('leaves a shell alone that already has that size, since every resize redraws a full-screen program', () => {
    const one = shell(120, 40);
    const sizes = screens();
    sizes.resize('local', '0:0', { cols: 120, rows: 40 });
    sizes.resize('couch', '0:0', { cols: 120, rows: 40 });
    resizeShellsToScreens(new Map([['0:0', one.fake]]), sizes);
    expect(one.resizes).toEqual([]);
  });

  it('leaves a shell nobody has measured at the size it has', () => {
    const one = shell(80, 24);
    resizeShellsToScreens(new Map([['0:0', one.fake]]), screens());
    expect(one.resizes).toEqual([]);
  });
});

describe('panePrompt', () => {
  const doors = (overrides: Partial<Parameters<typeof panePrompt>[0]> = {}) => {
    const said: string[] = [];
    const promptPane = panePrompt({
      screenPrompt: (id, text) => id === '2:1' && said.push(`screen ${id} ${text}`) > 0,
      terminalPrompt: (id, text) => { said.push(`terminal ${id} ${text}`); },
      stopped: () => null, handoverRefusal: () => null, ...overrides,
    });
    return { promptPane, said };
  };

  it('prompts a Claude screen, and the terminal of a pane that is none', () => {
    const { promptPane, said } = doors();
    expect(promptPane('2:1', 'close it')).toBeNull();
    expect(promptPane('2:2', 'close it')).toBeNull();
    expect(said).toEqual(['screen 2:1 close it', 'terminal 2:2 close it']);
  });

  it('says nothing to a pane whose session is being replaced, and says why', () => {
    const { promptPane, said } = doors({ handoverRefusal: (id) => (id === '2:1' ? 'a review is starting' : null) });
    expect(promptPane('2:1', 'fix it')).toBe('a review is starting');
    expect(said).toEqual([]);
  });

  it('says nothing for a session that has written to it too often', () => {
    const { promptPane, said } = doors({ stopped: (from) => (from === null ? null : 'stopped after 10') });
    expect(promptPane('2:1', 'and you?', { project: '/work/api', place: 0 })).toBe('stopped after 10');
    expect(promptPane('2:1', 'job done')).toBeNull();
    expect(said).toEqual(['screen 2:1 job done']);
  });
});

describe('typeIntoPane', () => {
  it('types the text, then Enter a moment after', () => {
    vi.useFakeTimers();
    const written: string[] = [];
    typeIntoPane((data) => { written.push(data); }, 'close it');
    vi.runAllTimers();
    vi.useRealTimers();
    expect(written).toEqual(['close it', '\r']);
  });

  it('types no key press a text holds, only its words, lines and tabs', () => {
    const written: string[] = [];
    typeIntoPane((data) => { written.push(data); }, 'one\x03\x1b[A\r\n\ttwo\x7f\x9b é');
    expect(written).toEqual(['one[A\n\ttwo é']);
  });
});

describe('paneInterrupt', () => {
  // A page's main runs under its slot and a Claude screen under its screen key; a terminal's agent
  // stops on Escape, as you would stop it.
  it('stops main, a screen and an agent through their session, a terminal with Escape', () => {
    const keys: number[] = [];
    const written: string[] = [];
    const interrupt = paneInterrupt({
      shell: () => ({ write: (data) => { written.push(data); } }),
      isScreen: (id) => id === '2:2',
      interrupt: (key) => { keys.push(key); },
      cancelAgent: (id) => id === '2:3' || id === '4:0',
    });
    for (const id of ['2:0', '2:2', '2:1', '2:3', '4:0']) interrupt(id);
    expect(keys).toEqual([2, screenKey('2:2')]);
    expect(written).toEqual(['\x1b']);
  });
});

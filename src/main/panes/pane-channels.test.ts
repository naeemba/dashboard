import { describe, expect, it, vi } from 'vitest';
import type { PaneShell } from './pane-shell';
import { paneInterrupt, panePrompt, resizeShellsToScreens } from './pane-channels';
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
  it('prompts a Claude screen, and types into the shell of a pane that is none, Enter a moment after', () => {
    vi.useFakeTimers();
    const written: string[] = [];
    const prompted: string[] = [];
    const promptPane = panePrompt(
      (id) => (id === '2:2' ? { write: (data) => { written.push(data); } } : undefined),
      (id, text) => id === '2:1' && prompted.push(`${id} ${text}`) > 0,
      () => null,
    );
    expect(promptPane('2:1', 'close it')).toBeNull();
    promptPane('2:2', 'close it');
    promptPane('2:9', 'close it');
    vi.runAllTimers();
    vi.useRealTimers();
    expect(prompted).toEqual(['2:1 close it']);
    expect(written).toEqual(['close it', '\r']);
  });

  it('types nothing into a pane whose session is being replaced, and says why', () => {
    const written: string[] = [];
    const prompted: string[] = [];
    const promptPane = panePrompt(
      () => ({ write: (data) => { written.push(data); } }),
      (id, text) => prompted.push(`${id} ${text}`) > 0,
      (id) => (id === '2:1' ? 'a review is starting' : null),
    );
    expect(promptPane('2:1', 'fix it')).toBe('a review is starting');
    expect(prompted).toEqual([]);
    expect(written).toEqual([]);
  });
});

describe('paneInterrupt', () => {
  // A page's main runs under its slot and a Claude screen under its screen key; a terminal's agent
  // stops on Escape, as you would stop it.
  it('stops main and a screen through their session, a terminal with Escape', () => {
    const keys: number[] = [];
    const written: string[] = [];
    const interrupt = paneInterrupt({
      shell: () => ({ write: (data) => { written.push(data); } }),
      isScreen: (id) => id === '2:2',
      interrupt: (key) => { keys.push(key); },
    });
    for (const id of ['2:0', '2:2', '2:1']) interrupt(id);
    expect(keys).toEqual([2, screenKey('2:2')]);
    expect(written).toEqual(['\x1b']);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { fileLinkOpener, visibleLinks, type ScreenBuffer } from './file-link-open';
import type { Page } from '../app/page';
import type { Handover } from '../../shared/app/bridge';
import type { FileLink } from '../../shared/panes/links';
import { nextTurn } from '../../shared/testing/until';
import { off } from '../../shared/testing/features-off';

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));

const COLUMNS = 80;

// A buffer whose screen starts `viewportY` lines down, laid out the way xterm does it: a Han character
// is a cell of width 2 followed by a spacer of width 0, anything else one cell. A trailing space in a
// row is one the program wrote, and xterm's trim keeps it: it drops only cells nothing was written to.
// No row is wrapped, so the untrimmed form is not modelled: `translateToString` ignores `trim` and never
// pads to the row width. A wrapped case needs the padding `wrapped-links.test.ts` gives its buffer.
const buffer = (lines: string[], viewportY: number): ScreenBuffer => ({
  baseY: viewportY,
  length: lines.length,
  viewportY,
  getLine: (row) => {
    const text = lines[row];
    if (text === undefined) return undefined;
    const cells = [...text].flatMap((chars): [string, number][] => (
      /\p{Script=Han}/u.test(chars) ? [[chars, 2], ['', 0]] : [[chars, 1]]
    ));
    return {
      isWrapped: false,
      length: cells.length,
      translateToString: () => text,
      getCell: (column) => {
        const [chars, width] = cells[column] ?? ['', 1];
        return { getChars: () => chars, getWidth: () => width };
      },
    };
  },
});

describe('visibleLinks', () => {
  it('reads the rows from viewportY down, bottom row first', () => {
    const screen = buffer(['old.ts above the screen', 'top.ts', 'x', '  bottom.ts'], 1);
    expect(visibleLinks(screen, 3, () => COLUMNS).map(({ row, column, link }) => [row, column, link.path])).toEqual([
      [2, 2, 'bottom.ts'],
      [0, 0, 'top.ts'],
    ]);
  });

  // The first half has scrolled off the top; the tail still gets a letter, where it begins.
  it('labels a wrapped path whose first row is above the screen', () => {
    const screen = buffer(['- a/b/cde/', '  f/g.md.', 'x'], 1);
    expect(visibleLinks(screen, 2, () => 10).map(({ row, column, link }) => [row, column, link.path])).toEqual([
      [0, 2, 'a/b/cde/f/g.md'],
    ]);
  });

  // Claude Code's fullscreen view writes spaces out to the edge after the cut.
  it('labels a wrapped path whose row the program filled with spaces after the cut', () => {
    const screen = buffer(['- a/b/cd/ ', '  e/f.md  '], 0);
    expect(visibleLinks(screen, 2, () => 10).map(({ row, column, link }) => [row, column, link.path])).toEqual([
      [0, 2, 'a/b/cd/e/f.md'],
    ]);
  });

  // The string has `a` at 2, the screen at cell 3: the label goes over the cell, not the offset.
  it('places a path after a wide character by its cell', () => {
    expect(visibleLinks(buffer(['漢 a.ts'], 0), 1, () => COLUMNS).map(({ column, link }) => [column, link.start])).toEqual([[3, 2]]);
  });
});

describe('fileLinkOpener', () => {
  const page = { slot: 2, project: { path: '/work/api' } } as Page;
  const link: FileLink = { start: 0, end: 8, path: 'src/a.ts' };
  const run = (answer: Promise<Handover | { view: string; notFile?: string }>, code: 'unwanted' | 'takes' | 'refuses' = 'unwanted') => {
    const calls: string[] = [];
    const open = fileLinkOpener({
      openFile: (slot, index, _link, inEditor) => {
        calls.push(`open ${slot} ${index}`);
        return code !== 'unwanted' && inEditor ? Promise.resolve({ ok: true }) : answer;
      },
    }, {
      wants: () => code !== 'unwanted',
      open: async (_project, file) => { calls.push(`code ${file}`); return code === 'takes'; },
    }, {
      startEditor: () => calls.push('start'),
      showEditor: () => calls.push('show'),
      showFile: (_page, file) => calls.push(`view ${file}`),
      onNotice: (message) => calls.push(`notice ${message}`),
      onError: (message) => calls.push(`error ${message}`),
    });
    open(page, 1, link);
    return answer.catch(() => undefined).then(nextTurn).then(nextTurn).then(() => calls);
  };

  it('starts nvim, then moves to it once the file is open', async () => {
    expect(await run(Promise.resolve({ ok: true }))).toEqual(['start', 'open 2 1', 'show', 'error ']);
  });

  // A false underline such as `and/or` names no file, and the page stays where you were.
  it('stays put and says why when there is no such file', async () => {
    expect(await run(Promise.resolve({ refused: 'there is no file src/a.ts here' })))
      .toEqual(['start', 'open 2 1', 'notice there is no file src/a.ts here']);
  });

  it('hands the file to VS Code when files go there, and starts no nvim', async () => {
    expect(await run(Promise.resolve({ view: '/work/api/src/a.ts' }), 'takes')).toEqual(['open 2 1', 'error ', 'code /work/api/src/a.ts']);
  });

  // nvim is started before the second ask, or main waits on a socket nothing is making.
  it('goes to nvim once VS Code turns the file down', async () => {
    expect(await run(Promise.resolve({ view: '/work/api/src/a.ts' }), 'refuses'))
      .toEqual(['open 2 1', 'error ', 'code /work/api/src/a.ts', 'start', 'open 2 1', 'show', 'error ']);
  });

  it('says a folder VS Code turns down is no file, and stays put', async () => {
    expect(await run(Promise.resolve({ view: '/work/api/src', notFile: 'there is no file src here' }), 'refuses'))
      .toEqual(['open 2 1', 'error ', 'code /work/api/src', 'notice there is no file src here']);
  });

  it('shows the file in the window with nvim turned off too', async () => {
    off.add('editor');
    expect(await run(Promise.resolve({ view: '/work/api/src/a.ts' }), 'refuses'))
      .toEqual(['open 2 1', 'error ', 'code /work/api/src/a.ts', 'view /work/api/src/a.ts']);
    off.clear();
  });

  it('reports a call that failed outright', async () => {
    const calls = await run(Promise.reject(new Error('gone')));
    expect(calls.slice(0, 2)).toEqual(['start', 'open 2 1']);
    expect(calls[2]).toMatch(/^error Could not open src\/a\.ts: /);
  });
});

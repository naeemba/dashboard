import { appendFile, mkdir, utimes, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { countsChange, countsRows, loadCounts, SAVE_EVERY_MS, saveSchedule, type SavedCounts } from './usage-counts';
import { sweepUsage } from './usage-store';
import { totalsOf, type FileUsage } from '../../shared/usage/usage';
import { temporaryFolder } from '../testing/temporary-folder';

const NOW = new Date(2026, 8, 14, 9, 0, 0).getTime();

function reply(tokens: number, at: number = NOW): string {
  return `${JSON.stringify({
    cwd: '/work/api', timestamp: new Date(at).toISOString(), message: { usage: { input_tokens: tokens } },
  })}\n`;
}

// The rows as a save of `known` leaves them, over the ones there before.
function savedOver(rows: SavedCounts, known: ReadonlyMap<string, FileUsage>): SavedCounts {
  const change = countsChange(rows, loadCounts(rows))(known);
  const next = new Map(rows);
  for (const [log, text] of change?.changed ?? []) next.set(log, text);
  for (const log of change?.gone ?? []) next.delete(log);
  return [...next];
}

describe('saved counts', () => {
  // The card's own bar: a launch that starts from saved counts adds up to what reading every log does.
  it('give a launch the same totals as reading every log again', async () => {
    const folder = temporaryFolder('usage-counts-');
    const root = path.join(folder, 'projects');
    const project = path.join(root, '-work-api');
    await mkdir(path.join(project, 'b', 'subagents'), { recursive: true });
    const log = (name: string) => path.join(project, name);
    await writeFile(log('a.jsonl'), reply(10) + reply(20, NOW - 2 * 60 * 60 * 1000));
    await writeFile(log('b.jsonl'), reply(5));
    await writeFile(log('b/subagents/agent.jsonl'), reply(7));
    await writeFile(log('rewritten.jsonl'), reply(30) + reply(30));
    await writeFile(log('half.jsonl'), reply(3) + reply(4).slice(0, 20));
    const counts = savedOver([], await sweepUsage(root, new Map(), NOW));

    // Between the two runs: one log appended to, one rewritten to the same length, one new, one the
    // rest of its last line, one deleted.
    await appendFile(log('a.jsonl'), reply(1));
    await writeFile(log('rewritten.jsonl'), reply(40) + reply(20));
    await utimes(log('rewritten.jsonl'), new Date(), new Date(Date.now() + 5_000));
    await writeFile(log('new.jsonl'), reply(9));
    await writeFile(log('half.jsonl'), reply(3) + reply(4));
    await writeFile(log('b.jsonl'), '');

    const launched = await sweepUsage(root, new Map(), NOW, loadCounts(counts));
    const everything = await sweepUsage(root, new Map(), NOW);
    expect(totalsOf(launched.values(), NOW)).toEqual(totalsOf(everything.values(), NOW));
    expect(totalsOf(launched.values(), NOW).allTime).toBe(10 + 20 + 1 + 7 + 40 + 20 + 9 + 3 + 4);
  });

  it('take a saved count only for a log whose mtime has not moved', async () => {
    const root = temporaryFolder('usage-counts-');
    await mkdir(path.join(root, 'p'));
    const file = path.join(root, 'p', 's.jsonl');
    await writeFile(file, reply(10));
    const known = await sweepUsage(root, new Map(), NOW);
    // A count the logs do not say, so the test can tell a taken count from a read one.
    const saved = new Map<string, FileUsage>([[file, { ...known.get(file)!, allTime: 999 }]]);
    expect(totalsOf((await sweepUsage(root, new Map(), NOW, saved)).values(), NOW).allTime).toBe(999);
    await utimes(file, new Date(), new Date(Date.now() + 5_000));
    expect(totalsOf((await sweepUsage(root, new Map(), NOW, saved)).values(), NOW).allTime).toBe(10);
  });

  // A log emptied while the app runs has no whole line to read; its old count must still go, or it is
  // saved and taken back on every launch after.
  it('forget a log emptied between two sweeps, in the running app and on the next launch', async () => {
    const folder = temporaryFolder('usage-counts-');
    const root = path.join(folder, 'projects');
    await mkdir(path.join(root, 'p'), { recursive: true });
    const file = path.join(root, 'p', 's.jsonl');
    await writeFile(file, reply(50));
    const known = await sweepUsage(root, new Map(), NOW);
    await writeFile(file, reply(4).slice(0, 20));
    expect(totalsOf((await sweepUsage(root, known, NOW)).values(), NOW).allTime).toBe(0);
    const counts = savedOver([], known);
    expect(totalsOf((await sweepUsage(root, new Map(), NOW, loadCounts(counts))).values(), NOW).allTime).toBe(0);
  });

  it('are saved after the first sweep and every SAVE_EVERY_MS after', () => {
    const saveDue = saveSchedule();
    expect(saveDue(NOW)).toBe(true);
    // Due once: a save that then failed is not asked for again on the next sweep.
    expect(saveDue(NOW + 30_000)).toBe(false);
    expect(saveDue(NOW + SAVE_EVERY_MS)).toBe(true);
  });

  const usage = (allTime: number, more: Partial<FileUsage> = {}): FileUsage => ({ size: allTime, modified: 1, directory: '', session: 'a', allTime, samples: [], ...more });

  it('are nothing when none were saved, or another version saved them', () => {
    expect(loadCounts([]).size).toBe(0);
    const rows = savedOver([], new Map([['/a.jsonl', usage(1)]]));
    expect(loadCounts(rows).size).toBe(1);
    const other: SavedCounts = [...rows.filter(([name]) => name !== 'version'), ['/gone.jsonl', '{}'], ['version', '0']];
    expect(loadCounts(other).size).toBe(0);
    // The save after it is this version's, with nothing of the other's left.
    expect([...loadCounts(savedOver(other, new Map([['/a.jsonl', usage(2)]])))]).toEqual([['/a.jsonl', usage(2)]]);
  });

  // Taken as it is, one row with no samples fails every sweep, after a restart too.
  it('leave out a row that is not a log\'s counts, which the next save writes over', () => {
    const broken = [{ ...usage(1), samples: undefined }, { ...usage(1), size: '1' }, { ...usage(1), allTime: null }, { ...usage(1), samples: [null] }, { ...usage(1), directory: 7 }, { ...usage(1), cache: 7 }, null];
    const rows: SavedCounts = [['/good.jsonl', JSON.stringify(usage(2))], ...broken.map((each, index): [string, string] => [`/${index}.jsonl`, JSON.stringify(each)]), ['/cut.jsonl', '{"si'], ['version', '1']];
    expect([...loadCounts(rows)]).toEqual([['/good.jsonl', usage(2)]]);
    const known = new Map(rows.filter(([name]) => name !== 'version').map(([name]) => [name, usage(2)]));
    expect(loadCounts(savedOver(rows, known))).toEqual(known);
  });

  it('are written for the logs that moved alone, and not at all when none did', () => {
    const known = new Map([['/a.jsonl', usage(1)], ['/b.jsonl', usage(2, { samples: [{ at: 5, tokens: 2 }] })], ['/c.jsonl', usage(3)]]);
    const saved = savedOver([], known);
    const change = countsChange(saved, loadCounts(saved));
    expect(change(known)).toBeNull();
    known.set('/a.jsonl', usage(4));
    // Fallen out of the week, with nothing written to the log.
    known.set('/b.jsonl', usage(2));
    known.delete('/c.jsonl');
    const next = change(known);
    expect(next?.changed.map(([name]) => name)).toEqual(['/a.jsonl', '/b.jsonl', 'version']);
    expect(next?.gone).toEqual(['/c.jsonl']);
    expect(change(known)).toBeNull();
  });

  it('are read from 2.x\'s file as the rows they are saved as', () => {
    const rows = countsRows({ version: 1, files: [['/a.jsonl', usage(1)], ['/b.jsonl']] });
    const saved = Object.entries(rows ?? {}).map(([name, value]): [string, string] => [name, JSON.stringify(value)]);
    expect([...loadCounts(saved)]).toEqual([['/a.jsonl', usage(1)]]);
    expect(countsRows({ files: [] })).toBeNull();
    expect(countsRows([])).toBeNull();
  });
});

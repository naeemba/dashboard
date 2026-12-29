import { localTime } from '../app/age';
import { describe, expect, it } from 'vitest';
import { eventLevel, parseFrictionLine, type FrictionEntry } from './friction-entry';
import {
  byDay, entryDetail, filtered, frictionCounts, frictionListText, newEntries, nextFilter, NO_FILTER, projectsOf, rowMeta, rowSource, rowTitle, seenText, sinceTime, triageParts, triageText, workOf,
} from './friction-list';
import { entryId, groupedEntries, NO_TRIAGE, type Triage } from './friction-triage';

const at = (year: number, month: number, day: number, hour = 12) => new Date(year, month - 1, day, hour).toISOString();
const NOW = new Date(2026, 11, 3, 15).getTime();

const refusal: FrictionEntry = {
  time: at(2026, 12, 3, 14), level: 'warn', kind: 'heavy-run', text: 'Nothing ran: a whole test suite...\nRegister it.', command: 'pnpm test',
  project: '/work/dashboard', pane: '2:3', branch: 'friction-log', folder: '/work/dashboard.worktrees/friction-log', cardTitle: 'Friction log',
};
const wish: FrictionEntry = { time: at(2026, 12, 2), level: 'info', kind: 'feedback', text: 'I needed a way to see the job log', project: '/work/shop' };
const kill: FrictionEntry = { time: at(2026, 11, 28), level: 'error', kind: 'memory-kill', text: 'Memory: the kernel killed a process' };
const all = [kill, wish, refusal];

describe('a friction line', () => {
  it('reads what was written, and drops what a crash or a newer build left', () => {
    expect(parseFrictionLine(JSON.stringify(refusal))).toEqual(refusal);
    expect(parseFrictionLine(JSON.stringify({ ...wish, pane: 3 }))).toEqual(wish);
    expect(parseFrictionLine('{"time":"x","level":"warn"')).toBeUndefined();
    expect(parseFrictionLine(JSON.stringify({ ...wish, level: 'fatal' }))).toBeUndefined();
    expect(parseFrictionLine('"just text"')).toBeUndefined();
  });

  it('files a refusal as a warning and what stopped the work as an error', () => {
    expect(eventLevel('board')).toBe('warn');
    expect(eventLevel('job-refused')).toBe('warn');
    expect([eventLevel('job-failed'), eventLevel('memory-kill'), eventLevel('start-failed')]).toEqual(['error', 'error', 'error']);
  });
});

describe('filters and counts', () => {
  it('keeps what every filter set matches, a project by path or folder name', () => {
    expect(filtered(all, { ...NO_FILTER, level: 'warn' })).toEqual([refusal]);
    expect(filtered(all, { ...NO_FILTER, kind: 'feedback' })).toEqual([wish]);
    expect(filtered(all, { ...NO_FILTER, project: 'shop' })).toEqual([wish]);
    expect(filtered(all, { ...NO_FILTER, project: '/work/dashboard' })).toEqual([refusal]);
    expect(filtered(all, { ...NO_FILTER, since: '2026-12-01' })).toEqual([wish, refusal]);
    // A bare date starts at local midnight, the day the list groups by, wherever the clock is.
    expect(sinceTime('2026-12-01')).toBe(new Date(2026, 11, 1).getTime());
    expect(Number.isNaN(sinceTime('last week'))).toBe(true);
    expect(Number.isNaN(sinceTime('2026-12-32'))).toBe(true);
    expect(Number.isNaN(sinceTime('2026-13-01'))).toBe(true);
    // A project filter skips an entry with no project.
    expect(filtered(all, { ...NO_FILTER, project: 'nowhere' })).toEqual([]);
  });

  it('counts every level, zero included, and the kinds most first', () => {
    const counts = frictionCounts([refusal, refusal, wish]);
    expect(counts.levels).toEqual({ info: 1, warn: 2, error: 0 });
    expect(counts.kinds).toEqual([['heavy-run', 2], ['feedback', 1]]);
    expect(frictionListText([], NO_TRIAGE)).toBe('0 entries: 0 error, 0 warn, 0 info');
    expect(frictionListText([wish], NO_TRIAGE).split('\n').slice(0, 3)).toEqual(['1 entry: 0 error, 0 warn, 1 info', 'by kind: feedback 1', 'by triage: 1 new, 0 linked, 0 handled']);
  });

  it('walks a filter through its values and back to all', () => {
    expect(nextFilter(['a', 'b'], null)).toBe('a');
    expect(nextFilter(['a', 'b'], 'a')).toBe('b');
    expect(nextFilter(['a', 'b'], 'b')).toBeNull();
    expect(nextFilter(['a'], 'gone')).toBeNull();
    expect(projectsOf(all)).toEqual(['/work/shop', '/work/dashboard']);
  });
});

describe('a row', () => {
  it('titles feedback with its words whole and an event with what refused and the call', () => {
    expect(rowTitle(wish)).toBe('I needed a way to see the job log');
    expect(rowTitle(refusal)).toBe('Heavy-run guard refused: pnpm test');
    expect(rowTitle(kill)).toBe('Memory: the kernel killed a process');
    expect([rowSource(wish), rowSource(kill)]).toEqual(['agent', 'memory-kill']);
  });

  it('says the project, the card or else the branch or folder, and how long ago', () => {
    expect(rowMeta(refusal, NOW)).toBe('dashboard · Friction log · 1 hour ago');
    expect(workOf({ ...refusal, cardTitle: undefined })).toBe('friction-log');
    expect(workOf({ ...refusal, cardTitle: undefined, branch: undefined })).toBe('friction-log');
    expect(workOf(wish)).toBeNull();
    expect(workOf({ ...wish, folder: '/work/shop.worktrees/spike' })).toBe('spike');
    expect(rowMeta({ ...kill, time: 'unknown' }, NOW)).toBe('unknown');
  });

  it('opens on the why, the call and where, never the title again', () => {
    expect(entryDetail(refusal).map(([label]) => label)).toEqual(['why', 'call', 'kind', 'project', 'branch', 'folder', 'pane', 'time']);
    expect(entryDetail(wish).map(([label]) => label)).toEqual(['kind', 'project', 'time']);
  });

  it('says the time on the local clock, and the log\'s own text when it is no time', () => {
    const time = entryDetail(refusal).find(([label]) => label === 'time')?.[1];
    expect(time).toBe(new Date(2026, 11, 3, 14).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' }));
    expect(time).not.toContain('T');
    expect(localTime('unknown')).toBe('unknown');
  });
});

describe('the days', () => {
  it('groups newest first under Today, Yesterday and then the date', () => {
    const days = byDay(all, NOW);
    expect(days.map((day) => day.entries)).toEqual([[refusal], [wish], [kill]]);
    // By time, whatever order the file holds them in.
    expect(byDay([refusal, kill, wish], NOW).map((day) => day.entries)).toEqual([[refusal], [wish], [kill]]);
    expect(days.slice(0, 2).map((day) => day.heading)).toEqual(['Today', 'Yesterday']);
    expect(days[2].heading).toContain('28');
  });
});

describe('feedback list', () => {
  it('prints the counts, then each entry newest first with its id, triage, call and whole text', () => {
    const triage: Triage = { records: { [entryId(refusal)]: { card: { id: 'c1', project: '/work/dashboard' } } }, cards: { c1: { title: 'Guard reads wrappers', column: 'Doing', finished: false } } };
    expect(frictionListText([wish, refusal], triage).split('\n')).toEqual([
      '2 entries: 0 error, 1 warn, 1 info',
      'by kind: feedback 1, heavy-run 1',
      'by triage: 1 new, 1 linked, 0 handled',
      '',
      `${refusal.time} warn heavy-run /work/dashboard · Friction log · pane 2:3`,
      `  id ${entryId(refusal)}: linked, Guard reads wrappers · Doing`,
      '  pnpm test',
      '  Nothing ran: a whole test suite...',
      '  Register it.',
      '',
      `${wish.time} info feedback /work/shop`,
      `  id ${entryId(wish)}: new`,
      '  I needed a way to see the job log',
    ]);
  });

  it('says where a linked entry stands when its card is on no board, a handled one, and one seen again', () => {
    const id = entryId(wish);
    const [group] = groupedEntries([wish]);
    expect(triageText({ records: { [id]: { card: { id: 'gone', project: '/p' } } }, cards: {} }, group)).toBe('linked, card gone, not on its board');
    expect(triageText({ records: { [id]: { handled: '2026-12-04T10:00:00Z' } }, cards: {} }, group)).toBe('handled');
    expect(triageText({ records: { [id]: { handled: '2026-12-01T10:00:00Z' } }, cards: {} }, group)).toBe('new, seen again after handled ×1');
  });

  it('words a row\'s triage the same on screen: repeats, card, handled, seen again', () => {
    const later = { ...wish, time: '2026-12-05T09:00:00.000Z' };
    const [group] = groupedEntries([wish, later]);
    const triage: Triage = { records: { [group.id]: { card: { id: 'c1', project: '/p' }, handled: '2026-12-04T00:00:00Z' } }, cards: { c1: { title: 'Fix', column: 'Doing', finished: false } } };
    expect(triageParts(triage, group)).toEqual([
      { kind: 'repeats', text: '×2' }, { kind: 'card', text: 'Fix · Doing' }, { kind: 'again', text: 'seen again after handled ×1' },
    ]);
    expect(triageText(triage, group)).toBe('new, ×2, Fix · Doing, seen again after handled ×1');
    expect(seenText(group, (time) => time)).toBe(`2 times, first ${wish.time}`);
    expect(seenText(groupedEntries([wish])[0], (time) => time)).toBe('once');
  });

  it('keeps for --new every entry of a new group and none of the rest', () => {
    const triage: Triage = { records: { [entryId(refusal)]: { handled: '2099-01-01T00:00:00Z' } }, cards: {} };
    expect(newEntries([wish, refusal], triage)).toEqual([wish]);
  });

  it('counts every entry but prints only the newest, saying so', () => {
    expect(frictionListText(all, NO_TRIAGE, 1).split('\n').slice(0, 6)).toEqual([
      '3 entries: 1 error, 1 warn, 1 info',
      'by kind: memory-kill 1, feedback 1, heavy-run 1',
      'by triage: 3 new, 0 linked, 0 handled',
      'showing the newest 1; --limit or --since for others',
      '',
      `${refusal.time} warn heavy-run /work/dashboard · Friction log · pane 2:3`,
    ]);
  });
});

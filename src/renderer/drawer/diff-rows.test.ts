import { describe, expect, it } from 'vitest';
import { parseDiff } from '../../shared/drawer/changes';
import type { LineComment } from './line-comments';
import {
  chosenLines, commentHere, diffKey, diffKeysLine, diffRows, entryRow, firstRow, lineNow, readingAt, rowAtTop, rowInSight, rowRead, splitPlaces, stepHunk, stepRow, type DiffRow,
} from './diff-rows';

const hunks = parseDiff(['@@ -1,7 +1,7 @@', ' one', '-two', '+2', ' three', ' four', '-five', ' six', '+seven', ' eight', '@@ -20,2 +20,3 @@', ' twenty', '+new', ' last'].join('\n'));
const comment = (over: Partial<LineComment> = {}): LineComment => ({
  id: 'c1', root: '/w', branch: 'fix', name: 'a.ts', side: 'after', from: 2, to: 2, quote: ['+2'], text: 'why?', ...over,
});
const rows = diffRows(hunks, []);
const text = (row: DiffRow | undefined): string => (row?.kind === 'line' ? row.line.text : row?.kind === 'comment' ? `"${row.comment.id}"` : row?.kind ?? 'none');
const at = (label: string, among = rows): number => among.findIndex((row) => text(row) === label);

describe('diffRows', () => {
  it('puts each comment after the last line it is on, by the side it was made on', () => {
    const shown = diffRows(hunks, [comment(), comment({ id: 'old', side: 'before', from: 2, to: 2, quote: ['-two'] }), comment({ id: 'gone', quote: ['+was here'] })]).map(text);
    expect(shown.slice(0, 8)).toEqual(['edit', '"gone"', 'hunk', 'one', 'two', '"old"', '2', '"c1"']);
  });
});

describe('diffRows once the file has changed', () => {
  it('puts a comment over the diff when its line number is other code now', () => {
    expect(diffRows(hunks, [comment({ quote: ['+was here'] })]).map(text).slice(0, 2)).toEqual(['edit', '"c1"']);
  });

  it('follows the quoted line to its new number, the nearest of several that read the same', () => {
    const moved = diffRows(hunks, [comment({ from: 17, to: 17, quote: ['+new'] })]).map(text);
    expect(moved[moved.indexOf('"c1"') - 1]).toBe('new');
    const twice = parseDiff('@@ -1,1 +1,4 @@\n+}\n+a\n+}\n b');
    const placed = (to: number): number => diffRows(twice, [comment({ from: to, to, quote: ['+}'] })]).map(text).indexOf('"c1"');
    expect([placed(1), placed(3), placed(9)]).toEqual([3, 5, 5]);
  });

  it('numbers a comment by where its lines are now, one off the diff by where it was written', () => {
    const spans = diffRows(hunks, [comment({ from: 9, to: 10, quote: ['+new', ' last'] }), comment({ id: 'gone', from: 9, to: 9, quote: ['+was here'] })])
      .flatMap((row) => (row.kind === 'comment' ? [row.span] : []));
    expect(spans).toEqual(['9', '21-22']);
  });

  it('keeps a range under its last quoted line, one the branch removed included', () => {
    const range = comment({ from: 3, to: 4, quote: [' three', ' four', '-five'] });
    const shown = diffRows(hunks, [range]).map(text);
    expect(shown[shown.indexOf('"c1"') - 1]).toBe('five');
  });
});

describe('walking the diff', () => {
  it('steps over a hunk\'s header and stops at either end', () => {
    expect(stepRow(rows, 0, 1)).toBe(at('one'));
    expect(stepRow(rows, at('eight'), 1)).toBe(at('twenty'));
    expect(stepRow(rows, 0, -1)).toBe(0);
    expect(stepRow(rows, at('last'), 1)).toBe(at('last'));
  });

  it('goes from one run of changes to the next, a comment inside a run not splitting it', () => {
    const commented = diffRows(hunks, [comment({ side: 'before', from: 2, to: 2, quote: ['-two'] })]);
    const stops = (among: DiffRow[]): string[] => {
      const seen: string[] = [];
      for (let row = 0, next = stepHunk(among, 0, 1); next !== row; row = next, next = stepHunk(among, row, 1)) seen.push(text(among[next]));
      return seen;
    };
    expect(stops(rows)).toEqual(['two', 'five', 'seven', 'new']);
    expect(stops(commented)).toEqual(['two', 'five', 'seven', 'new']);
    expect(stepHunk(rows, at('new'), -1)).toBe(at('seven'));
    expect(stepHunk(rows, at('two'), -1)).toBe(at('two'));
  });

  it('opens on the comment asked for wherever its lines are now, else its line, else the first change, else the top', () => {
    const moved = comment({ from: 2, to: 2, quote: ['+new'] });
    const removed = comment({ id: 'old', side: 'before', from: 5, to: 5, quote: ['-five'] });
    const adrift = comment({ id: 'gone', quote: ['+was here'] });
    const commented = diffRows(hunks, [moved, removed, adrift]);
    expect([moved, removed, adrift].map((each) => text(commented[firstRow(commented, each)]))).toEqual(['"c1"', '"old"', '"gone"']);
    expect(firstRow(rows, comment({ from: 21, to: 21 }))).toBe(at('new'));
    expect(firstRow(rows, removed)).toBe(at('five'));
    expect(firstRow(rows, comment({ from: 900, to: 900 }))).toBe(at('two'));
    expect(firstRow(rows, undefined)).toBe(at('two'));
    expect(firstRow(diffRows([], []), undefined)).toBe(0);
  });
});

describe('coming in from the file beside it', () => {
  it('lands on the end it was entered by, on a row or on a change', () => {
    expect([entryRow(rows, 1, false), entryRow(rows, -1, false)].map((row) => text(rows[row]))).toEqual(['edit', 'last']);
    expect([entryRow(rows, 1, true), entryRow(rows, -1, true)].map((row) => text(rows[row]))).toEqual(['two', 'new']);
    expect(entryRow(diffRows([], []), 1, true)).toBe(0);
  });
});

describe('splitPlaces', () => {
  const drawn = (among: DiffRow[]): string[] => splitPlaces(among).map((place) => (
    'full' in place ? text(among[place.full]) : `${place.left === null ? '' : text(among[place.left])}|${place.right === null ? '' : text(among[place.right])}`
  ));

  it('puts what a change takes out beside what it puts in, and every other row over both', () => {
    expect(drawn(rows)).toEqual(['edit', 'hunk', 'one', 'two|2', 'three', 'four', 'five|', 'six', '|seven', 'eight', 'hunk', 'twenty', '|new', 'last']);
  });

  it('leaves the longer side\'s last lines alone, and a second change after it apart', () => {
    const uneven = diffRows(parseDiff('@@ -1,3 +1,3 @@\n-a\n-b\n+A\n-c\n+C\n+D'), []);
    expect(drawn(uneven)).toEqual(['edit', 'hunk', 'a|A', 'b|', 'c|C', '|D']);
  });

  it('draws a comment under the pair its line is in, and every row once', () => {
    const commented = diffRows(hunks, [
      comment({ id: 'old', side: 'before', quote: ['-two'] }), comment(), comment({ id: 'same', from: 3, to: 3, quote: [' three'] }), comment({ id: 'gone', quote: ['+was here'] }),
    ]);
    expect(drawn(commented).slice(0, 8)).toEqual(['edit', '"gone"', 'hunk', 'one', 'two|2', '"old"', '"c1"', 'three']);
    const placed = splitPlaces(commented).flatMap((place) => ('full' in place ? [place.full] : [place.left, place.right])).filter((at) => at !== null);
    expect(placed.sort((one, other) => one - other)).toEqual(commented.map((_row, index) => index));
  });
});

describe('commenting', () => {
  it('is on the row alone, or on a range chosen either way round', () => {
    expect(chosenLines(rows, at('2'), null).map((line) => line.text)).toEqual(['2']);
    expect(chosenLines(rows, at('three'), at('two')).map((line) => line.text)).toEqual(['two', '2', 'three']);
    expect(chosenLines(rows, at('two'), at('three')).map((line) => line.text)).toEqual(['two', '2', 'three']);
    expect(commentHere(rows, at('three'), at('two'))).toEqual({ side: 'after', from: 2, to: 3, quote: ['-two', '+2', ' three'] });
  });

  it('is the comment itself on its own row until it is sent, and nothing on the Edit row', () => {
    const commented = diffRows(hunks, [comment(), comment({ id: 'done', from: 3, to: 3, quote: [' three'], sent: true })]);
    expect(commentHere(commented, at('"c1"', commented), null)).toEqual(comment());
    expect(commentHere(commented, at('"done"', commented), null)).toBeNull();
    expect(commentHere(rows, 0, null)).toBeNull();
  });
});

describe('lineNow', () => {
  it('is the row\'s line in the file now, or the nearest above it for a removed one', () => {
    expect([lineNow(rows, at('new')), lineNow(rows, at('five')), lineNow(rows, 0)]).toEqual([21, 4, null]);
  });
});

describe('rowInSight', () => {
  const between = (first: number, last: number) => (index: number): boolean => index >= first && index <= last;

  it('keeps the line the keys were on while it is in sight, else takes the first row that is', () => {
    expect(rowInSight(rows, 21, between(at('eight'), at('last')))).toBe(at('new'));
    expect(rowInSight(rows, 1, between(at('eight') + 1, at('last')))).toBe(at('twenty'));
    expect(rowInSight(rows, null, between(0, at('two')))).toBe(at('one'));
    expect(rowInSight(rows, 21, () => false)).toBeNull();
  });
});

describe('rowAtTop', () => {
  const commented = diffRows(hunks, [comment(), comment({ id: 'end', from: 22, to: 22, quote: [' last'] })]);
  // Scrolled with its top in this row, and only the rows from `first` to `last` drawn.
  const topIn = (top: number, first = 0, last = commented.length - 1) => (index: number): boolean | undefined =>
    index < first || index > last ? undefined : index >= top;
  const line = (label: string): number => at(label, commented);

  it('is the line there, or under a comment between two lines the next one', () => {
    expect(rowAtTop(commented, topIn(line('four')))).toBe(line('four'));
    expect(rowAtTop(commented, topIn(line('"c1"')))).toBe(line('three'));
  });

  it('is the line above a comment under the last one', () => {
    expect(rowAtTop(commented, topIn(line('"end"')))).toBe(line('last'));
  });

  it('passes over the rows not drawn, and is none with none drawn', () => {
    expect(rowAtTop(commented, topIn(0, line('six')))).toBe(line('six'));
    expect(rowAtTop(commented, topIn(line('"c1"'), 0, line('"c1"')))).toBe(line('2'));
    expect(rowAtTop(commented, () => undefined)).toBeNull();
  });
});

describe('the keys', () => {
  it('answers each by name, a capital from Caps Lock included', () => {
    expect(['ArrowDown', 'ArrowUp', 'n', 'P', 'v', 'Escape', 'C', 'Delete', 's', 'T', 'f', 'o', 'Tab', 'Enter', 'x'].map(diffKey)).toEqual([
      'next', 'previous', 'next-hunk', 'previous-hunk', 'range', 'back', 'comment', 'delete', 'send', 'split', 'file', 'code', 'list', 'ignore', 'ignore',
    ]);
  });

  it('names sending and VS Code only when there is something to send or open', () => {
    expect(diffKeysLine(0, false)).toBe('Tab files · N P changes · C comments · V range · T layout · F file · Escape back');
    expect(diffKeysLine(2, true)).toBe('Tab files · N P changes · C comments · V range · S sends 2 · T layout · F file · O VS Code · Escape back');
  });
});

describe('the line at the top of the view, once the file has changed', () => {
  const file = (...lines: string[]): DiffRow[] => diffRows(parseDiff([`@@ -0,0 +1,${lines.length} @@`, ...lines.map((line) => `+${line}`)].join('\n')), []);
  const was = file('a', '}', 'b', '}', 'c', 'd', 'e');
  // The line that was on this row, as its row and text now.
  const read = (row: number, now: DiffRow[]): string => {
    const reading = readingAt(was, row);
    const found = reading && rowRead(now, reading);
    return found === null ? 'none' : `${found}:${text(now[found])}`;
  };

  it('is followed to where its lines went, told by the ones under it from others that read the same', () => {
    const now = file('new', 'new', 'a', '}', 'b', '}', 'c', 'd', 'e');
    expect([read(at('b', was), now), read(5, now)]).toEqual(['6:b', '7:}']);
  });

  it('is found by itself when the lines under it changed', () => {
    expect(read(at('c', was), file('new', 'a', '}', 'b', '}', 'c', 'other', 'e'))).toBe('7:c');
  });

  it('is the line that has its number when it has gone, or the last one', () => {
    expect(read(at('c', was), file('a', '}', 'b', '}', 'other', 'd', 'e'))).toBe('6:other');
    expect(read(at('c', was), file('a', '}'))).toBe('3:}');
    expect(read(at('c', was), diffRows([], []))).toBe('none');
  });
});

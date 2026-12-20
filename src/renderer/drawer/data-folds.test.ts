import { describe, expect, it } from 'vitest';
import { allToggled, dataKey, dataKeysLine, dataStep, dataView, enclosingHeader, FOLD_SIZE_LIMIT, OPEN_LINE_LIMIT, revealedLine, shownLines, splitLines, startClosed, startRow, walkedRows } from './data-folds';

const YAML = [
  '# projects',      // 0
  'a:',              // 1
  '  b: 1',          // 2
  '  c: [1,',        // 3
  '    2]',          // 4
  'd:',              // 5
  '- x: 1',          // 6
  '  y: 2',          // 7
  '- z',             // 8
  'e: { f: 1 }',     // 9
  '',
].join('\n');

describe('dataView', () => {
  it('draws any other language highlighted with nothing to fold, and numbers every file but pretty-printed JSON', () => {
    const code = dataView('const a = 1;\n// b', 'ts');
    expect(code.lines).toHaveLength(2);
    expect(code.lines[0]).toContain('hljs-keyword');
    expect([code.folds.size, code.failure, code.numbered]).toEqual([0, null, true]);
    expect(dataView('a <b>', 'unknown-language').lines).toEqual(['a &#60;b&#62;']);
    expect([dataView('a: 1', 'yaml').numbered, dataView('{"a":1}', 'json').numbered, dataView('{', 'json').numbered]).toEqual([true, false, true]);
    expect(dataView('x'.repeat(FOLD_SIZE_LIMIT + 1), 'ts').failure).toBe('Too large to highlight: shown as written.');
  });

  it('folds every YAML mapping and sequence that spans lines, under the line naming it, never the root', () => {
    expect([...dataView(YAML, 'yaml').folds.values()]).toEqual([
      { header: 1, to: 4 },
      // c's flow sequence hides nothing: all but its closing line is its header.
      { header: 5, to: 8 },
      { header: 6, to: 7 },
    ]);
  });

  it('pretty-prints JSON with two spaces and keeps each closing bracket in sight', () => {
    const view = dataView('{"a":{"b":[1,2]},"c":{}}', 'json');
    // The text of each line with highlight.js's spans taken off: what follows each tag's `>`.
    const text = (line: string): string => line.split('<').map((part) => part.slice(part.indexOf('>') + 1)).join('');
    expect(view.lines.map(text)).toEqual([
      '{', '  &quot;a&quot;: {', '    &quot;b&quot;: [', '      1,', '      2', '    ]', '  },', '  &quot;c&quot;: {}', '}',
    ]);
    expect([...view.folds.values()]).toEqual([{ header: 1, to: 5 }, { header: 2, to: 4 }]);
    expect(view.failure).toBeNull();
  });

  it('shows a doc that does not parse as plain text with one line saying where', () => {
    const json = dataView('{\n "a": 1,\n}', 'json');
    expect(json.folds.size).toBe(0);
    expect(json.lines).toEqual(['{', ' &#34;a&#34;: 1,', '}']);
    expect(json.failure).toMatch(/^Not valid JSON: .*position 11/);
    const yaml = dataView('a: [1,\nb: 2\n', 'yaml');
    expect(yaml.failure).toMatch(/^Not valid YAML: .*at line 2, column 1:$/);
  });

  it('folds a sequence item under its `-`, the item before the key on the same line', () => {
    expect([...dataView('x:\n  - a:\n      b: 1\n    c: 2\n  - d\n', 'yaml').folds.values()])
      .toEqual([{ header: 0, to: 4 }, { header: 1, to: 3 }]);
    expect([...dataView('x:\n  -\n    a: 1\n    b: 2\n', 'yaml').folds.values()])
      .toEqual([{ header: 0, to: 3 }, { header: 1, to: 3 }]);
    expect([...dataView('-\n  # run-tests\n  a: 1\n  b: 2\n', 'yaml').folds.values()]).toEqual([{ header: 0, to: 3 }]);
  });

  it('says only the keys that do something: fold keys when there are folds, Enter edits when there is an Edit row', () => {
    expect(dataKeysLine(true, true)).toBe('Enter edits or folds · ↑↓ walk · ←→ fold · A folds all · Escape closes');
    expect(dataKeysLine(true, false)).toBe('Enter folds · ↑↓ walk · ←→ fold · A folds all · Escape closes');
    expect(dataKeysLine(false, true)).toBe('Enter edits · ↑↓ scroll · Escape closes');
    expect(dataKeysLine(false, false)).toBe('↑↓ scroll · Enter or Escape closes');
    expect(dataKeysLine(true, true, false)).toBe('Enter edits or folds · ↑↓ walk · ←→ fold · A folds all');
    expect(dataKeysLine(false, true, false)).toBe('Enter edits · ↑↓ scroll');
  });

  it('shows a doc past the size limit as written, with no folds', () => {
    const view = dataView(`{"a": [${'1,'.repeat(FOLD_SIZE_LIMIT / 2)}1]}`, 'json');
    expect(view.folds.size).toBe(0);
    expect(view.lines).toHaveLength(1);
    expect(view.failure).toBe('Too large to highlight: shown as written.');
  });

  it('reads every document of a multi-document YAML file', () => {
    expect([...dataView('a:\n  b: 1\n---\nc:\n  d: 2\n', 'yaml').folds.values()]).toEqual([{ header: 0, to: 1 }, { header: 3, to: 4 }]);
  });
});

describe('splitLines', () => {
  it('closes a span left open at a line break and opens it again on the next line', () => {
    expect(splitLines('<span class="s">|\n  text\n</span>x')).toEqual(['<span class="s">|</span>', '<span class="s">  text</span>', '<span class="s"></span>x']);
  });
});

describe('folding', () => {
  const view = dataView(YAML, 'yaml');

  it('hides what a closed fold covers, the folds inside it too', () => {
    expect(shownLines(view, new Set([1, 6]))).toEqual([0, 1, 5, 6, 8, 9, 10]);
    expect(shownLines(view, new Set())).toHaveLength(11);
  });

  it('opens a long doc with every fold closed and a short one with all open', () => {
    expect(startClosed(view)).toEqual(new Set());
    const long = dataView(`a:\n${'  - 1\n'.repeat(OPEN_LINE_LIMIT)}`, 'yaml');
    expect(startClosed(long)).toEqual(new Set([0]));
  });

  it('closes all while any is open, and opens all once every one is closed', () => {
    expect(allToggled(view, new Set([1]))).toEqual(new Set([1, 5, 6]));
    expect(allToggled(view, allToggled(view, new Set()))).toEqual(new Set());
  });

  it('opens on a link\'s line, the closed folds holding it opened and the others left closed', () => {
    expect(revealedLine(view, new Set([1, 5, 6]), 8)).toEqual({ line: 7, closed: new Set([1]), row: 6 });
    expect(revealedLine(view, new Set([1]), 2)).toEqual({ line: 1, closed: new Set([1]), row: 1 });
  });

  it('starts the keys on the fold the line heads or sits in, else the last shown one above it', () => {
    expect(revealedLine(view, new Set(), 8).row).toBe(6);
    expect(revealedLine(view, new Set(), 6).row).toBe(5);
    expect(revealedLine(view, new Set(), 10).row).toBe(6);
    expect(revealedLine(view, new Set([5]), 10).row).toBe(5);
    expect(revealedLine(view, new Set(), 1).row).toBe(1);
  });

  it('opens at the top with no line, one past the end, or a pretty-printed JSON doc', () => {
    const closed = new Set([1]);
    for (const line of [undefined, 0, 12]) expect(revealedLine(view, closed, line)).toEqual({ line: null, closed, row: 1 });
    expect(revealedLine(dataView('{"a":1}', 'json'), closed, 1).line).toBeNull();
  });

  it('starts the keys on a linked line\'s fold, else on the Edit row when there is one', () => {
    expect(startRow({ line: 7, row: 6 }, false)).toBe(6);
    expect(startRow({ line: null, row: 1 }, false)).toBe(1);
    expect(startRow({ line: 7, row: 6 }, true)).toBe(6);
    expect(startRow({ line: 3, row: null }, true)).toBe('edit');
    expect(startRow({ line: null, row: 1 }, true)).toBe('edit');
  });

  it('finds the innermost fold a line sits in', () => {
    expect(enclosingHeader(view, 6)).toBe(5);
    expect(enclosingHeader(view, 7)).toBe(6);
    expect(enclosingHeader(view, 1)).toBeNull();
  });

  it('maps the arrows and the fold-all key', () => {
    expect(['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'a', 'A', 'x'].map((key) => dataKey(key, true)))
      .toEqual(['next', 'previous', 'open', 'close', 'all', 'all', 'ignore']);
    // With nothing to fold the arrows are left to scroll the doc.
    expect(dataKey('ArrowDown', false)).toBe('ignore');
  });

  it('walks the Edit row and the fold lines in sight, round', () => {
    expect(walkedRows(view, new Set([1, 5]), true)).toEqual(['edit', 1, 5]);
    expect(dataStep(view, new Set(), true, 6, 'next').current).toBe('edit');
    expect(dataStep(view, new Set(), true, 'edit', 'previous').current).toBe(6);
    expect(dataStep(view, new Set(), false, null, 'previous').current).toBe(6);
    expect(dataStep(view, new Set(), false, null, 'next').current).toBe(1);
  });

  it('opens with Right, closes with Left, and steps out with Left on a closed fold', () => {
    expect(dataStep(view, new Set([5]), true, 5, 'open')).toEqual({ closed: new Set(), current: 5 });
    expect(dataStep(view, new Set(), true, 6, 'close')).toEqual({ closed: new Set([6]), current: 6 });
    expect(dataStep(view, new Set([6]), true, 6, 'close')).toEqual({ closed: new Set([6]), current: 5 });
    expect(dataStep(view, new Set(), true, 'edit', 'open')).toEqual({ closed: new Set(), current: 'edit' });
    expect(dataStep(view, new Set([5]), true, 5, 'toggle')).toEqual({ closed: new Set(), current: 5 });
    expect(dataStep(view, new Set(), true, 5, 'toggle')).toEqual({ closed: new Set([5]), current: 5 });
    expect(dataStep(view, new Set(), true, 'edit', 'toggle')).toEqual({ closed: new Set(), current: 'edit' });
  });

  it('moves the highlight out to a fold in sight when folding all hides it', () => {
    expect(dataStep(view, new Set(), true, 6, 'all')).toEqual({ closed: new Set([1, 5, 6]), current: 5 });
  });
});

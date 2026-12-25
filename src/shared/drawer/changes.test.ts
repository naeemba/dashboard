import { describe, expect, it } from 'vitest';
import { addedPatch, changeTotals, parseChanges, parseDiff } from './changes';

const raw = (status: string, name: string): string => `:100644 100644 1111111 2222222 ${status}\0${name}\0`;

describe('parseChanges', () => {
  it('reads each file with its status and its line counts, a name with a tab or a colon included', () => {
    const output = raw('M', 'src/a.ts') + raw('A', ':odd') + raw('D', 'gone\there') + raw('T', 'link') + raw('M', 'shot.png')
      + '3\t1\tsrc/a.ts\0' + '2\t0\t:odd\0' + '0\t9\tgone\there\0' + '1\t1\tlink\0' + '-\t-\tshot.png\0';
    expect(parseChanges(output)).toEqual([
      { name: 'src/a.ts', status: 'modified', added: 3, removed: 1 },
      { name: ':odd', status: 'added', added: 2, removed: 0 },
      { name: 'gone\there', status: 'deleted', added: 0, removed: 9 },
      { name: 'link', status: 'modified', added: 1, removed: 1 },
      { name: 'shot.png', status: 'modified', added: 0, removed: 0 },
    ]);
  });

  it('reads no change as no file, and a listing cut short without throwing', () => {
    expect(parseChanges('')).toEqual([]);
    expect(parseChanges(':100644 100644 1 2 M')).toEqual([]);
  });
});

describe('changeTotals', () => {
  it('adds up every file', () => {
    expect(changeTotals(parseChanges(raw('M', 'a') + raw('M', 'b') + '3\t1\ta\0' + '4\t2\tb\0'))).toEqual({ added: 7, removed: 3 });
  });
});

describe('parseDiff', () => {
  const patch = [
    'diff --git a/a.sql b/a.sql', 'index 1..2 100644', '--- a/a.sql', '+++ b/a.sql',
    '@@ -1,3 +1,3 @@ create', ' one', '--- note', '+++ plus', ' three',
    '@@ -10 +10,2 @@', '-ten', '+ten\r', '+eleven', '\\ No newline at end of file',
  ].join('\n');

  it('numbers each line on its own side, reading a line that looks like a file header by the counts', () => {
    expect(parseDiff(patch)).toEqual([
      { header: '@@ -1,3 +1,3 @@ create', lines: [
        { kind: 'same', before: 1, after: 1, text: 'one' },
        { kind: 'removed', before: 2, text: '-- note' },
        { kind: 'added', after: 2, text: '++ plus' },
        { kind: 'same', before: 3, after: 3, text: 'three' },
      ] },
      { header: '@@ -10 +10,2 @@', lines: [
        { kind: 'removed', before: 10, text: 'ten' },
        { kind: 'added', after: 10, text: 'ten' },
        { kind: 'added', after: 11, text: 'eleven' },
      ] },
    ]);
  });

  it('passes over the no-newline mark between the two sides', () => {
    expect(parseDiff('@@ -1 +1 @@\n-a\n\\ No newline at end of file\n+b').flatMap((hunk) => hunk.lines.map((line) => line.text))).toEqual(['a', 'b']);
  });

  it('puts back the blank lines a trimmed diff ends on', () => {
    expect(parseDiff('@@ -1,3 +1,4 @@\n+a\n b').at(0)?.lines.map((line) => [line.kind, line.after, line.text]))
      .toEqual([['added', 1, 'a'], ['same', 2, 'b'], ['same', 3, ''], ['same', 4, '']]);
  });

  it('finds no hunk in a binary file or an empty answer', () => {
    expect(parseDiff('diff --git a/x b/x\nBinary files a/x and b/x differ')).toEqual([]);
    expect(parseDiff('')).toEqual([]);
  });
});

describe('addedPatch', () => {
  it('is a diff that adds every line, read back as one', () => {
    expect(parseDiff(addedPatch('a\n\nb\n')).at(0)?.lines).toEqual([
      { kind: 'added', after: 1, text: 'a' }, { kind: 'added', after: 2, text: '' }, { kind: 'added', after: 3, text: 'b' },
    ]);
    expect(addedPatch('')).toBe('');
  });
});

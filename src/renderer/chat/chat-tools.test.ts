import { describe, expect, it } from 'vitest';
import { changeDiff, todoChecklist, toolDiff, toolSummary } from './chat-tools';

describe('toolSummary', () => {
  it('says the command a Bash call ran, first line only', () => {
    expect(toolSummary('Bash', { command: 'npm test\necho done' })).toBe('npm test');
  });

  it('says the file a Read call read', () => {
    expect(toolSummary('Read', { file_path: '/a/b.ts' })).toBe('/a/b.ts');
  });

  it('says the first string of a tool it does not know', () => {
    expect(toolSummary('mcp__x__find', { limit: 3, query: 'needle' })).toBe('needle');
  });

  it('says nothing for a call that arrived with nothing', () => {
    expect(toolSummary('Bash', {})).toBe('');
  });

  it('cuts a long line', () => {
    expect(toolSummary('Bash', { command: 'x'.repeat(500) })).toHaveLength(160);
  });
});

describe('changeDiff', () => {
  const files = [{ change: 'edit', path: 'a.ts' }];
  it('reads a patch, and compares the text before and after without one', () => {
    const patch = '--- a/a.ts\n+++ b/a.ts\n@@ -1,2 +1,2 @@\n same\n-old\n+new\n\\ No newline at end of file';
    expect(changeDiff({ type: 'file-change', files, patch }).map(({ sign, text }) => `${sign}${text}`)).toEqual(['…', ' same', '-old', '+new']);
    // Changed lines that look like a file's header, and the real one of the next file.
    const comments = '--- a/a.sql\n+++ b/a.sql\n@@ -1,2 +1 @@\n--- never delete users\n-x\n+++ y\n--- a/b.sql\n+++ b/b.sql\n@@ -1 +1 @@\n-a\n+b';
    const lines = (text: string) => changeDiff({ type: 'file-change', files, patch: text }).map((line) => `${line.sign}${line.text}`);
    expect(lines(comments)).toEqual(['…', '--- never delete users', '-x', '+++ y', '…', '-a', '+b']);
    expect(lines('@@\n--- gone\ndiff --git a/b b/b\n--- a/b\n+++ b/b\n@@ -1 +1 @@\n-a\n+b')).toEqual(['…', '--- gone', '…', '-a', '+b']);
    expect(changeDiff({ type: 'file-change', files, before: null, after: 'new' }).at(-1)).toEqual({ sign: '+', text: 'new' });
  });
});

describe('toolDiff', () => {
  it('shows a Write as every line added', () => {
    expect(toolDiff('Write', { content: 'a\nb' })).toEqual([{ sign: '+', text: 'a' }, { sign: '+', text: 'b' }]);
  });

  it('skips a MultiEdit entry that is not an edit rather than throwing', () => {
    expect(toolDiff('MultiEdit', { edits: [null, { old_string: 'a', new_string: 'b' }] }))
      .toEqual([{ sign: '-', text: 'a' }, { sign: '+', text: 'b' }]);
  });

  it('puts a gap row between the edits of a MultiEdit', () => {
    expect(toolDiff('MultiEdit', { edits: [{ old_string: 'a', new_string: 'A' }, { old_string: 'b', new_string: 'B' }] })).toEqual([
      { sign: '-', text: 'a' },
      { sign: '+', text: 'A' },
      { sign: '…', text: '' },
      { sign: '-', text: 'b' },
      { sign: '+', text: 'B' },
    ]);
  });

  it('has no diff for an edit that changes nothing, so its input shows instead', () => {
    expect(toolDiff('Edit', { old_string: 'same', new_string: 'same' })).toBeNull();
  });

  it('has nothing to show for a Bash call', () => {
    expect(toolDiff('Bash', { command: 'ls' })).toBeNull();
  });
});

describe('todoChecklist', () => {
  const input = {
    todos: [
      { content: 'Write the test', activeForm: 'Writing the test', status: 'completed' },
      { content: 'Make it pass', activeForm: 'Making it pass', status: 'in_progress' },
      { content: 'Open the PR', activeForm: 'Opening the PR', status: 'pending' },
    ],
  };

  it('lists each item with its state, the one under way by its activeForm', () => {
    expect(todoChecklist('TodoWrite', input)).toEqual([
      { text: 'Write the test', status: 'completed' },
      { text: 'Making it pass', status: 'in_progress' },
      { text: 'Open the PR', status: 'pending' },
    ]);
  });

  it('reads an unknown state as pending and skips what is not an item', () => {
    expect(todoChecklist('TodoWrite', { todos: [{ content: 'a', status: 'odd' }, 'b'] })).toEqual([{ text: 'a', status: 'pending' }]);
  });

  it('is null for other tools and for a call with no list', () => {
    expect(todoChecklist('Bash', input)).toBeNull();
    expect(todoChecklist('TodoWrite', {})).toBeNull();
  });

  it('gives the summary as how much is done', () => {
    expect(toolSummary('TodoWrite', input)).toBe('1/3 done');
  });
});

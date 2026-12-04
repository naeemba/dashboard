import { describe, expect, it } from 'vitest';
import { DOCS_USAGE, findNextDocsId, nextDocsId, othersNumbers, parseDocsCommand, type DocsPorts } from './docs-cli';
import type { ProgramAnswer } from './gh-answer';

describe('parseDocsCommand', () => {
  it('reads next-id with a feature and a kind', () => {
    expect(parseDocsCommand(['next-id', 'board', 'decision'])).toEqual({ ok: true, feature: 'board', kind: 'decision' });
  });

  it('answers the usage for a missing word, an unknown kind or verb, and a word too many', () => {
    for (const words of [[], ['next-id', 'board'], ['next-id', 'board', 'history'], ['next', 'board', 'rule'], ['next-id', 'board', 'rule', 'x']]) {
      expect(parseDocsCommand(words), words.join(' ')).toEqual({ ok: false, message: DOCS_USAGE });
    }
  });

  it('refuses a flag it does not take', () => {
    expect(parseDocsCommand(['next-id', 'board', 'rule', '--base', 'main'])).toMatchObject({ ok: false, message: expect.stringContaining('--base') });
  });
});

describe('nextDocsId', () => {
  it('is one past the highest on the base branch and added in a diff', () => {
    expect(nextDocsId('board', 'decision', ['## board-decision-3: x', '## board-decision-next: placeholder', '## board-decision-11: y'], ['+## board-decision-12: z', ' ## board-decision-40: context', '-## board-decision-50: removed'])).toBe('board-decision-13');
  });

  it('reads only its own feature and kind, never a longer feature that starts the same', () => {
    expect(nextDocsId('remote', 'rule', ['## remote-host-rule-9', '## remote-decision-7', '## remote-rule-2'], [])).toBe('remote-rule-3');
  });

  it('starts at 1 for a feature with none', () => {
    expect(nextDocsId('jobs', 'rule', [], [])).toBe('jobs-rule-1');
  });
});

describe('othersNumbers', () => {
  it('leaves out the pull request of the branch asking', () => {
    const open = [{ branch: 'mine', pull: { number: 7 } }, { branch: 'theirs', pull: { number: 8 } }];
    expect(othersNumbers(open, 'mine')).toEqual([8]);
    expect(othersNumbers(open, '')).toEqual([7, 8]);
  });
});

const answered = (output: string, ok = true): ProgramAnswer => ({ ok, output });

// git and the diffs answering from tables of `words joined by spaces` and numbers, every git call kept.
function fakePorts(git: Record<string, ProgramAnswer>, open: number[] | Error = [], diffs: Record<number, ProgramAnswer> = {}) {
  const asked: string[] = [];
  const ports: DocsPorts = {
    git: async (words) => {
      asked.push(words.join(' '));
      return git[words.join(' ')] ?? answered(`unexpected: ${words.join(' ')}`, false);
    },
    openNumbers: async () => {
      if (open instanceof Error) throw open;
      return open;
    },
    diff: async (number) => diffs[number] ?? answered(`unexpected diff ${number}`, false),
  };
  return { asked, ports };
}

const BASE = { remote: 'origin', branch: 'main' };
const FETCH = 'fetch --no-write-fetch-head origin main';
const GREP = 'grep -h -e ^##  origin/main -- docs';

describe('findNextDocsId', () => {
  it('reads every open pull request\'s diff and names one it could not read', async () => {
    const { ports } = fakePorts({ [FETCH]: answered(''), [GREP]: answered('## board-rule-4: a') }, [12, 15], {
      12: answered('+## board-rule-6: new\n+## board-decision-9: other'),
      15: answered('HTTP 406: diff too large\nmore', false),
    });
    expect(await findNextDocsId(ports, BASE, { feature: 'board', kind: 'rule' }))
      .toEqual({ ok: true, id: 'board-rule-7', unread: ['15: HTTP 406: diff too large'] });
  });

  it('reads diffs past the first batch, each under its own number', async () => {
    const open = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const diffs: Record<number, ProgramAnswer> = Object.fromEntries(open.map((number) => [number, answered('+## board-rule-2: a')]));
    diffs[9] = answered('+## board-rule-20: highest');
    diffs[10] = answered('HTTP 502', false);
    const { ports } = fakePorts({ [FETCH]: answered(''), [GREP]: answered('') }, open, diffs);
    expect(await findNextDocsId(ports, BASE, { feature: 'board', kind: 'rule' }))
      .toEqual({ ok: true, id: 'board-rule-21', unread: ['10: HTTP 502'] });
  });

  it('takes a git grep that matched nothing, and no open pull requests, as none taken', async () => {
    const { ports } = fakePorts({ [FETCH]: answered(''), [GREP]: answered('', false) });
    expect(await findNextDocsId(ports, BASE, { feature: 'board', kind: 'rule' })).toEqual({ ok: true, id: 'board-rule-1', unread: [] });
  });

  it('refuses on a failed fetch, without grepping', async () => {
    const { ports, asked } = fakePorts({ [FETCH]: answered('fatal: unable to access', false) });
    expect(await findNextDocsId(ports, BASE, { feature: 'board', kind: 'rule' }))
      .toEqual({ ok: false, message: 'cannot fetch main from origin: fatal: unable to access' });
    expect(asked).toEqual([FETCH]);
  });

  it('refuses a git grep that failed with a reason', async () => {
    const { ports } = fakePorts({ [FETCH]: answered(''), [GREP]: answered('fatal: bad revision', false) });
    expect(await findNextDocsId(ports, BASE, { feature: 'board', kind: 'rule' }))
      .toEqual({ ok: false, message: 'cannot read docs on origin/main: fatal: bad revision' });
  });

  it('refuses when the open pull requests cannot be listed', async () => {
    const { ports } = fakePorts({ [FETCH]: answered(''), [GREP]: answered('') }, Object.assign(new Error('gh: not logged in'), { code: 1 }));
    expect(await findNextDocsId(ports, BASE, { feature: 'board', kind: 'rule' }))
      .toEqual({ ok: false, message: 'cannot list the open pull requests: gh: not logged in' });
  });
});

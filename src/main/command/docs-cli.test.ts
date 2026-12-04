import { describe, expect, it } from 'vitest';
import { DOCS_USAGE, findNextDocsId, nextDocsId, parseDocsCommand, type DocsPorts } from './docs-cli';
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
    expect(nextDocsId('board', 'decision', ['## board-decision-3: x', '## board-decision-11: y'], ['+## board-decision-12: z', ' ## board-decision-40: context', '-## board-decision-50: removed'])).toBe('board-decision-13');
  });

  it('reads only its own feature and kind, never a longer feature that starts the same', () => {
    expect(nextDocsId('remote', 'rule', ['## remote-host-rule-9', '## remote-decision-7', '## remote-rule-2'], [])).toBe('remote-rule-3');
  });

  it('starts at 1 for a feature with none', () => {
    expect(nextDocsId('jobs', 'rule', [], [])).toBe('jobs-rule-1');
  });
});

const answered = (output: string, ok = true): ProgramAnswer => ({ ok, output });

// git and the forge answering from a table of `words joined by spaces` to answers, every call kept.
function fakePorts(forge: DocsPorts['forge'], answers: Record<string, ProgramAnswer>) {
  const asked: string[] = [];
  const ask = async (words: string[]) => {
    const key = words.join(' ');
    asked.push(key);
    return answers[key] ?? answered(`unexpected: ${key}`, false);
  };
  return { asked, ports: { git: ask, forgeCli: ask, forge } satisfies DocsPorts };
}

const BASE = { remote: 'origin', branch: 'main' };
const FETCH = 'fetch --no-write-fetch-head origin main';
const GREP = 'grep -h -e ^##  origin/main -- docs';
const GITHUB_LIST = 'pr list --limit 200 --json number -q .[].number';
const GITLAB_LIST = 'mr list -P 100 -F json';

describe('findNextDocsId', () => {
  it('reads every open pull request\'s diff on GitHub and names one it could not read', async () => {
    const { ports } = fakePorts('github', {
      [FETCH]: answered(''),
      [GREP]: answered('## board-rule-4: a'),
      [GITHUB_LIST]: answered('12\n15'),
      'pr diff 12': answered('+## board-rule-6: new'),
      'pr diff 15': answered('HTTP 406: diff too large', false),
    });
    expect(await findNextDocsId(ports, BASE, { feature: 'board', kind: 'rule' }))
      .toEqual({ ok: true, id: 'board-rule-7', unread: ['#15: HTTP 406: diff too large'] });
  });

  it('reads the merge requests\' iids and raw diffs on GitLab', async () => {
    const { ports } = fakePorts('gitlab', {
      [FETCH]: answered(''),
      [GREP]: answered('## board-decision-2: a'),
      [GITLAB_LIST]: answered('[{"iid":7},{"iid":9}]'),
      'mr diff 7 --raw': answered(''),
      'mr diff 9 --raw': answered('+## board-decision-5: b'),
    });
    expect(await findNextDocsId(ports, BASE, { feature: 'board', kind: 'decision' })).toEqual({ ok: true, id: 'board-decision-6', unread: [] });
  });

  it('takes a git grep that matched nothing, and no open pull requests, as none taken', async () => {
    const { ports } = fakePorts('github', { [FETCH]: answered(''), [GREP]: answered('', false), [GITHUB_LIST]: answered('') });
    expect(await findNextDocsId(ports, BASE, { feature: 'board', kind: 'rule' })).toEqual({ ok: true, id: 'board-rule-1', unread: [] });
  });

  it('refuses on a failed fetch, without asking further', async () => {
    const { ports, asked } = fakePorts('github', { [FETCH]: answered('fatal: unable to access', false) });
    expect(await findNextDocsId(ports, BASE, { feature: 'board', kind: 'rule' }))
      .toEqual({ ok: false, message: 'cannot fetch main from origin: fatal: unable to access' });
    expect(asked).toEqual([FETCH]);
  });

  it('refuses a git grep that failed with a reason', async () => {
    const { ports } = fakePorts('github', { [FETCH]: answered(''), [GREP]: answered('fatal: bad revision', false) });
    expect(await findNextDocsId(ports, BASE, { feature: 'board', kind: 'rule' }))
      .toEqual({ ok: false, message: 'cannot read docs on origin/main: fatal: bad revision' });
  });

  it('refuses when the list cannot be read, on either forge', async () => {
    const github = fakePorts('github', { [FETCH]: answered(''), [GREP]: answered(''), [GITHUB_LIST]: answered('gh: not logged in', false) });
    expect(await findNextDocsId(github.ports, BASE, { feature: 'board', kind: 'rule' }))
      .toEqual({ ok: false, message: 'cannot list the open pull requests: gh: not logged in' });
    const gitlab = fakePorts('gitlab', { [FETCH]: answered(''), [GREP]: answered(''), [GITLAB_LIST]: answered('not json') });
    expect(await findNextDocsId(gitlab.ports, BASE, { feature: 'board', kind: 'rule' }))
      .toEqual({ ok: false, message: 'glab mr list printed no JSON: not json' });
  });
});

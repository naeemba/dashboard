import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  blockingChanges, branchNameFor, changedFiles, oneAtATime, removalChanges, workPrompt, worktreePathFor,
  fastForwardFailure,
} from './ship';
import { BUMP_VERSION, KEEP_VERSION, NO_REVIEW_LOOP, REVIEW_LOOP } from '../skills/work-card-skill';

const cardId = 'fc2bf7b0-1234-4321-8888-aaaaaaaaaaaa';

describe('branchNameFor', () => {
  it('makes a branch out of the title', () => {
    expect(branchNameFor('Panes name themselves', cardId, [])).toBe('panes-name-themselves');
  });

  it('collapses punctuation and trims the hyphens off both ends', () => {
    expect(branchNameFor('  Fix "Open a new project…" doing nothing!  ', cardId, []))
      .toBe('fix-open-a-new-project-doing-nothing');
  });

  // A title with no Latin letters in it slugifies to nothing. A branch has to be called something.
  it('falls back to the card id when the title leaves nothing behind', () => {
    expect(branchNameFor('کارت جدید', cardId, [])).toBe('card-fc2b');
    expect(branchNameFor('!!!', cardId, [])).toBe('card-fc2b');
    expect(branchNameFor('', cardId, [])).toBe('card-fc2b');
  });

  it('never ends on a hyphen, even when the cut lands on one', () => {
    const long = 'a'.repeat(46) + ' and then some more words after it';
    expect(branchNameFor(long, cardId, []).endsWith('-')).toBe(false);
    expect(branchNameFor(long, cardId, []).length).toBeLessThanOrEqual(48);
  });

  it('adds four characters of the card id when the name is taken', () => {
    expect(branchNameFor('Panes name themselves', cardId, ['panes-name-themselves']))
      .toBe('panes-name-themselves-fc2b');
  });

  it('counts up when even that is taken', () => {
    const taken = ['panes-name-themselves', 'panes-name-themselves-fc2b'];
    expect(branchNameFor('Panes name themselves', cardId, taken)).toBe('panes-name-themselves-fc2b-2');
  });

  it('reserves room for the id suffix, so a collision does not push the branch past the limit', () => {
    const long = 'a'.repeat(46) + ' and then some more words after it';
    const base = branchNameFor(long, cardId, []);
    const suffixed = branchNameFor(long, cardId, [base]);
    expect(suffixed.endsWith('-')).toBe(false);
    expect(suffixed.length).toBeLessThanOrEqual(48);
  });
});

describe('worktreePathFor', () => {
  // Beside the project, never inside it: nothing to gitignore, and a search in the real checkout
  // never walks into it.
  it('puts the worktree in a sibling folder named after the project', () => {
    const personal = path.resolve('/Users/sharp/workspace/personal');
    expect(worktreePathFor(path.join(personal, 'dashboard'), 'panes-name-themselves'))
      .toBe(path.join(personal, 'dashboard.worktrees', 'panes-name-themselves'));
  });

  it('is not confused by a trailing slash on the project path', () => {
    const work = path.resolve('/Users/sharp/work');
    expect(worktreePathFor(`${path.join(work, 'api')}${path.sep}`, 'bump-deps'))
      .toBe(path.join(work, 'api.worktrees', 'bump-deps'));
  });
});

describe('changedFiles', () => {
  // The whole point of the split: git counts .dashboard/ when it refuses to give up a worktree, so the
  // check that runs a moment before git's has to count it too. A worktree holding nothing but the board
  // move the agent just wrote is dirty, and saying otherwise is how a review ends up with a raw
  // `fatal: ... contains modified or untracked files` on its card.
  it('counts the board file, which the ship exempts', () => {
    expect(changedFiles(' M .dashboard/board.json\n')).toEqual(['.dashboard/board.json']);
    expect(changedFiles('?? .dashboard/\n')).toEqual(['.dashboard/']);
  });

  it('names every changed file and nothing when there are none', () => {
    expect(changedFiles(' M src/board.ts\n?? docs/notes.md\n')).toEqual(['src/board.ts', 'docs/notes.md']);
    expect(changedFiles('')).toEqual([]);
  });
});

// What makes a pane the ship's to take. Two panes must never count as an agent's: an ordinary shell,
// and the editor — whose args are a note saying "work nvim out at spawn time", not a command.
describe('blockingChanges', () => {
  // board.json is the app's own file: it is rewritten on every keystroke and put back to HEAD as the
  // ship's first step, so counting it would mean the ship refuses itself.
  it('ignores the board file on its own', () => {
    expect(blockingChanges(' M .dashboard/board.json\n')).toEqual([]);
    expect(blockingChanges('')).toEqual([]);
  });

  // git never lists the contents of an untracked directory, only the directory. A project that has
  // not committed the folder the app wrote for it reports exactly this one line, and reading it as a
  // blocker refuses every ship that project will ever make.
  it('ignores the whole folder when it is untracked and reported as one line', () => {
    expect(blockingChanges('?? .dashboard/\n')).toEqual([]);
  });

  it('ignores anything else the app keeps in that folder', () => {
    expect(blockingChanges('?? .dashboard/CLAUDE.md\n M .dashboard/notes/plan.md\n')).toEqual([]);
  });

  // The exemption is that folder, not every path that starts with those characters.
  it('still blocks a folder whose name only begins the same way', () => {
    expect(blockingChanges(' M .dashboard-old/board.json\n')).toEqual(['.dashboard-old/board.json']);
  });

  it('names every other changed tracked file, and no untracked one', () => {
    const porcelain = ' M src/board.ts\n M .dashboard/board.json\n?? docs/notes.md\nA  src/new.ts\n';
    expect(blockingChanges(porcelain)).toEqual(['src/board.ts', 'src/new.ts']);
  });

  it('reads a rename as its new name', () => {
    expect(blockingChanges('R  src/old.ts -> src/new.ts\n')).toEqual(['src/new.ts']);
  });

  it('strips the quotes git puts round a path with a space in it', () => {
    expect(blockingChanges(' M "src/two words.ts"\n')).toEqual(['src/two words.ts']);
  });

  it('does not mistake " -> " in a plain file name for a rename', () => {
    expect(blockingChanges('A  "a -> b.ts"\n')).toEqual(['a -> b.ts']);
  });
});

describe('oneAtATime', () => {
  it('holds a second run on the same key until the first has finished', async () => {
    const queue = oneAtATime();
    const first = Promise.withResolvers<string>();
    const order: string[] = [];
    const one = queue('api', async () => { order.push('one started'); return first.promise; });
    const two = queue('api', async () => { order.push('two started'); return 'two'; });
    await Promise.resolve();
    expect(order).toEqual(['one started']);
    first.resolve('one');
    await Promise.all([one, two]);
    expect(order).toEqual(['one started', 'two started']);
  });

  it('lets two projects ship at once', async () => {
    const queue = oneAtATime();
    const held = Promise.withResolvers<string>();
    const order: string[] = [];
    const one = queue('api', async () => { order.push('api'); return held.promise; });
    const two = queue('web', async () => { order.push('web'); return 'web'; });
    await two;
    expect(order).toEqual(['api', 'web']);
    held.resolve('api');
    await one;
  });

  // A ship that throws must not leave the project unable to ship for the rest of the run.
  it('carries the failure to its own caller and runs the next one anyway', async () => {
    const queue = oneAtATime();
    const failed = queue('api', async () => { throw new Error('index.lock'); });
    await expect(failed).rejects.toThrow('index.lock');
    await expect(queue('api', async () => 'next')).resolves.toBe('next');
  });
});

describe('workPrompt', () => {
  it('sends the card, the project\'s version word, the base branch, its remote and whether a review starts', () => {
    expect(workPrompt(cardId, true, { remote: 'origin', branch: 'main' }, true)).toBe(`/work-card ${cardId} ${BUMP_VERSION} main origin ${REVIEW_LOOP}`);
    expect(workPrompt(cardId, false, { remote: 'gitlab', branch: 'develop' }, false)).toBe(`/work-card ${cardId} ${KEEP_VERSION} develop gitlab ${NO_REVIEW_LOOP}`);
  });

  // The skill's positional words stay the first line's; the brief is read as the rest of the prompt.
  it('puts the brief after a blank line', () => {
    expect(workPrompt(cardId, false, { remote: 'origin', branch: 'main' }, true, 'the card')).toBe(`/work-card ${cardId} ${KEEP_VERSION} main origin ${REVIEW_LOOP}\n\nthe card`);
  });
});

describe('removalChanges', () => {
  // A worktree's board is a stale copy of origin's: removing it loses nothing, and git is forced past it.
  it('refuses nothing over the board\'s files and forces git past them', () => {
    expect(removalChanges(' M .dashboard/board/cards/a1.json\n?? .dashboard/board/cards/b2.json\n', false)).toEqual({ dirty: [], forced: true });
  });

  it('refuses on anything else, the rest of .dashboard/ included', () => {
    expect(removalChanges(' M .dashboard/board/cards/a1.json\n M src/a.ts\n?? .dashboard/notes/plan.md\n', false))
      .toEqual({ dirty: ['src/a.ts', '.dashboard/notes/plan.md'], forced: true });
  });

  it('forces nothing for a clean worktree, and refuses nothing once the dialog has said force', () => {
    expect(removalChanges('', false)).toEqual({ dirty: [], forced: false });
    expect(removalChanges(' M src/a.ts\n', true)).toEqual({ dirty: [], forced: true });
  });
});

// What a fast-forward says when a commit coming in adds a path the checkout holds untracked.
describe('fastForwardFailure', () => {
  const refused = 'Updating 1cb66db..632d7e9\nerror: The following untracked working tree files would be overwritten by merge:\n\tdocs/research/round-2.md\n\tshots/1.png\nPlease move or remove them before you merge.\nAborting\n';

  it('names the untracked files git would write over', () => {
    expect(fastForwardFailure(refused)).toBe('untracked files it would write over (docs/research/round-2.md, shots/1.png): move or remove them first');
  });

  it('keeps git\'s own words when another refusal comes with the untracked one', () => {
    const both = 'error: Your local changes to the following files would be overwritten by merge:\n\ttracked.md\nPlease commit your changes or stash them before you merge.\nerror: The following untracked working tree files would be overwritten by merge:\n\tnew.md\nPlease move or remove them before you merge.\nAborting\n';
    expect(fastForwardFailure(both)).toBe(both.trim());
  });

  it('keeps git\'s own words for any other failure', () => {
    expect(fastForwardFailure('fatal: Not possible to fast-forward, aborting.\n')).toBe('fatal: Not possible to fast-forward, aborting.');
  });
});

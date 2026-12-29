import { describe, expect, it } from 'vitest';
import { addCard, columnNamed, deleteCard, emptyBoard, moveCardToColumn, renameCard, selectionOf, newColumn, unlistedColumn } from '../../shared/board/board';
import { boardWith } from '../../shared/board/test-board';
import { pushRefusal } from '../door/pushed-refs';
import { checkoutStep, damagedBoardRefusal, droppedConnection, droppedPushReason, editsBase, lostRace, notSyncedRefusal, publishesCheckout, RETRY_PAUSE, retryAfter, SYNC_ATTEMPTS, syncCommitMessage, type CheckoutState } from './board-sync';
import { stampedChanges } from '../../shared/board/stamped-changes';

const behind: CheckoutState = { branch: 'main', defaultBranch: 'main', current: false, behind: true, porcelain: '' };

describe('checkoutStep', () => {
  it('fast-forwards a checkout on main that is only behind', () => {
    expect(checkoutStep(behind)).toBe('fast-forward');
  });

  // The app's own writes are the board's files; they are what the fast-forward puts back on top.
  it('fast-forwards over changes inside .dashboard/', () => {
    expect(checkoutStep({ ...behind, porcelain: ' M .dashboard/board/cards/a.json\n?? .dashboard/board/cards/b.json' })).toBe('fast-forward');
  });

  it('fast-forwards over an untracked file outside .dashboard/', () => {
    expect(checkoutStep({ ...behind, porcelain: '?? .claude/\n M .dashboard/board/cards/a.json' })).toBe('fast-forward');
  });

  it('leaves a checkout with work outside .dashboard/', () => {
    expect(checkoutStep({ ...behind, porcelain: ' M src/main.ts' })).toEqual({ stay: 'it has changes outside .dashboard/ (src/main.ts)' });
  });

  it('leaves a checkout on another branch, or detached', () => {
    expect(checkoutStep({ ...behind, branch: 'feature' })).toEqual({ stay: 'it is not on main' });
    expect(checkoutStep({ ...behind, branch: null })).toEqual({ stay: 'it is not on main' });
  });

  it('leaves a checkout with commits origin does not have', () => {
    expect(checkoutStep({ ...behind, behind: false })).toEqual({ stay: 'it has commits main on origin does not' });
  });

  it('calls a checkout at the tip current, dirty board or not', () => {
    expect(checkoutStep({ ...behind, current: true, porcelain: ' M src/main.ts' })).toBe('current');
  });
});

describe('publishesCheckout', () => {
  it('publishes the checkout board only from the default branch', () => {
    expect(publishesCheckout('main', 'main')).toBe(true);
    expect(publishesCheckout('feature', 'main')).toBe(false);
    expect(publishesCheckout(null, 'main')).toBe(false);
  });
});

describe('syncCommitMessage', () => {
  const before = addCard(addCard(emptyBoard(), { column: 1, card: 0 }, 'a', 'Fix login').board, { column: 1, card: 0 }, 'b', 'Add search').board;

  it('names the moves', () => {
    const after = moveCardToColumn(before, selectionOf(before, 'a')!, 2).board;
    expect(syncCommitMessage(before, after)).toBe(`board: "Fix login" ${before.columns[1].name} → ${before.columns[2].name}`);
  });

  it('says the docs were rewritten when no card changed, and names the cards when one did', () => {
    expect(syncCommitMessage(before, before, true)).toBe('board: rewrite the .dashboard docs to the current text');
    const renamed = renameCard(before, selectionOf(before, 'a')!, 'Fix the login').board;
    expect(syncCommitMessage(before, renamed, true)).toBe('board: update "Fix the login"');
  });

  it('names the one card changed or removed, and counts more', () => {
    const renamed = renameCard(before, selectionOf(before, 'a')!, 'Fix the login').board;
    expect(syncCommitMessage(before, renamed)).toBe('board: update "Fix the login"');
    expect(syncCommitMessage(before, deleteCard(before, selectionOf(before, 'b')!).board)).toBe('board: remove "Add search"');
    const both = renameCard(renamed, selectionOf(renamed, 'b')!, 'Add a search').board;
    expect(syncCommitMessage(before, both)).toBe('board: update 2 cards');
  });

  it('says the columns changed when no card did', () => {
    expect(syncCommitMessage(before, { columns: [...before.columns, newColumn('Later', [])] })).toBe('board: update the columns');
  });
});

describe('lostRace', () => {
  it('retries only the rejections a fresh fetch fixes', () => {
    expect(lostRace(' ! [rejected]        HEAD -> main (fetch first)')).toBe(true);
    expect(lostRace(' ! [rejected]        HEAD -> main (non-fast-forward)')).toBe(true);
    expect(lostRace(' ! [remote rejected] HEAD -> main (incorrect old value provided)')).toBe(true);
    expect(lostRace("remote: error: cannot lock ref 'refs/heads/main': is at 1a2b3c but expected 4d5e6f")).toBe(true);
    expect(lostRace(' ! [remote rejected] HEAD -> main (pre-receive hook declined)')).toBe(false);
    expect(lostRace('remote: error: GH006: Protected branch update failed for refs/heads/main.')).toBe(false);
  });
});

describe('editsBase', () => {
  const atHead = boardWith('Doing', 'a', 'b');
  const published = moveCardToColumn(atHead, selectionOf(atHead, 'a')!, columnNamed(atHead, 'Review')).board;

  it('is the board at HEAD when nothing was published', () => {
    expect(editsBase(atHead, null, published)).toBe(atHead);
  });

  it('is the published board for a card moved back since, which has a newer date', () => {
    const back = moveCardToColumn(published, selectionOf(published, 'a')!, columnNamed(atHead, 'Doing')).board;
    expect(editsBase(atHead, published, back)).toBe(published);
    expect(editsBase(atHead, published, published)).toBe(published);
  });

  it('has a card git put back, or took away, as it is now', () => {
    expect(editsBase(atHead, published, atHead)).toEqual(atHead);
    expect(editsBase(atHead, addCard(atHead, selectionOf(atHead, 'a')!, 'c', 'c').board, atHead)).toEqual(atHead);
  });

  it('has a card git put back in a column taken off since', () => {
    const without = { columns: published.columns.filter((column) => column.name !== 'Doing') };
    expect(editsBase(atHead, without, atHead).columns.find((column) => column.name === 'Doing')?.cards.map((card) => card.id)).toEqual(['a', 'b']);
  });

  it('has a column git put back, took away or gave its old settings, as it is now', () => {
    const [todo, ...others] = atHead.columns;
    const typed = newColumn(todo.name, todo.cards, { type: 'finished' });
    expect(editsBase(atHead, { columns: [typed, ...others] }, atHead)).toEqual(atHead);
    expect(editsBase(atHead, { columns: others }, atHead).columns).toContainEqual(todo);
    const added = editsBase(atHead, { columns: [...atHead.columns, newColumn('QA', [])] }, atHead);
    expect(added.columns.at(-1)).toEqual(unlistedColumn('QA', []));
  });

  it('is the published board for a column changed again since', () => {
    const withColumn = (settings: unknown) => ({ columns: [...atHead.columns, newColumn('QA', [], settings)] });
    const sent = withColumn({ type: 'finished' });
    expect(editsBase(atHead, sent, withColumn({ type: 'cancelled' }))).toBe(sent);
  });

  it('has a deleted card git put back, and not one brought back with a new date', () => {
    const without = deleteCard(atHead, selectionOf(atHead, 'a')!).board;
    expect(editsBase(atHead, without, atHead)).toEqual(atHead);
    const broughtBack = stampedChanges(without, atHead, '2999-01-01T00:00:00.000Z');
    expect(editsBase(atHead, without, broughtBack)).toBe(without);
  });
});

describe('damagedBoardRefusal', () => {
  it('names where the files are and each file', () => {
    expect(damagedBoardRefusal('origin/main', ['.dashboard/board/cards/a.json'])).toBe('origin/main has board files that do not parse (.dashboard/board/cards/a.json); fix them there first');
  });
});

describe('retryAfter', () => {
  const dropped = 'Connection closed by 20.26.156.215 port 22\r\nfatal: Could not read from remote repository.';

  it('tries a dropped connection again a pause later, on the fetch or the push, until the last attempt', () => {
    expect(droppedConnection(dropped)).toBe(true);
    expect(retryAfter(1, dropped, false)).toBe(RETRY_PAUSE);
    expect(retryAfter(SYNC_ATTEMPTS - 1, dropped, true)).toBe(RETRY_PAUSE);
    expect(retryAfter(SYNC_ATTEMPTS, dropped, false)).toBeNull();
  });

  it('never tries a push again that the sandbox refused, though git says it lost the connection', () => {
    const refused = `git: ${pushRefusal({ ownBranch: 'one' }, 'refs/heads/main')}\nsend-pack: unexpected disconnect while reading sideband packet`;
    expect(retryAfter(1, refused, true)).toBeNull();
  });

  it('tries a push that lost a race again at once, and never a fetch on those words', () => {
    expect(retryAfter(1, ' ! [rejected] main -> main (fetch first)', true)).toBe(0);
    expect(retryAfter(1, ' ! [rejected] main -> main (fetch first)', false)).toBeNull();
  });

  it('tries a push that ran out of time again, since it may have landed, and never a fetch', () => {
    expect(retryAfter(1, 'stopped after 30 seconds', true)).toBe(RETRY_PAUSE);
    expect(retryAfter(1, 'stopped after 10 seconds', false)).toBeNull();
    expect(retryAfter(SYNC_ATTEMPTS, 'stopped after 30 seconds', true)).toBeNull();
  });

  it('gives up at once on a failure that would fail the same way again', () => {
    expect(retryAfter(1, "fatal: '/gone/missing.git' does not appear to be a git repository", false)).toBeNull();
    expect(retryAfter(1, 'git@github.com: Permission denied (publickey).', false)).toBeNull();
    expect(retryAfter(1, 'ssh: Could not resolve hostname github.com', false)).toBeNull();
  });
});

describe('notSyncedRefusal', () => {
  it('refuses a change in a worktree, naming why origin did not take it', () => {
    expect(notSyncedRefusal(true, true, 'cannot fetch origin/main: Connection closed')).toMatch(/^board not changed: cannot fetch origin\/main: Connection closed\./);
  });

  it('says to run it again only when the connection dropped', () => {
    expect(notSyncedRefusal(true, true, 'cannot fetch origin/main: Connection closed')).toMatch(/run the command again/);
    expect(notSyncedRefusal(true, true, 'the push to origin/main was refused: GH006: Protected branch update failed')).not.toMatch(/again/);
    const dropped = notSyncedRefusal(true, true, droppedPushReason('origin/main', 'Connection closed by 140.82.121.4 port 22'));
    expect(dropped).toMatch(/may have landed/);
    expect(dropped).toMatch(/board show <id>/);
    expect(dropped).not.toMatch(/once origin answers/);
    expect(notSyncedRefusal(true, true, droppedPushReason('origin/main', 'stopped after 30 seconds'))).toMatch(/board show <id>/);
  });

  it('ends the reason with one full stop', () => {
    expect(notSyncedRefusal(true, true, 'the repository exists.')).toMatch(/exists\. Nothing/);
  });

  it('lets a read through in a worktree', () => {
    expect(notSyncedRefusal(true, false, 'offline')).toBeNull();
  });

  it('lets the project\'s checkout write the change where it is', () => {
    expect(notSyncedRefusal(false, true, 'offline')).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { addCard, columnNamed, emptyBoard, moveCardById, renameCard, selectionOf, type Board } from '../../shared/board/board';
import { readBoard, writeBoard } from '../board/board-store';
import { runBoardCommand } from '../board/board-cli';
import type { RunMark, RunProgress } from '../../shared/board/column-run';
import type { BoardChanges } from '../board/board-changes';
import type { BoardWatchers } from '../board/board-watch';
import { channels } from './channels';
import { registerProjectFiles } from './project-files-ipc';
import { temporaryFolder } from '../testing/temporary-folder';

const PASSED: RunMark = { column: 'QA', ended: 'passed', reason: 'it works', since: 1 };

const WORKING: RunProgress = { column: 'QA', stage: 'working', reason: '' };

function wired() {
  const projectPath = temporaryFolder('project-files-');
  const table = channels();
  const told: string[][] = [];
  const boards = { watch: () => undefined, wrote: () => undefined } as unknown as BoardWatchers;
  const changes = { seen: () => undefined, wrote: (_path: string, _board: unknown, write: () => void) => write() } as unknown as BoardChanges;
  const synced: string[] = [];
  const moved: string[] = [];
  const boardSync = { sync: async (path: string) => { synced.push(path); } };
  registerProjectFiles(table, boards, changes, boardSync, (screen, channel, changed) => told.push([screen, channel, changed]), () => undefined, () => ({ card: { status: 'approved', url: null } }), () => ({ runs: { card: PASSED }, underWay: { other: WORKING } }), (cardId) => { moved.push(cardId); }, () => []);
  return { table, told, synced, moved, projectPath };
}

describe('registerProjectFiles', () => {
  // To the watcher a write through the app is the app's own, so without this a board left open on
  // one screen never sees what was moved on the other, and its next save puts it back.
  it('tells every screen but the writer that a board changed', async () => {
    const { table, told, projectPath } = wired();
    await table.invoke('couch', 'board:write', [projectPath, emptyBoard(), emptyBoard()]);
    expect(told).toEqual([['couch', 'board:change', projectPath]]);
  });

  it('reads the board with its cards\' pull request glyphs and runs, and peeks them with it for the manager', async () => {
    const { table, projectPath } = wired();
    expect(await table.invoke('local', 'board:read', [projectPath])).toMatchObject({ pullRequests: { card: { status: 'approved', url: null } }, runs: { card: PASSED }, underWay: { other: WORKING } });
    const board = emptyBoard();
    writeBoard(projectPath, addCard(board, { column: columnNamed(board, 'Todo'), card: 0 }, 'card', 'a card').board);
    expect(await table.invoke('local', 'board:peek', [projectPath])).toMatchObject({ pullRequests: { card: { status: 'approved', url: null } }, runs: { card: PASSED }, underWay: { other: WORKING } });
  });

  it('sends a board the screen wrote to origin behind the write', async () => {
    const { table, synced, projectPath } = wired();
    await table.invoke('local', 'board:write', [projectPath, emptyBoard(), emptyBoard()]);
    expect(synced).toEqual([projectPath]);
  });

  it('tells every screen but the writer that a page of notes changed', async () => {
    const { table, told, projectPath } = wired();
    await table.invoke('local', 'notes:write', [projectPath, 'hello']);
    expect(told).toEqual([['local', 'notes:change', projectPath]]);
  });

  // The lost move. The screen read the board, an agent then moved a card with the `board` command, and
  // the screen's next save — a rename, from the board it read before the move — must not put the card
  // back where it was.
  it('keeps a card the board command moved after the screen last read the file', async () => {
    const { table, projectPath } = wired();
    const empty = emptyBoard();
    const todo = columnNamed(empty, 'Todo');
    const withAgent = addCard(empty, { column: todo, card: 0 }, 'agent', 'agent card').board;
    const onScreen = addCard(withAgent, { column: todo, card: 1 }, 'mine', 'my card').board;
    writeBoard(projectPath, onScreen);

    const moved = runBoardCommand(readBoard(projectPath).board, ['move', 'agent', 'Review']);
    if (!moved.ok || moved.board === null) throw new Error('the move was refused');
    writeBoard(projectPath, moved.board);

    const renamed = renameCard(onScreen, selectionOf(onScreen, 'mine')!, 'renamed').board;
    const written = await table.invoke('couch', 'board:write', [projectPath, onScreen, renamed]) as Board;

    const onDisk = readBoard(projectPath).board;
    expect(onDisk.columns[selectionOf(onDisk, 'agent')!.column].name).toBe('Review');
    expect(onDisk.columns[selectionOf(onDisk, 'mine')!.column].cards[0].title).toBe('renamed');
    expect(written).toEqual(onDisk);
  });

  it('names the cards the person moved, into any column, and not one the board command moved meanwhile', async () => {
    const { table, moved, projectPath } = wired();
    const empty = emptyBoard();
    const todo = columnNamed(empty, 'Todo');
    const withAgent = addCard(empty, { column: todo, card: 0 }, 'agent', 'agent card').board;
    const onScreen = addCard(withAgent, { column: todo, card: 1 }, 'mine', 'my card').board;
    writeBoard(projectPath, moveCardById(onScreen, 'agent', columnNamed(onScreen, 'Review'))!);

    await table.invoke('local', 'board:write', [projectPath, onScreen, moveCardById(onScreen, 'mine', columnNamed(onScreen, 'Done'))!]);
    expect(moved).toEqual(['mine']);
  });

  // Null is what keeps your undo step: any other answer makes the screen read the board again.
  it('keeps a card saved blank and then given its title, and answers null', async () => {
    const { table, projectPath } = wired();
    writeBoard(projectPath, emptyBoard());
    const start = readBoard(projectPath).board;
    const blank = addCard(start, { column: columnNamed(start, 'Todo'), card: 0 }, 'new', '');
    const named = renameCard(blank.board, blank.selection, 'Buy milk').board;
    await table.invoke('local', 'board:write', [projectPath, start, blank.board]);
    const answer = await table.invoke('local', 'board:write', [projectPath, blank.board, named]);

    const onDisk = readBoard(projectPath).board;
    expect(onDisk.columns[selectionOf(onDisk, 'new')!.column]).toMatchObject({ name: 'Todo', cards: [{ title: 'Buy milk' }] });
    expect(answer).toBeNull();
  });
});

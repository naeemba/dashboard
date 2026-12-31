import { BACKLOG_COLUMN, backlogColumnIndex, listedColumn, pullRequestColumnIndex, type Board } from './board';
import { settingsPointingAt } from './column-changes';
import { PULL_REQUEST_SETTINGS, type ColumnTarget, type PullRequestSetting } from './column-type';

// What a column's name does, and what a change to the column ends or begins (board-decision-34), as its form and its
// command say it.

export const TARGET_LABELS: Record<ColumnTarget, string> = { working: 'While it works', pass: 'On pass', fail: 'On fail' };

const ARRIVING: Record<PullRequestSetting, string> = {
  pullRequestOpened: 'a card comes here when its pull request opens',
  pullRequestMerged: 'a card comes here when its pull request merges',
  pullRequestClosed: 'a card comes here when its pull request is closed without merging',
};

const UNPLACED = 'a new card with no column waits here';

const arrivals = (board: Board, index: number): string[] => PULL_REQUEST_SETTINGS
  .filter((setting) => pullRequestColumnIndex(board, setting) === index).map((setting) => ARRIVING[setting]);

// Backlog is the one name that still does something.
const isBacklog = (board: Board, name: string): boolean => {
  const index = listedColumn(board, name);
  return index !== -1 && listedColumn(board, BACKLOG_COLUMN) === index;
};

// All it does, by a setting or by its place: without a Backlog, the first not started column takes
// the cards that name none.
function workOf(board: Board, name: string): string[] {
  const index = listedColumn(board, name);
  return [...(backlogColumnIndex(board) === index ? [UNPLACED] : []), ...arrivals(board, index)];
}

// `next` is the board once the form is saved, null while it cannot be, and `name` is null for a new column.
export function nameNote(board: Board, name: string | null, next: Board | null, nextName: string): string | undefined {
  const was = name !== null && isBacklog(board, name);
  if (name === nextName) return was ? `By this name alone, ${UNPLACED}.` : undefined;
  // What the column does from now on by its place has not ended.
  if (was) return next !== null && workOf(next, nextName).includes(UNPLACED) ? undefined : `The name ${name} did this, and it ends: ${UNPLACED}.`;
  return next !== null && isBacklog(next, nextName) ? `By the new name alone, ${UNPLACED}.` : undefined;
}

// Why a column's agent runs nothing yet, or undefined.
export const modelNote = (agent: { name: string; needsModel: boolean } | undefined, model: string | undefined): string | undefined => (
  agent?.needsModel === true && model === undefined ? `${agent.name} starts nothing until a model is chosen.` : undefined);

const hasPullRequestSettings = (board: Board): boolean => PULL_REQUEST_SETTINGS.some((setting) => pullRequestColumnIndex(board, setting) !== -1);

export const pullRequestsNote = (board: Board): string | undefined => (hasPullRequestSettings(board) ? undefined
  : 'No column has one of these yet, so a pull request moves no card.');

// What a save of the column changed for pull requests in the rest of the board. `name` is null for a new column.
export function pullRequestChanges(before: Board, name: string | null, after: Board, nextName: string): string[] {
  const saved = after.columns[listedColumn(after, nextName)];
  const taken = PULL_REQUEST_SETTINGS.filter((setting) => saved[setting])
    .flatMap((setting) => before.columns.filter((column) => column.name !== name && column[setting]).map((column) => `${column.name} no longer has ${setting}: only one column can.`));
  return [
    ...(hasPullRequestSettings(before) && !hasPullRequestSettings(after) ? ['No column has a pull request setting now, so a pull request moves no card.'] : []),
    ...taken,
  ];
}

// The settings a deletion clears, as in "On pass of Doing, While it works of Ship".
function clearedBy(board: Board, name: string): string {
  return settingsPointingAt(board, name).map(({ column, setting }) => `${TARGET_LABELS[setting]} of ${column}`).join(', ');
}

export function deleteColumnQuestion(board: Board, name: string): string {
  const cleared = clearedBy(board, name);
  const ended = workOf(board, name);
  return [
    `Delete the column ${name}?`,
    ...(cleared === '' ? [] : [`These settings name it and are cleared: ${cleared}.`]),
    ...(ended.length === 0 ? [] : [`This ends: ${ended.join(', and ')}.`]),
  ].join(' ');
}

// `board` is the one from before.
export function columnDeletedNotice(board: Board, name: string): string {
  const cleared = clearedBy(board, name);
  return cleared === '' ? `${name} is deleted` : `${name} is deleted, and these settings that named it are cleared: ${cleared}`;
}

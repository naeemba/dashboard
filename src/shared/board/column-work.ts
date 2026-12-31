import { BACKLOG_COLUMN, backlogColumnIndex, DOING_COLUMN, hasPullRequestSettings, listedColumn, pullRequestColumnIndex, type Board } from './board';
import { settingsPointingAt } from './column-changes';
import { columnEntry } from './column-entry';
import { PULL_REQUEST_SETTINGS, type ColumnTarget, type PullRequestSetting } from './column-type';

// What a column's name does, and what a change to the column ends or begins (board-decision-34), as its form and its
// command say it.

export const TARGET_LABELS: Record<ColumnTarget, string> = { working: 'While it works', pass: 'On pass', fail: 'On fail' };

const ENTERING = { ship: 'a card moved here starts a worker', review: 'a card moved here is reviewed' };
const ARRIVING: Record<PullRequestSetting, string> = {
  pullRequestOpened: 'a card comes here when its pull request opens',
  pullRequestMerged: 'a card comes here when its pull request merges',
  pullRequestClosed: 'a card comes here when its pull request is closed without merging',
};

const UNPLACED = 'a new card with no column waits here';

const arrivals = (board: Board, index: number): string[] => PULL_REQUEST_SETTINGS
  .filter((setting) => pullRequestColumnIndex(board, setting) === index).map((setting) => ARRIVING[setting]);

// What the app does with the column for its name alone.
function workByName(board: Board, name: string): string[] {
  const index = listedColumn(board, name);
  if (index === -1) return [];
  const entry = columnEntry({ column: board.columns[index], source: 'user', autoLoop: true, projectBoard: true });
  return [
    ...(entry === 'ship' || entry === 'review' ? [ENTERING[entry]] : []),
    ...(listedColumn(board, BACKLOG_COLUMN) === index ? [UNPLACED] : []),
    ...(listedColumn(board, DOING_COLUMN) === index ? ['a card comes here when its work starts'] : []),
    ...(hasPullRequestSettings(board) ? [] : arrivals(board, index)),
  ];
}

// All it does, by its name, by a setting, or by its place: without a Backlog, the first not started column takes
// the cards that name none.
function workOf(board: Board, name: string): string[] {
  const index = listedColumn(board, name);
  return [...new Set([...workByName(board, name), ...(backlogColumnIndex(board) === index ? [UNPLACED] : []), ...arrivals(board, index)])];
}

// `next` is the board once the form is saved, null while it cannot be, and `name` is null for a new column.
export function nameNote(board: Board, name: string | null, next: Board | null, nextName: string): string | undefined {
  const before = name === null ? [] : workByName(board, name);
  if (name === nextName) return before.length === 0 ? undefined : `By this name alone, ${before.join(', and ')}.`;
  // What the column does from now on by a setting or its place has not ended.
  const kept = next === null ? [] : workOf(next, nextName);
  const ended = before.filter((work) => !kept.includes(work));
  const begun = next === null ? [] : workByName(next, nextName).filter((work) => !before.includes(work));
  const notes = [
    ...(ended.length === 0 ? [] : [`The name ${name} did this, and it ends: ${ended.join(', and ')}.`]),
    ...(begun.length === 0 ? [] : [`By the new name alone, ${begun.join(', and ')}.`]),
  ];
  return notes.length === 0 ? undefined : notes.join(' ');
}

// Why a column's agent runs nothing yet, or undefined.
export const modelNote = (agent: { name: string; needsModel: boolean } | undefined, model: string | undefined): string | undefined => (
  agent?.needsModel === true && model === undefined ? `${agent.name} starts nothing until a model is chosen.` : undefined);

const BY_NAME = 'pull requests go by the names Review, Done and Doing';

// The first setting turned on ends what the names do, for the whole board.
export const pullRequestsNote = (board: Board): string | undefined => (hasPullRequestSettings(board) ? undefined
  : `No column has one of these yet, so ${BY_NAME}. Turn one on and they go by these alone.`);

// What a save of the column changed for pull requests in the rest of the board. `name` is null for a new column.
export function pullRequestChanges(before: Board, name: string | null, after: Board, nextName: string): string[] {
  const [had, has] = [hasPullRequestSettings(before), hasPullRequestSettings(after)];
  const saved = after.columns[listedColumn(after, nextName)];
  const taken = PULL_REQUEST_SETTINGS.filter((setting) => saved[setting])
    .flatMap((setting) => before.columns.filter((column) => column.name !== name && column[setting]).map((column) => `${column.name} no longer has ${setting}: only one column can.`));
  return [
    ...(!had && has ? ['Pull requests no longer go by the names Review, Done and Doing: they go by the columns\' pull request settings alone.'] : []),
    ...(had && !has ? [`No column has a pull request setting now, so ${BY_NAME}.`] : []),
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

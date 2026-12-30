import type { Refused } from '../../shared/app/bridge';
import { isRecord } from '../../shared/app/is-record';
import {
  hasPullRequestSettings, isFinishedType, listedColumn, listedColumns, newColumn, spelledIn, writtenSettings, type Board, type Column,
} from '../../shared/board/board';
import { NEW_COLUMN_TYPE, withColumnAdded, withColumnPlaced, withColumnRenamed } from '../../shared/board/column-changes';
import { changedSettings } from '../../shared/board/board-merge';
import { COLUMN_TARGETS, PULL_REQUEST_SETTINGS, textToAgree, type ColumnMeaning, type ColumnTarget, type PullRequestSetting } from '../../shared/board/column-type';
import type { WelcomeAgent } from '../../shared/welcome/welcome';
import { markedRows, type SearchRow } from '../../shared/app/fuzzy';
import { agentNote } from '../agents/agent-menu';
import type { RowDrawing } from '../settings/settings-look';
import { nameNote, TARGET_LABELS } from './column-work';
import { shownInstruction } from './shown-instruction';

// What a column's form says and saves (board-decision-33); column-form-view.ts is its screen.

const SETTING_FIELDS = ['type', 'instruction', 'agent', 'model', ...COLUMN_TARGETS, ...PULL_REQUEST_SETTINGS] as const;
type SettingField = (typeof SETTING_FIELDS)[number];
type SettingsDraft = Pick<ColumnMeaning, SettingField>;
// What the form holds until it is saved. `after` is the column it stands right of, '' for the first place.
export type ColumnDraft = SettingsDraft & { name: string; after: string };
export type FormField = keyof ColumnDraft;

const settingsOf = (column: Column): SettingsDraft =>
  Object.fromEntries(SETTING_FIELDS.flatMap((field) => (column[field] === undefined ? [] : [[field, column[field]]]))) as SettingsDraft;

export function draftOf(board: Board, index: number): ColumnDraft {
  const column = board.columns[index];
  return { name: column.name, after: index === 0 ? '' : board.columns[index - 1].name, ...settingsOf(column) };
}

// Beside the column at `index`, or beside the last one of the board's own when that one is not.
export function newColumnDraft(board: Board, index: number): ColumnDraft {
  const own = listedColumns(board);
  return { name: '', after: (own[index] ?? own.at(-1))?.name ?? '', type: NEW_COLUMN_TYPE };
}

export const isChanged = (opened: ColumnDraft, draft: ColumnDraft): boolean => changedSettings(opened, draft).length > 0;

// A text box writes every line ending as \n, so a text opened there and left alone comes back changed.
const asBoxed = (text: string | undefined): string => (text ?? '').replace(/\r\n?/g, '\n').trim();

// One field changed. A text is kept trimmed, as the column reads it: main compares what was read by saving with
// that. An empty text is no text, and a model goes with the agent it was one of. An instruction
// that was only opened stays as it was: one taken as rewritten would count as read (readBySaving).
export function withField<Field extends FormField>(draft: ColumnDraft, field: Field, value: ColumnDraft[Field]): ColumnDraft {
  if (field === 'name' || field === 'after') return { ...draft, [field]: String(value).trim() };
  if (field === 'instruction' && asBoxed(value as string | undefined) === asBoxed(draft.instruction)) return draft;
  const kept = typeof value === 'string' ? value.trim() || undefined : value;
  return { ...draft, [field]: kept, ...(field === 'agent' && kept !== draft.agent && { model: undefined }) };
}

// Why no column can be added, or null. A file that cannot be read is never written over, so nothing would be saved.
export function addRefusal(board: Board, isProjectBoard: boolean): string | null {
  return isProjectBoard ? board.problem ?? null : 'Only a project\'s own board has columns to set up';
}

// Why a column has no form, or null.
export function formRefusal(board: Board, index: number, isProjectBoard: boolean): string | null {
  const refusal = addRefusal(board, isProjectBoard);
  if (refusal !== null) return refusal;
  const column = board.columns[index] as Column | undefined;
  if (column === undefined) return 'There is no such column on the board any more';
  return column.unlisted === true ? `${column.name} is not a column of this board: only a card names it` : null;
}

export const NO_NAME = 'A column needs a name';

// Why the column cannot have that name, or null. One name is one column, whatever its case.
export function nameRefusal(board: Board, name: string | null, wanted: string): string | null {
  if (wanted === name) return null;
  if (wanted === '') return NO_NAME;
  const other = board.columns[listedColumn(board, wanted)] as Column | undefined;
  return other === undefined || other.name === name ? null : `There is a column named ${other.name} already`;
}

// Why it cannot go to its new place, or null.
function placeRefusal(board: Board, opened: ColumnDraft, { name, after }: ColumnDraft): string | null {
  const isAsked = opened.name === '' || after !== opened.after;
  return !isAsked || after === '' || listedColumn(board, after) !== -1 ? null : `${after} is not on the board any more: choose another place for ${name}`;
}

// The board with the form's changes in its column, or why they cannot be saved; `name` is null for a new one. Laid
// over the column as it is now, field by field, so what was written to the file while the form was open stays. A
// value the column could not read goes, and a field this version does not know stays.
export function withDraft(board: Board, name: string | null, opened: ColumnDraft, draft: ColumnDraft): Board | Refused {
  const refusal = (name === null ? addRefusal(board, true) : formRefusal(board, listedColumn(board, name), true))
    ?? nameRefusal(board, name, draft.name) ?? placeRefusal(board, opened, draft);
  if (refusal !== null) return { refused: refusal };
  const named = name === null ? withColumnAdded(board, draft.name, draft.after) : withColumnRenamed(board, name, draft.name);
  const placed = draft.after === opened.after ? named : withColumnPlaced(named, draft.name, draft.after);
  const column = placed.columns[listedColumn(placed, draft.name)];
  const changed = changedSettings(opened, draft).filter(isSettingField);
  const fields: SettingsDraft = { ...settingsOf(column), ...Object.fromEntries(changed.map((field) => [field, draft[field]])) };
  const columns = placed.columns.map((each) => (each === column ? withSettings(each, fields) : withoutTaken(each, fields)));
  return columns.every((each, at) => each === placed.columns[at]) ? placed : { ...placed, columns };
}

// Why the column cannot be taken off, or null. `isRunning` is whether a run of it is on, its card sitting in another
// column: that run could bring its card back to no column. So could a ship from it that is not back, `isShipping`.
export function deleteRefusal(board: Board, name: string, { isRunning, isShipping }: { isRunning: boolean; isShipping: boolean }): string | null {
  const refusal = formRefusal(board, listedColumn(board, name), true);
  if (refusal !== null) return refusal;
  const { length } = board.columns[listedColumn(board, name)].cards;
  if (length > 0) return `${name} has ${length === 1 ? 'a card' : `${length} cards`}, counting those not shown: move ${length === 1 ? 'it' : 'them'} to another column first`;
  if (isRunning) return `A run of ${name} is not over: its card sits in another column meanwhile`;
  if (isShipping) return `A ship from ${name} is not back yet: its card comes home to it`;
  return listedColumns(board).length === 1 ? 'A board needs at least one column' : null;
}

const isSettingField = (field: string): field is SettingField => SETTING_FIELDS.some((each) => each === field);

function withSettings(column: Column, fields: SettingsDraft): Column {
  // A column with nothing saved about it has the type its name says, and saving that is no change.
  const written = writtenSettings(column);
  const before = isRecord(written) ? written : {};
  const order = [...Object.keys(before), ...SETTING_FIELDS.filter((field) => !(field in before))];
  const settings = Object.fromEntries(order.map((field) => [field, isSettingField(field) ? fields[field] : before[field]]).filter(([, value]) => value !== undefined));
  return JSON.stringify(settings) === JSON.stringify(written) ? column : newColumn(column.name, column.cards, settings);
}

// Only one column can have each pull request setting, so the one it is on now loses it.
function withoutTaken(column: Column, taken: SettingsDraft): Column {
  const lost = PULL_REQUEST_SETTINGS.filter((setting) => taken[setting] && column[setting]);
  if (lost.length === 0 || !isRecord(column.settings)) return column;
  return newColumn(column.name, column.cards, Object.fromEntries(Object.entries(column.settings).filter(([field]) => !lost.some((setting) => setting === field))));
}

// What the person has read by saving (board-decision-24): a text they wrote here, or one whose agent alone they
// chose, which counts only when they had read it before (`changedFrom`). Null when they changed neither, and
// for a text holding what the form's box cannot show: that one is still shown before its first run.
export function readBySaving(opened: ColumnDraft, draft: ColumnDraft): { instruction: string; changedFrom?: string } | null {
  const { instruction } = draft;
  if (instruction === undefined) return null;
  const text = textToAgree({ ...draft, instruction });
  if (instruction !== opened.instruction) return shownInstruction(text) === text ? { instruction: text } : null;
  const before = textToAgree({ ...opened, instruction });
  return before === text ? null : { instruction: text, changedFrom: before };
}

// One row the arrows walk: the field it sets, or what it does to the column, and how it is drawn.
export type FormRow = { field: FormField | 'delete'; drawing: RowDrawing };
type FormGroup = { title: string; note?: string; rows: FormRow[] };

const TARGET_ABOUT: Record<ColumnTarget, string> = {
  working: 'Where the card sits until the agent is done.',
  pass: 'Where the card goes when the agent reports that it passed.',
  fail: 'Where the card goes when the agent reports that it failed.',
};
const NO_TARGET = 'stays here';
const PULL_REQUEST_ROWS: Record<PullRequestSetting, string> = {
  pullRequestOpened: 'When it opens', pullRequestMerged: 'When it merges', pullRequestClosed: 'When it is closed without merging',
};
const NO_AGENT = 'your workers\' agent';
const NO_MODEL = 'the agent\'s own';

const chosen = (value: string | undefined, none: string) => ({ text: value ?? none, isUnset: value === undefined });

const agentCalled = (agents: readonly WelcomeAgent[], id: string | undefined): WelcomeAgent | undefined => agents.find((agent) => agent.id === id);

// Why the model cannot be changed, or null. One written by hand without its agent can still be taken away.
export const modelRefusal = ({ agent, model }: ColumnDraft): string | null =>
  (agent === undefined && model === undefined ? 'Choose the agent first: a model is one of that agent\'s.' : null);

// `agents` are those heard of so far, none before a list of them was opened.
export function formGroups(board: Board, name: string | null, opened: ColumnDraft, draft: ColumnDraft, agents: readonly WelcomeAgent[]): FormGroup[] {
  const next = withDraft(board, name, opened, draft);
  const agent = agentCalled(agents, draft.agent);
  const modelDrawing = agent?.needsModel && draft.model === undefined
    ? { about: `${agent.name} starts nothing until a model is chosen.`, ...chosen(undefined, 'none') }
    : chosen(draft.model, NO_MODEL);
  const targetRow = (field: ColumnTarget): FormRow =>
    ({ field, drawing: { label: TARGET_LABELS[field], about: TARGET_ABOUT[field], control: 'list', ...chosen(draft[field], NO_TARGET) } });
  const pullRequestRow = (field: PullRequestSetting): FormRow => {
    const other = board.columns.find((column) => column.name !== name && column[field]);
    const about = other === undefined ? undefined : draft[field] ? `Saving takes this from ${other.name}.` : `On for ${other.name} now. Only one column can have it.`;
    return { field, drawing: { label: PULL_REQUEST_ROWS[field], about, control: 'switch', text: draft[field] ? 'on' : 'off', isOn: draft[field] === true } };
  };
  return [
    {
      title: 'Column',
      rows: [
        { field: 'name', drawing: { label: 'Name', about: nameNote(board, name, 'refused' in next ? null : next, draft.name), control: 'value', ...chosen(draft.name || undefined, 'none yet') } },
        { field: 'type', drawing: { label: 'Type', about: 'What a card in it is: waiting, under way, done, or not to be done.', control: 'list', text: draft.type } },
        { field: 'after', drawing: { label: 'Place', control: 'list', text: placeWords(draft.after) } },
      ],
    },
    {
      title: 'Agent',
      rows: [
        { field: 'instruction', drawing: { label: 'Instruction', about: 'What an agent is told to do with each card that enters: a skill to run, or the work in plain words.', control: 'text', ...chosen(draft.instruction, 'none') } },
        { field: 'agent', drawing: { label: 'Agent', control: 'list', ...chosen(draft.agent, NO_AGENT) } },
        { field: 'model', drawing: { label: 'Model', control: 'list', ...modelDrawing } },
      ],
    },
    { title: 'Where the card goes', rows: [targetRow('working'), targetRow('pass'), targetRow('fail')] },
    {
      title: 'Cards come here from their pull request',
      // Said while it is so: the first of these turned on ends what the names do, for the whole board.
      ...(!hasPullRequestSettings(board) && { note: 'No column has one of these yet, so pull requests go by the names Review, Done and Doing. Turn one on and they go by these alone.' }),
      rows: PULL_REQUEST_SETTINGS.map(pullRequestRow),
    },
    ...(name === null ? [] : [{
      title: 'Delete',
      rows: [{ field: 'delete' as const, drawing: { label: 'Delete this column', about: 'Only one without cards. The settings that name it are cleared.', control: 'delete' as const, text: 'Delete' } }],
    }]),
  ];
}

const placeWords = (after: string): string => (after === '' ? 'first' : `after ${after}`);

export function placeRows(board: Board, name: string | null, on: string, query: string): SearchRow<string>[] {
  const others = listedColumns(board).filter((column) => column.name !== name);
  return markedRows(['', ...others.map((column) => column.name)], on, placeWords, query);
}

// The column a target names, as the board spells it: a name is one column whatever its case. '' for none.
export const columnSpelled = (board: Board, target: string | undefined): string => spelledIn(board.columns.map((column) => column.name), target ?? '');

// The columns a card can be sent to from this one, and none first, as ''. A card at work sits in no column that
// says it is done (ownProblem in board.ts).
export function targetRows(board: Board, name: string | null, field: ColumnTarget, on: string | undefined, query: string): SearchRow<string>[] {
  const columns = listedColumns(board).filter((column) => column.name !== name && !(field === 'working' && isFinishedType(column.type)));
  return markedRows(['', ...columns.map((column) => column.name)], columnSpelled(board, on), (each) => each || NO_TARGET, query);
}

// Said once the agents have come, as before that none is known.
const unknownNote = (agents: readonly WelcomeAgent[]): string => (agents.length === 0 ? '' : 'Not known here');

export function agentRows(agents: readonly WelcomeAgent[], on: string | undefined, query: string): SearchRow<string>[] {
  const known = new Map(agents.map((agent) => [agent.id, [agent.name, agentNote(agent)].filter(Boolean).join('. ')]));
  if (on !== undefined && !known.has(on)) known.set(on, unknownNote(agents));
  return markedRows(['', ...known.keys()], on ?? '', (each) => each || NO_AGENT, query, (each) => known.get(each) ?? '');
}

// Why the list has no models of the agent, or '' when it has.
export function modelsNote(agents: readonly WelcomeAgent[], id: string | undefined): string {
  if (id === undefined) return '';
  const agent = agentCalled(agents, id);
  if (agent === undefined) return unknownNote(agents);
  return agent.models.length > 0 ? '' : agentNote(agent);
}

// The models that agent says it has, and what is typed when none is called that: a board is shared, and an agent
// can have a model on another computer that it has not on this one. An agent that needs a model has no row for none.
export function modelRows(agents: readonly WelcomeAgent[], id: string | undefined, on: string | undefined, query: string): SearchRow<string>[] {
  const agent = agentCalled(agents, id);
  const goesTo = new Map(agent?.models.map((model) => [model.id, model.goesTo]));
  const note = modelsNote(agents, id);
  const names = [...new Set([...(agent?.needsModel ? [] : ['']), ...(on === undefined ? [] : [on]), ...goesTo.keys()])];
  const typed = query.trim();
  const rows = markedRows(names, on ?? '', (each) => each || NO_MODEL, query, (each) => goesTo.get(each) ?? note);
  return id === undefined || typed === '' || names.includes(typed) ? rows : [...rows, { name: `Use "${typed}"`, detail: 'not in the list', choice: typed }];
}

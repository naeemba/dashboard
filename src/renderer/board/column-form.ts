import type { Refused } from '../../shared/app/bridge';
import { isRecord } from '../../shared/app/is-record';
import {
  hasPullRequestSettings, isFinishedType, listedColumn, newColumn, spelledIn, writtenSettings, type Board, type Column,
} from '../../shared/board/board';
import { changedSettings } from '../../shared/board/board-merge';
import { COLUMN_TARGETS, PULL_REQUEST_SETTINGS, textToAgree, type ColumnMeaning, type PullRequestSetting } from '../../shared/board/column-type';
import type { WelcomeAgent } from '../../shared/welcome/welcome';
import { markedRows, type SearchRow } from '../../shared/app/fuzzy';
import { agentNote } from '../agents/agent-menu';
import type { RowDrawing } from '../settings/settings-look';
import { shownInstruction } from './shown-instruction';

// What a column's form says and saves (board-decision-33); column-form-view.ts is its screen.

const FORM_FIELDS = ['type', 'instruction', 'agent', 'model', ...COLUMN_TARGETS, ...PULL_REQUEST_SETTINGS] as const;
export type FormField = (typeof FORM_FIELDS)[number];
export type ColumnTarget = (typeof COLUMN_TARGETS)[number];
// What the form holds until it is saved.
export type ColumnDraft = Pick<ColumnMeaning, FormField>;

export function draftOf(column: Column): ColumnDraft {
  return Object.fromEntries(FORM_FIELDS.flatMap((field) => (column[field] === undefined ? [] : [[field, column[field]]]))) as ColumnDraft;
}

export const isChanged = (opened: ColumnDraft, draft: ColumnDraft): boolean => changedSettings(opened, draft).length > 0;

// A text box writes every line ending as \n, so a text opened there and left alone comes back changed.
const asBoxed = (text: string | undefined): string => (text ?? '').replace(/\r\n?/g, '\n').trim();

// One field changed. A text is kept trimmed, as the column reads it: main compares what was read by saving with
// that. An empty text is no text, and a model goes with the agent it was one of. An instruction
// that was only opened stays as it was: one taken as rewritten would count as read (readBySaving).
export function withField<Field extends FormField>(draft: ColumnDraft, field: Field, value: ColumnDraft[Field]): ColumnDraft {
  if (field === 'instruction' && asBoxed(value as string | undefined) === asBoxed(draft.instruction)) return draft;
  const kept = typeof value === 'string' ? value.trim() || undefined : value;
  return { ...draft, [field]: kept, ...(field === 'agent' && kept !== draft.agent && { model: undefined }) };
}

// Why a column has no form, or null. A file that cannot be read is never written over, so nothing would be saved.
export function formRefusal(board: Board, index: number, isProjectBoard: boolean): string | null {
  if (!isProjectBoard) return 'Only a project\'s own board has columns to set up';
  if (board.problem !== undefined) return board.problem;
  const column = board.columns[index] as Column | undefined;
  if (column === undefined) return 'There is no such column on the board any more';
  return column.unlisted === true ? `${column.name} is not a column of this board: only a card names it` : null;
}

// The board with the form's changes in its column, or why they cannot be saved. Laid over the column as it is
// now, field by field, so what was written to the file while the form was open stays. A value the column could
// not read goes, and a field this version does not know stays.
export function withDraft(board: Board, name: string, opened: ColumnDraft, draft: ColumnDraft): Board | Refused {
  const refusal = formRefusal(board, listedColumn(board, name), true);
  if (refusal !== null) return { refused: refusal };
  const column = board.columns[listedColumn(board, name)];
  const changed = changedSettings(opened, draft).filter(isFormField);
  const fields: ColumnDraft = { ...draftOf(column), ...Object.fromEntries(changed.map((field) => [field, draft[field]])) };
  const columns = board.columns.map((each) => (each === column ? withSettings(each, fields) : withoutTaken(each, fields)));
  return columns.every((each, at) => each === board.columns[at]) ? board : { ...board, columns };
}

const isFormField = (field: string): field is FormField => FORM_FIELDS.some((each) => each === field);

function withSettings(column: Column, fields: ColumnDraft): Column {
  // A column with nothing saved about it has the type its name says, and saving that is no change.
  const written = writtenSettings(column);
  const before = isRecord(written) ? written : {};
  const order = [...Object.keys(before), ...FORM_FIELDS.filter((field) => !(field in before))];
  const settings = Object.fromEntries(order.map((field) => [field, isFormField(field) ? fields[field] : before[field]]).filter(([, value]) => value !== undefined));
  return JSON.stringify(settings) === JSON.stringify(written) ? column : newColumn(column.name, column.cards, settings);
}

// Only one column can have each pull request setting, so the one it is on now loses it.
function withoutTaken(column: Column, taken: ColumnDraft): Column {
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

// One row the arrows walk: the field it sets and how it is drawn.
export type FormRow = { field: FormField; drawing: RowDrawing };
type FormGroup = { title: string; note?: string; rows: FormRow[] };

const TARGET_ROWS: Record<ColumnTarget, { label: string; about: string; none: string }> = {
  working: { label: 'While it works', about: 'Where the card sits until the agent is done.', none: 'stays here' },
  pass: { label: 'On pass', about: 'Where the card goes when the agent reports that it passed.', none: 'stays here' },
  fail: { label: 'On fail', about: 'Where the card goes when the agent reports that it failed.', none: 'stays here' },
};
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
export function formGroups(board: Board, name: string, draft: ColumnDraft, agents: readonly WelcomeAgent[]): FormGroup[] {
  const agent = agentCalled(agents, draft.agent);
  const modelDrawing = agent?.needsModel && draft.model === undefined
    ? { about: `${agent.name} starts nothing until a model is chosen.`, ...chosen(undefined, 'none') }
    : chosen(draft.model, NO_MODEL);
  const targetRow = (field: ColumnTarget): FormRow => {
    const { label, about, none } = TARGET_ROWS[field];
    return { field, drawing: { label, about, control: 'list', ...chosen(draft[field], none) } };
  };
  const pullRequestRow = (field: PullRequestSetting): FormRow => {
    const other = board.columns.find((column) => column.name !== name && column[field]);
    const about = other === undefined ? undefined : draft[field] ? `Saving takes this from ${other.name}.` : `On for ${other.name} now. Only one column can have it.`;
    return { field, drawing: { label: PULL_REQUEST_ROWS[field], about, control: 'switch', text: draft[field] ? 'on' : 'off', isOn: draft[field] === true } };
  };
  return [
    { title: 'Column', rows: [{ field: 'type', drawing: { label: 'Type', about: 'What a card in it is: waiting, under way, done, or not to be done.', control: 'list', text: draft.type } }] },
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
  ];
}

// The column a target names, as the board spells it: a name is one column whatever its case. '' for none.
export const columnSpelled = (board: Board, target: string | undefined): string => spelledIn(board.columns.map((column) => column.name), target ?? '');

// The columns a card can be sent to from this one, and none first, as ''. A card at work sits in no column that
// says it is done (ownProblem in board.ts).
export function targetRows(board: Board, name: string, field: ColumnTarget, on: string | undefined, query: string): SearchRow<string>[] {
  const columns = board.columns.filter((column) => column.unlisted !== true && column.name !== name && !(field === 'working' && isFinishedType(column.type)));
  return markedRows(['', ...columns.map((column) => column.name)], columnSpelled(board, on), (each) => each || TARGET_ROWS[field].none, query);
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

import { hasPullRequestSettings, listedColumn, listedColumns, type Board } from '../../shared/board/board';
import { columnSpelled, formRefusal, targetColumns, withDraft, type ColumnDraft, type FormField } from '../../shared/board/column-draft';
import { PULL_REQUEST_SETTINGS, textToAgree, type ColumnTarget, type PullRequestSetting } from '../../shared/board/column-type';
import type { WelcomeAgent } from '../../shared/welcome/welcome';
import { markedRows, type SearchRow } from '../../shared/app/fuzzy';
import { agentNote } from '../agents/agent-menu';
import type { RowDrawing } from '../settings/settings-look';
import { nameNote, TARGET_LABELS } from '../../shared/board/column-work';
import { shownInstruction } from './shown-instruction';

// What a column's form says and saves (board-decision-33); column-draft.ts is what a save
// writes, and column-form-view.ts its screen.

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

// The columns a card can be sent to from this one, and none first, as ''.
export function targetRows(board: Board, name: string | null, field: ColumnTarget, on: string | undefined, query: string): SearchRow<string>[] {
  return markedRows(['', ...targetColumns(board, name, field)], columnSpelled(board, on), (each) => each || NO_TARGET, query);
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

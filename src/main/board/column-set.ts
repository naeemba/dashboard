import type { Refused } from '../../shared/app/bridge';
import { columnNamed, isColumnNamed, listedColumn, ownProblem, writtenSettings, type Board } from '../../shared/board/board';
import { draftOf, modelRefusal, newColumnDraft, placeColumns, targetColumns, withDraft, withField, type ColumnDraft, type FormField } from '../../shared/board/column-draft';
import { COLUMN_TARGETS, COLUMN_TYPES } from '../../shared/board/column-type';
import { modelNote, nameNote, pullRequestChanges } from '../../shared/board/column-work';
import { isWorker, paneFromId } from '../../shared/panes/terminals';
import { RECIPES } from '../agents/recipes/recipes';
import { readFlagMap } from '../command/flags';
import type { CommandResult } from './board-cli';

// `board column set`: a column's form as a command (board-decision-38).

// In the order they are laid on the draft: a model is one of the agent named before it.
const FIELDS: Readonly<Record<string, FormField>> = {
  name: 'name', after: 'after', type: 'type', instruction: 'instruction', agent: 'agent', model: 'model', working: 'working', pass: 'pass', fail: 'fail',
  'pull-request-opened': 'pullRequestOpened', 'pull-request-merged': 'pullRequestMerged', 'pull-request-closed': 'pullRequestClosed',
};
export const COLUMN_FLAGS: readonly string[] = Object.keys(FIELDS);

// Why the command may not set up columns where it runs, or null. `role` is what the app told an agent in the
// sandbox that it is; any other is known by its pane.
export function columnSetRefusal(pane: string | undefined, role: string): string | null {
  const isFromWorker = role === 'worker' || (pane !== undefined && isWorker(paneFromId(pane).index));
  return isFromWorker ? 'Only main sets up the board\'s columns. Say in your last message what the column needs.' : null;
}

const oneOf = (flag: string, typed: string, choices: readonly string[]): Refused =>
  ({ refused: `--${flag} cannot be "${typed}"; it takes ${choices.map((choice) => `"${choice}"`).join(', ')}` });

// The value as the form would have it chosen from its list, or why it is not in that list.
function valueOf(board: Board, name: string | null, draft: ColumnDraft, flag: string, typed: string): { value: string | true | undefined } | Refused {
  const field = FIELDS[flag];
  const target = COLUMN_TARGETS.find((each) => each === field);
  if (field === 'type') return COLUMN_TYPES.some((type) => type === typed) ? { value: typed } : oneOf(flag, typed, COLUMN_TYPES);
  if (field.startsWith('pullRequest')) return typed === 'on' || typed === 'off' ? { value: typed === 'on' || undefined } : oneOf(flag, typed, ['on', 'off']);
  if (typed === '') return { value: typed };
  if (field === 'after' || target !== undefined) {
    const columns = target === undefined ? placeColumns(board, name) : targetColumns(board, name, target);
    const value = columns.find((column) => isColumnNamed(column, typed));
    return value === undefined ? oneOf(flag, typed, [...columns, '']) : { value };
  }
  if (field === 'agent' && typed !== draft.agent && !RECIPES.some(({ id }) => id === typed)) return oneOf(flag, typed, [...RECIPES.map(({ id }) => id), '']);
  const refused = field === 'model' ? modelRefusal(draft) : null;
  return refused === null ? { value: typed } : { refused };
}

export function setColumn(board: Board, words: readonly string[]): CommandResult {
  const read = readFlagMap(words, COLUMN_FLAGS);
  if ('message' in read) return { ok: false, message: read.message };
  const [verb, typedName, ...extra] = read.positional;
  if (verb !== 'set' || typedName === undefined || extra.length > 0) return { ok: false, message: 'usage: board column set "<column>" [--<field> <value>]...; board column --help lists the fields' };
  const at = listedColumn(board, typedName);
  const name = at === -1 ? null : board.columns[at].name;
  if (name === null && read.flags.has('name')) return { ok: false, message: `no column called ${typedName} to rename` };
  const opened = name === null ? newColumnDraft(board, -1) : draftOf(board, at);
  let draft = name === null ? withField(opened, 'name', typedName) : opened;
  for (const flag of COLUMN_FLAGS) {
    const typed = read.flags.get(flag);
    if (typed === undefined) continue;
    const chosen = valueOf(board, name, draft, flag, typed);
    if ('refused' in chosen) return { ok: false, message: chosen.refused };
    draft = withField(draft, FIELDS[flag], chosen.value as ColumnDraft[FormField]);
  }
  const next = withDraft(board, name, opened, draft);
  if ('refused' in next) return { ok: false, message: next.refused };
  const index = listedColumn(next, draft.name);
  // What the form shows of it before and after a save, and each other column the change broke: the board draws that
  // problem in its column, where main never looks.
  const notes = [
    ownProblem(next, index),
    ...next.columns.map(({ name: other }, each) => (each === index || ownProblem(board, columnNamed(board, other)) !== null ? null : ownProblem(next, each))),
    draft.name === name ? undefined : nameNote(board, name, next, draft.name),
    modelNote(RECIPES.find(({ id }) => id === draft.agent), draft.model),
    ...pullRequestChanges(board, name, next, draft.name),
  ].filter((note) => typeof note === 'string');
  const outcome = name === null ? 'added' : next === board ? 'already so' : 'changed';
  const output = [`${draft.name}  ·  ${outcome}  ·  ${JSON.stringify(writtenSettings(next.columns[index]))}`, ...notes].join('\n');
  return { ok: true, output, board: next === board ? null : next };
}

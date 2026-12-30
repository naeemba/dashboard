import { isRecord } from '../app/is-record';
import { RUN_VERDICTS } from './column-run';

// What a column means (board-decision-21): the app asks a column's type, never its name. `not started`
// waits, `in progress` is under way, `finished` is done, and `cancelled` will not be done and counts in
// no milestone total.
export const COLUMN_TYPES = ['not started', 'in progress', 'finished', 'cancelled'] as const;
export type ColumnType = typeof COLUMN_TYPES[number];

// The file a column's settings are in, and its path as a person is told of it.
export const COLUMN_SETTINGS_FILE = 'column-settings.json';
const COLUMN_SETTINGS_PATH = `.dashboard/board/${COLUMN_SETTINGS_FILE}`;

// The one place a name still says a type: a column with nothing saved about it, as on every board from
// before there were types.
const TYPES_BY_NAME: ReadonlyMap<string, ColumnType> = new Map([
  ['backlog', 'not started'], ['todo', 'not started'], ['done', 'finished'], ['cancelled', 'cancelled'],
]);

export function typeFromName(name: string): ColumnType {
  return TYPES_BY_NAME.get(name.trim().toLowerCase()) ?? 'in progress';
}

function isColumnType(value: unknown): value is ColumnType {
  return COLUMN_TYPES.some((type) => type === value);
}

// What a column can say of its cards' pull requests. Together they are the whole board's: a board with any of
// them moves its cards by these alone, and one with none by the names Review, Done and Doing.
export const PULL_REQUEST_SETTINGS = ['pullRequestOpened', 'pullRequestMerged', 'pullRequestClosed'] as const;
export type PullRequestSetting = (typeof PULL_REQUEST_SETTINGS)[number];

export type ColumnMeaning = {
  type: ColumnType;
  // The column's entry in the settings file as it was read, mistakes and all, so writing the board
  // puts back what the person wrote. Absent for a column with none.
  settings?: unknown;
  // What is wrong with that entry, naming the file and the field. Such a column starts nothing.
  problem?: string;
  // The text given to an agent for each card that enters the column (board-decision-23). There even when
  // the settings have a mistake, so a column asked to start something says why it does not.
  instruction?: string;
  // The columns a card goes to when that agent reports pass and fail. The card stays without one.
  pass?: string;
  fail?: string;
  // The column a card sits in while that agent works on it, starting nothing there (board-decision-32).
  working?: string;
  // The agent that runs the instruction, by its recipe's id, and a model in that agent's own words. The
  // project's own for workers without one.
  agent?: string;
  model?: string;
} & {
  // Whether a card comes to the column when its pull request does that (board-decision-28). Only ever true.
  [setting in PullRequestSetting]?: true;
};

// The settings that name another column of the board.
export const COLUMN_TARGETS = [...RUN_VERDICTS, 'working'] as const;
export type ColumnTarget = (typeof COLUMN_TARGETS)[number];
const TEXT_SETTINGS = ['instruction', ...COLUMN_TARGETS, 'agent', 'model'] as const;
const SETTINGS: ReadonlySet<string> = new Set(['type', ...TEXT_SETTINGS, ...PULL_REQUEST_SETTINGS]);

function hasWords(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

// The board's own mistake is worded here too, so the two name the file and the field one way.
export function columnMistake(name: string, mistakes: readonly string[]): string {
  return `${COLUMN_SETTINGS_PATH}: ${mistakes.map((mistake) => `columns.${name}${mistake}`).join('; ')}`;
}

const isNoSwitch = (value: unknown): boolean => value !== undefined && typeof value !== 'boolean';

// Whether the entry has a pull request setting that says neither yes nor no.
export function hasUnclearPullRequest(settings: unknown): boolean {
  return isRecord(settings) && PULL_REQUEST_SETTINGS.some((field) => isNoSwitch(settings[field]));
}

// A field this version does not know is a mistake too: a misspelt one would otherwise do nothing in
// silence, and one from a newer version asks for something this one cannot do.
function mistakesIn(settings: unknown): string[] {
  if (!isRecord(settings)) return [' must be an object, like { "type": "finished" }'];
  const others = [
    ...TEXT_SETTINGS.filter((field) => settings[field] !== undefined && !hasWords(settings[field])).map((field) => `.${field} must be text`),
    // Which agent the project's own is differs from one computer to the next, and so would what the model means.
    ...(settings.model !== undefined && settings.agent === undefined ? ['.model needs the agent it is a model of, in "agent"'] : []),
    ...PULL_REQUEST_SETTINGS.filter((field) => isNoSwitch(settings[field])).map((field) => `.${field} must be true or false`),
    ...Object.keys(settings).filter((field) => !SETTINGS.has(field)).map((field) => `.${field} is not a setting of a column`),
  ];
  if (isColumnType(settings.type)) return others;
  const found = settings.type === undefined ? 'and is missing' : `not ${JSON.stringify(settings.type)}`;
  return [`.type must be one of ${COLUMN_TYPES.map((type) => `"${type}"`).join(', ')}, ${found}`, ...others];
}

// A column whose type cannot be read has the one its name says until it is mended.
export function columnMeaning(name: string, settings?: unknown): ColumnMeaning {
  if (settings === undefined) return { type: typeFromName(name) };
  const read = isRecord(settings) ? settings : {};
  const meaning: ColumnMeaning = { type: isColumnType(read.type) ? read.type : typeFromName(name), settings };
  for (const field of TEXT_SETTINGS) {
    const value = read[field];
    if (hasWords(value)) meaning[field] = value.trim();
  }
  for (const field of PULL_REQUEST_SETTINGS) if (read[field] === true) meaning[field] = true;
  const mistakes = mistakesIn(settings);
  return mistakes.length === 0 ? meaning : { ...meaning, problem: columnMistake(name, mistakes) };
}

// What the person agrees to before the column's first run on this computer (board-decision-24): the instruction,
// and the agent and model it names, since those say who gets the project's code.
export function textToAgree({ instruction, agent, model }: Pick<ColumnMeaning, 'agent' | 'model'> & { instruction: string }): string {
  if (agent === undefined) return instruction;
  return `${instruction}\n\nRun by the agent ${agent}${model === undefined ? '' : `, on its model ${model}`}.`;
}

import type { Channels } from '../app/channels';
import { isRecord } from '../../shared/app/is-record';
import type { Refused } from '../../shared/app/bridge';
import type { Board } from '../../shared/board/board';
import type { MoveSource } from '../../shared/board/column-entry';
import { BOARD_REQUEST, wholeId } from '../board/board-cli';
import { crossProjectRefusal } from '../workers/cross-project';
import { readFlagWords } from '../command/flags';
import { answered, refused, type SessionReply, type SessionRequest } from '../workers/session-cli';

// What an action is, and the one place each is bound to its two doors: an IPC channel for the screen
// and a verb of `dashboard board` for the command. docs/actions/README.md says why actions live in main
// and why the wiring is written once here rather than beside each door.
//
// An action is named `<noun>.<verb>`. Its channel is `<noun>:<verb>` (app-rule-1) and its command is
// `dashboard board <verb> <id> ...`, the words after the verb named in `words`, in order.

// A board verb's flags, after its words: a switch reads as true, a value as its word (readFlagWords).
type ActionFlags = Readonly<Record<string, 'switch' | 'value'>>;

// What an action that takes a card id reads the project's board through, to make a short id whole.
export type CardIdPorts = { board(projectPath: string): Board | null };

export type Action<Ports, Input, Result extends { output: string }> = {
  name: string;
  // The command's positional words after the project folder, read into the input under these names.
  words: readonly string[];
  flags?: ActionFlags;
  // Set on one that starts and changes nothing, so any project's main may ask it.
  onlyAsks?: true;
  // The raw fields holding a card id, made whole before `input` reads them (wholeCardIds). Only an
  // action whose ports read the board can name one; card-ids.test.ts fails an action that takes a card
  // id without them.
  cardIds?: Ports extends CardIdPorts ? readonly (keyof Input & string)[] : never;
  // The one check of what came in, at the edge, whichever door it came through. `source` is set by
  // the door, never by the caller: the screen is always 'user' and the command always 'command'.
  input(raw: Record<string, unknown>): Input | Refused;
  run(ports: Ports, input: Input): Promise<Result | Refused>;
};

export function action<Ports, Input, Result extends { output: string }>(
  name: string,
  spec: Omit<Action<Ports, Input, Result>, 'name'>,
): Action<Ports, Input, Result> {
  return { name, ...spec };
}

// An action with its ports, as main hands it to the doors.
export type BoundAction<Result extends { output: string } = { output: string }> = {
  name: string;
  words: readonly string[];
  flags?: ActionFlags;
  onlyAsks?: true;
  call(raw: Record<string, unknown>): Promise<Result | Refused>;
};

export function bind<Ports, Input, Result extends { output: string }>(
  definition: Action<Ports, Input, Result>,
  ports: NoInfer<Ports>,
): BoundAction<Result> {
  const board = (projectPath: string) => (ports as CardIdPorts).board(projectPath);
  return {
    name: definition.name,
    words: definition.words,
    flags: definition.flags,
    onlyAsks: definition.onlyAsks,
    // Nothing is awaited before `run` starts, so everything a run does before its own first await is
    // done when `call` returns. pane.dispatch and pane.restore are written to it: a restart goes on to
    // start the mains its workers report to off what they set. So is browser.open's popup: the view
    // it makes takes the window the page opened (browser-views.ts). An await here breaks both.
    async call(raw) {
      const { cardIds } = definition;
      const whole = cardIds === undefined ? raw : wholeCardIds(raw, cardIds, board);
      if (isRefused(whole)) return whole;
      const input = definition.input(whole);
      if (isRefused(input)) return input;
      return definition.run(ports, input);
    },
  };
}

// One card id made whole as bind makes an action's, for a door that is no action's: `pane run --card`
// and `pane landed --card`.
export function wholeCardId(projectPath: string, card: string, board: (projectPath: string) => Board | null): string | Refused {
  const read = WHOLE_ID.test(card) ? null : board(projectPath);
  return read === null ? card : madeWhole(read, card);
}

// A whole id names one card or none, so only a shorter one needs the board read.
const WHOLE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function madeWhole(board: Board, id: string): string | Refused {
  const whole = wholeId(board, id);
  return typeof whole === 'string' ? whole : { refused: whole.message };
}

// The one card-id reader: each of `fields` made whole against the board of raw.projectPath (wholeId),
// so a short id from any door, the screen, the command, an MCP tool or a sweep, is the card before the
// action reads it. A prefix more than one card's id starts with is refused here; one naming no card
// goes on as typed, for the action's own lookup to refuse in its own words. `pane start --card
// 6392d997` was told its card was not on the board while `board show 6392d997` found it.
function wholeCardIds(
  raw: Record<string, unknown>,
  fields: readonly string[],
  board: (projectPath: string) => Board | null,
): Record<string, unknown> | Refused {
  const short = fields.filter((field) => typeof raw[field] === 'string' && !WHOLE_ID.test(raw[field]));
  const read = short.length === 0 || typeof raw.projectPath !== 'string' ? null : board(raw.projectPath);
  if (read === null) return raw;
  const whole = { ...raw };
  for (const field of short) {
    const id = madeWhole(read, raw[field] as string);
    if (isRefused(id)) return id;
    whole[field] = id;
  }
  return whole;
}

export function isRefused(value: unknown): value is Refused {
  return isRecord(value) && typeof value.refused === 'string';
}

// A start refused because it is no longer needed, which `needless` marks where the refusal is decided
// (review-flow.ts): nothing was lost, so the friction log leaves it out (queue.ts). 9 of the first day's 9
// `start-failed` errors were these (2026-12-04).
export const needless = (refused: string) => ({ refused, needless: true as const });
export const isNeedless = (value: Refused): boolean => 'needless' in value;

// An action's answer as the session socket carries it.
export function sessionReply(result: { output: string } | Refused): SessionReply {
  return isRefused(result) ? refused(result.refused) : answered(result.output);
}

export function channelOf(name: string): string {
  return name.replace('.', ':');
}

export function verbOf(name: string): string {
  return name.slice(name.indexOf('.') + 1);
}

function withSource(raw: unknown, source: MoveSource): Record<string, unknown> {
  return { ...(isRecord(raw) ? raw : {}), source };
}

// The screen's door: one channel per action, answering the result or `{ refused }` (errors-rule-2).
export function registerActions(table: Channels, actions: readonly BoundAction[]): void {
  for (const bound of actions) {
    table.handle(channelOf(bound.name), (_screen, raw: unknown) => bound.call(withSource(raw, 'user')), bound.name);
  }
}

function usage(verb: string, bound: BoundAction): string {
  const flags = Object.entries(bound.flags ?? {}).map(([name, takes]) => (takes === 'switch' ? ` [--${name}]` : ` [--${name} <${name}>]`));
  return `usage: board ${verb} ${bound.words.map((name) => `<${name}>`).join(' ')}${flags.join('')}`;
}

// The words that are no flag, then the action's flags anywhere among them as readFlagWords reads them
// (--name value or --name=value), or why they do not read.
function readFlags(words: readonly string[], flags: ActionFlags): { positional: string[]; flagged: Record<string, unknown> } | { message: string } {
  const names = Object.keys(flags);
  const read = readFlagWords(words, names.filter((name) => flags[name] === 'value'), names.filter((name) => flags[name] === 'switch'));
  if ('message' in read) return read;
  return { positional: read.positional, flagged: Object.fromEntries(read.flags.map(([name, value]) => [name, flags[name] === 'switch' ? true : value])) };
}

// The command's door, on the session socket: [BOARD_REQUEST, verb, folder, ...words], the folder
// already resolved by the command the way every other board verb resolves it, and `askedFrom` the
// folder it ran in, whose main a ship or a review it queues tells. Anything else is `otherwise`'s.
export function actionRequests(
  actions: readonly BoundAction[],
  otherwise: (request: SessionRequest) => Promise<SessionReply>,
): (request: SessionRequest) => Promise<SessionReply> {
  return async (request) => {
    const [word, verb, folder, ...rest] = request.args;
    if (word !== BOARD_REQUEST) return otherwise(request);
    const bound = actions.find((each) => verbOf(each.name) === verb);
    if (bound === undefined || folder === undefined) {
      return refused('the board request was not one the app could read');
    }
    // Every verb that reaches the app starts work in the board's project (APP_VERBS), but one that only asks.
    const crossProject = bound.onlyAsks === true ? null : crossProjectRefusal(request, folder);
    if (crossProject !== null) return refused(crossProject);
    const read = readFlags(rest, bound.flags ?? {});
    if ('message' in read) return refused(`${read.message}\n${usage(verb, bound)}`);
    const { positional, flagged } = read;
    if (positional.length !== bound.words.length) return refused(usage(verb, bound));
    const raw = { projectPath: folder, askedFrom: request.directory, ...flagged, ...Object.fromEntries(bound.words.map((name, index) => [name, positional[index]])) };
    const result = await bound.call(withSource(raw, 'command'));
    return sessionReply(result);
  };
}

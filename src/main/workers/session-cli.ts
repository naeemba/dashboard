// The `session` command's words: what it takes and what each spelling means. Read by the command itself,
// so a typo is answered without the app, and by main, which answers the rest. One parser, because the
// command and the app it talks to are built from the same tree and must not disagree on a spelling.

import { TAKES_NO_CHOICE } from './ruled-kind';
import type { WorkerState } from '../../shared/app/bridge';
import type { StopWaiting } from '../../shared/workers/worker-roster';
import { isRecord } from '../../shared/app/is-record';
import { DEFAULT_TOTAL_WORKER_CAP, DEFAULT_WORKER_CAP } from '../../shared/settings/settings';
import type { WorkerKind } from '../../shared/panes/pane-kind';
import type { AskingAgent } from './asking-agent';
import { EFFORTS, PERMISSION_MODES, typedChoice, type WorkerChoice } from '../../shared/workers/worker-choice';
import { sessionMessage } from '../../shared/chat/session-message';
import { asksForReport, oneLine } from '../../shared/workers/done-report';
import { isAppQuestion } from './app-question';
import { parsedJson } from '../app/parsed-json';
import { limitInTranscript, limitLine, limitResetsAt, LIMIT_RESUME_TEXT, type LimitRead } from './usage-limit';
import { RESUME_TEXT } from './turn-failures';
import { jobResult } from '../../shared/jobs/job-result';
import { isFilledText, isProcessId } from '../actions/input';
import { isAskerPaneId, isCommandPaneId, paneTaskLabel } from '../../shared/panes/terminals';
import { flagOf, readFlagList, readFlagMap, readFlagWords, type FlagMap } from '../command/flags';
import { LONGEST_BASH_MS } from '../jobs/job-cli';

export type SessionCommand =
  | { kind: 'claim'; project: string | null }
  // `as` is --screen, --terminal or --agent, or null for none: pane.dispatch picks then (workers-decision-5).
  // `folder` is --in's, as typed: the app resolves it from the folder the command ran in.
  | { kind: 'run'; id: string } & RunWords
  // run's words with no pane: the pool claims one when the start comes (actions/pane/queue.ts). `first`
  // puts it at the head of the queue, behind any queued review, `after` holds it until that card is
  // finished or cancelled.
  | { kind: 'start'; project: string | null; first: boolean; after: string | null } & RunWords
  | { kind: 'queue'; queueId: string | null }
  | { kind: 'unqueue'; queueId: string }
  // `reports` adds the end of each worker's last message to its line, so main reads them all in one call.
  | { kind: 'list'; all: boolean; reports: boolean }
  | { kind: 'send'; id: string; text: string }
  | { kind: 'model'; id: string; name: string }
  | { kind: 'release'; id: string }
  // release, refused until the worker's card is finished or cancelled, or its branch's pull
  // request merged.
  | { kind: 'finish'; id: string }
  | { kind: 'report'; id: string }
  // Each pane with its card, branch, pull request, CI and last message, then the open pull requests no
  // pane holds: what main rebuilds its state from after a compaction (status-lines.ts).
  | { kind: 'status' }
  // What `pr land` and a board move into a finished or cancelled column ask once the work is in: the
  // worker on that branch, or in that card's worktree, released unless something keeps it
  // (auto-release.ts). `from` is the pane the command ran in, never released by its own command: a
  // review pane's own land, or a worker moving its own card, is still mid-turn waiting on the answer.
  | { kind: 'landed'; by: 'branch' | 'card'; name: string; from: string | null }
  // What `pr land` asks when the pull request conflicts with its base: the agent on that branch sent
  // /pr-conflicts, never the pane `from` names, which is the land itself.
  | { kind: 'conflicted'; branch: string; pullRequest: string; from: string | null }
  // What the worktree guard asks when it refuses an edit in another worktree: the pane holding that
  // worktree (worktreeHeld), or '' when no agent is at work in it.
  | { kind: 'held'; worktree: string }
  // What `pr wait` and `pr land` ask, in the pane they run in, before they wait on the checks and once
  // they are done (workers-decision-11): its slot given back, then asked for again. `pid` is the
  // asking run's, the wait lasting only while it runs.
  | { kind: 'ci-wait' | 'ci-resume'; id: string; pid: number }
  // `waiting` is what a Stop hook said its session waits on, when it said so; `told` the rest a hook's
  // input said.
  | { kind: 'notify'; id: string; state: WorkerState; waiting?: StopWaiting; told?: HookTold }
  // What a StopFailure hook calls: the pane's turn ended on an API error of that type (turn-failures.ts).
  // `project` is the folder of the project the session's pane was spawned in, which maps an id kept
  // through a restart to the pane as this run numbers it.
  // `limit` is the usage limit the turn ended on, when it was one (usage-limit.ts).
  | { kind: 'failed'; id: string; project: string; error: string; limit?: LimitRead };

// The verbs a session's hooks call, from wherever the session stands: notify (a worker's settings) and
// failed (StopFailure, every session the app starts). Neither starts an app that has quit (reach-app.ts)
// nor is refused for being another build (app-handshake.ts): nobody reads a hook's output, and a window
// it opened would be one nobody asked for. A new hook verb is a row here (dispatch.test.ts holds it).
export const HOOK_VERBS: readonly string[] = ['notify', 'failed'];

// `choice` is --model, --effort and --mode (worker-choice.ts). `from` is --from, the ref a --worktree
// one is made at, left out for the base branch.
// `name` is --name, what the pane is called while the worker is in it, left out for its card's or prompt's.
// `asker` is never typed: it is the agent of the runner's that asked, when one did.
export type RunWords = { prompt: string; card: string | null; worktree: boolean; from?: string; folder: string | null; as: WorkerKind | null; choice: WorkerChoice; name?: string; asker?: AskingAgent };

// What a worker's hooks say beside its state: a Stop hook its last message, a prompt hook who put the
// prompt in (UserPromptSubmit's `source`) and whether the prompt is one main handed the worker, ending
// with the line asking for a report (both read by prompt-source.ts), and whether it is the app's own
// question (app-question.ts) or other words of the app's, which are no answer of the person's. Each is
// left out by a Claude Code too old to send it.
export type HookTold = {
  lastMessage?: string; promptSource?: string; handed?: boolean; appAsks?: boolean; appWrote?: boolean;
  // A tool hook's call (stall.ts): the one PreToolUse says starts, or the id PostToolUse says ended.
  toolStarted?: ToolCall; toolEnded?: string;
  // The session's transcript, beside which a workflow's agents write theirs (watchdog.ts). A terminal
  // worker sends it with its stop only.
  transcript?: string;
};
// Claude Code's tool_use_id, its tool_name, and what its tool_input says the call does.
export type ToolCall = {
  id: string; name: string; about: string;
  // When it started, from one who tells of a call more than once. A hook tells of it as it starts.
  since?: number;
};

// What goes over the socket and what comes back. The folder is where the command was run, which is how
// main tells which project is asking; a worker's hook runs in its worktree and is found the same way.
// version is the command's build stamp, which the app refuses unless it is its own: app-handshake.ts.
// paneProject is the path of the project the pane the command runs in belongs to, its
// DASHBOARD_PANE_PROJECT (set by leasedPaneEnvironment), never the folder its shell runs in; left out outside a
// pane, and an app from before it reads past it (own-pane.ts). pane is the pane's id, its DASHBOARD_PANE,
// which says whether a project's main asked (cross-project.ts).
// asker is the agent of the runner's whose session sent it, set by the app for what comes in on the line
// (agent-door.ts) and by no command.
export type SessionRequest = { directory: string; args: readonly string[]; version?: string; paneProject?: string; pane?: string; asker?: AskingAgent };
// recorded: the refusal is already in the friction log, written by the queue (job-requests.ts), so the
// heavy-run guard that asked leaves it there; an app from before it never says so.
// file: a file the output names that the asker cannot see, for the command to write where it runs
// (browser-line.ts). Its content is in base64.
export type SessionReply = { ok: boolean; output: string; recorded?: true; file?: { path: string; content: string } };

export const answered = (output: string): SessionReply => ({ ok: true, output });
export const refused = (output: string): SessionReply => ({ ok: false, output });

export const SESSION_USAGE = `pane — the Dashboard panes of the project you are in

  pane start [--project <name|aka>] [--card <card id> | --worktree [--from <ref>] | --in <folder>] [--terminal | --agent]
             [--model <name|alias>] [--effort <level>] [--mode <permission mode>] [--name <words>]
             [--first] [--after <card id>] "<prompt>"
  pane queue [<queue id>]
  pane unqueue <queue id>
  pane claim [--project <name|aka>]
  pane run <id> [--card <card id> | --worktree [--from <ref>] | --in <folder>] [--terminal | --agent]
           [--model <name|alias>] [--effort <level>] [--mode <permission mode>] [--name <words>] "<prompt>"
  pane list [--all] [--reports]
  pane send <id> "<text>"
  pane model <id> <name|alias>
  pane release <id>
  pane finish <id>
  pane report <id>
  pane status
  pane landed --branch <branch> | --card <card id> [--from <id>]
  pane conflicted <branch> <pull request> [--from <id>]
  pane held <worktree>
  pane ci <id> wait|resume <pid>
  pane notify <id> running|blocked|done [--prompt-input | --stop-input]
  pane failed <id> --project <folder> --failure-input

start starts a worker now when fewer than the cap run in its project (settings workers.cap, ${DEFAULT_WORKER_CAP} by
default) and across the app (workers.totalCap, ${DEFAULT_TOTAL_WORKER_CAP} by default) and nothing is queued, answering as run
does, or queues it and answers \`queued <queue id>, <position>: <why it waits>\`; its main is told
when a queued one starts. Its pane is claimed, as claim --project would, when it starts, and its
other words are run's. --first puts it at the head of the queue, behind any queued review; --after
holds it, letting later ones go ahead, until that card is finished or cancelled. The queue also holds
while the 7-day usage is at or over the budget limit. queue lists what is queued, in order, each
line with why that entry waits, and a held: line for what holds every one; with a queue id, where that
one is: queued, starting, or the line its main was told, \`started: ... in <pane id>\`, \`dropped\` or
\`withdrawn\`, exit 0 either way, \`gone\` for an id this run never queued. unqueue withdraws one. A
worker running, blocked on a question or paused on its own background work holds its place; done
frees it.
claim opens a worker pane and prints its id: --project opens it on the page of the project
~/.dashboard/projects.yaml calls that, opening the project first if it is closed; a project's main
naming another project, for claim or start, is refused and told to ask that project's main. run starts Claude
in it with the prompt as its argument, refused where the queue would wait (a restart, the cap, the
budget), or the agent the person's profile for workers names, as --agent does, when that is not
Claude: --screen or --terminal starts Claude all the same, and --model, --effort and --mode are
refused without one of them. --card runs it in the worktree the card was shipped into, which
--agent makes for a card that has none, --worktree in a throwaway one removed when its pane goes,
unless it holds work not on a remote (run answers once the project's packages are installed there,
or its projects.yaml worktreeSetup has run, which can take minutes:
give it the longest Bash timeout, ${LONGEST_BASH_MS} ms). It is a new branch off the base unless
--from names a ref, fetched first: a branch name works on that branch, a local one or one only a
remote has (made a local branch tracking it); anything else (a commit, a tag, origin/x) stands
detached at it;
--in in a folder that is already there, inside the project or a worktree of its repository (one on
a branch you keep yourself), which nothing makes or removes, and none of them in the project itself.
The worker is a Claude screen; --terminal runs Claude Code in the
pane's terminal. On Windows the terminal is the default, since a screen's turn there ends with the
app, and --screen asks for a screen. --agent runs the agent the person's profile for workers names,
in the sandbox, on that profile's own model and effort; one started in the project itself only
reads. An agent in the sandbox starts no other kind. --model (a name or an alias, passed on as typed), --effort
(${EFFORTS.join(', ')}) and --mode (${PERMISSION_MODES.join(', ')}) are what the worker
runs on, on a screen its foot shows them; left out, settings workers.model and workers.effort, else
Claude Code's own, and auto mode. settings workers.everyModel, when set (dashboard workers), replaces
the model, a typed --model too. A worker never waits on a person: with --mode default or plan,
each call that would ask one is refused instead, so it does only what allow rules let it, and plan
ends in a plan, not the work. A queued start keeps them, and a worker resumed after a restart
starts on them again. send types the text into the pane and presses Enter, or hands it to a
Claude screen as its next prompt, asking a worker for its report; /model, /effort or /fast is typed
as the command it is, asking for none, and refused on a screen, where it is the screen's own. model
moves a running worker onto another model, keeping its conversation: a screen's session switches
as its own /model would, refused for a name it does not offer; a terminal's Claude Code is typed
/model <name>. list shows the model from then on. --name is what the pane is called while the
worker is in it, on its bar, the status bar and list's label column; left out, a --card run's pane is
called by the card's title and any other by its prompt's first words. A name is a label only. finish releases a worker whose work is in: its card is
finished or cancelled, or the branch of the worktree it is in has a merged pull request; it refuses
otherwise. report prints the pane's line from list and the last
message its worker ended a turn with. status prints each pane's line with its card, branch, open
pull request and CI state and the end of its last message, then the open pull requests no pane
holds, in one call: the one to make after a compaction.
landed is what pr land runs once it merged, and a board
move into a finished or cancelled column: it releases the worker on that branch or in that card's
worktree, never the pane --from names, and prints \`released <id>\`, or \`kept <id>: <why>\` for one
something keeps (the keyboard, a question, mid-turn, typed into by you, or no main handed it work).
conflicted is what pr land runs when the pull request conflicts with its base: it sends
/pr-conflicts <pull request> to the first agent on that branch, never the pane --from names, and
prints \`sent /pr-conflicts <pull request> to <id>\`, or nothing when no agent is on it.
held is what the worktree guard runs when it refuses an edit in another worktree: it prints the id
of the pane holding that worktree, or nothing when none does.
ci is what pr wait and pr land run around their wait on the checks: with wait, a worker waiting
only on CI gives its slot back; with resume, it answers once the slot is back, at the head of the
queue. In a pane that is no main's worker they change nothing and answer at once.
notify is what a worker's hooks call: --stop-input reads Claude
Code's Stop hook input for how many background tasks and wakeups the session still waits on and its
last message, --prompt-input the prompt hook's for who put the prompt in. failed is what the
StopFailure hook of every session the app starts calls: --failure-input reads which API error ended
the turn, and one a wait can outlive is sent continue again, up to four times; one that ended on the
usage limit is sent continue once it resets. list --all lists the panes
of every open project and the manager; --reports ends each line with the end of the last message
its worker ended a turn with, cut short (report prints it whole). A card is dispatched with \`board ship <id>\`, or for
an agent in the sandbox with start --agent --card: it makes the card's worktree, a worker pane and its agent.`;

type Parsed = { ok: true; command: SessionCommand } | { ok: false; message: string };

function refuse(message: string): Parsed {
  return { ok: false, message };
}

function paneId(word: string | undefined, command: string): string | Parsed {
  if (word === undefined) return refuse(`pane ${command} needs a pane id, the one claim printed`);
  return isCommandPaneId(word) ? word : refuse(`${word} is not a pane id — claim prints one, like 2:3`);
}

// run's flags, which start takes too, and start's own.
const RUN_CHOICES = ['model', 'effort', 'mode'];
const RUN_FLAGS = ['card', 'in', 'from', ...RUN_CHOICES, 'name'];
const KINDS = ['screen', 'terminal', 'agent'] as const satisfies readonly WorkerKind[];
const RUN_SWITCHES = ['worktree', ...KINDS];
const START_FLAGS = [...RUN_FLAGS, 'project', 'after'];
const START_SWITCHES = [...RUN_SWITCHES, 'first'];

// run's words after its id, which start takes too: the flags anywhere, the words that are none the
// prompt. A flag is read the same in either spelling, `--card x` or `--card=x` (readFlagWords).
function parseRunWords(read: FlagMap, verb: 'run' | 'start'): RunWords | Parsed {
  const { flags } = read;
  const card = flags.get('card') ?? null;
  const folder = flags.get('in') ?? null;
  const worktree = flags.has('worktree');
  const from = flags.get('from')?.trim();
  const [as = null, ...more] = KINDS.filter((kind) => flags.has(kind));
  if (more.length > 0) return refuse('a worker runs as a Claude screen, in the terminal or as an agent in the sandbox, only one of them');
  if (card === '') return refuse('--card needs the card id, the one `board list` prints');
  if (folder !== null && folder.trim() === '') return refuse('--in needs the folder the worker runs in');
  if ([card !== null, worktree, folder !== null].filter(Boolean).length > 1) {
    return refuse('a task runs in its card\'s worktree, a throwaway one or a folder you name with --in, only one of them');
  }
  if (from !== undefined && !worktree) return refuse('--from names the ref a --worktree one is made at; it goes with --worktree');
  if (from === '') return refuse('--from needs a branch or a commit');
  const choice = typedChoice(flags.get('model') ?? null, flags.get('effort') ?? null, flags.get('mode') ?? null);
  if (typeof choice === 'string') return refuse(choice);
  if (as === 'agent' && RUN_CHOICES.some((name) => flags.has(name))) return refuse(TAKES_NO_CHOICE);
  // Cleaned here, where it enters, so a queued one lists as the pane's bar will show it.
  const typedName = flags.get('name');
  const name = typedName === undefined ? undefined : paneTaskLabel(typedName);
  if (typedName !== undefined && name === undefined) return refuse('--name needs the few words the pane is called by');
  const prompt = read.positional.join(' ');
  if (prompt.trim() === '') return refuse(`pane ${verb} needs a prompt for the worker`);
  return { prompt, card, worktree, ...(from === undefined ? {} : { from }), folder, as, choice, ...(name === undefined ? {} : { name }) };
}

// The words read as flags and prompt, a repeated flag keeping its last value.
function flagWords(words: readonly string[], allowed: readonly string[], switches: readonly string[]): FlagMap | Parsed {
  const read = readFlagMap(words, allowed, switches);
  return 'message' in read ? refuse(read.message) : read;
}

function parseRun(words: readonly string[]): Parsed {
  const id = paneId(words[0], 'run');
  if (typeof id !== 'string') return id;
  const read = flagWords(words.slice(1), RUN_FLAGS, RUN_SWITCHES);
  if ('ok' in read) return read;
  const run = parseRunWords(read, 'run');
  return 'ok' in run ? run : { ok: true, command: { kind: 'run', id, ...run } };
}

// start's own --project, --first and --after, the rest read as run's.
function parseStart(words: readonly string[]): Parsed {
  const read = flagWords(words, START_FLAGS, START_SWITCHES);
  if ('ok' in read) return read;
  const project = read.flags.get('project')?.trim() ?? null;
  if (project === '') return refuse('--project needs a project\'s name or aka');
  const after = read.flags.get('after') ?? null;
  if (after === '') return refuse('--after needs the card id, the one `board list` prints');
  const run = parseRunWords(read, 'start');
  return 'ok' in run ? run : { ok: true, command: { kind: 'start', ...run, project, first: read.flags.has('first'), after } };
}

const COUNT = /^\d+$/;

// How every build since the counts opens its refusal of a notify's words, this one's included.
const NOTIFY_WORDS_REFUSED = 'session notify takes nothing after its state';
// And of a failed's.
const FAILED_WORDS_REFUSED = 'pane failed takes';

// The words a notify grew after the counts, which an app from before them refuses.
const LAST_MESSAGE_FLAG = '--last-message';
const PROMPT_SOURCE_FLAG = '--prompt-source';
const HANDED_FLAG = '--handed';
const APP_ASKS_FLAG = '--app-asks';
const APP_WROTE_FLAG = '--app-wrote';
const TOOL_STARTED_FLAG = '--tool-started';
const TOOL_NAME_FLAG = '--tool';
const TOOL_ABOUT_FLAG = '--tool-about';
const TOOL_ENDED_FLAG = '--tool-ended';
// The background tasks' names, one a line: a flag holds one value, and each name is one line already.
const TASKS_FLAG = '--tasks';
// What the watchdog reads of a pause (watchdog.ts): its shell tasks' count, its workflow tasks' ids one
// a line, and the session's transcript.
const SHELLS_FLAG = '--shells';
const WORKFLOWS_FLAG = '--workflows';
const TRANSCRIPT_FLAG = '--transcript';
// The usage limit a failed turn ended on, which a `failed` grew and an app from before it refuses: the
// CLI's line, and its transcript entry's reset in epoch milliseconds and window (usage-limit.ts).
const LIMIT_FLAG = '--limit';
const RESETS_FLAG = '--resets';
const WINDOW_FLAG = '--window';
const GROWN_FLAGS = [
  LAST_MESSAGE_FLAG, PROMPT_SOURCE_FLAG, HANDED_FLAG, APP_ASKS_FLAG, APP_WROTE_FLAG, TOOL_STARTED_FLAG, TOOL_NAME_FLAG, TOOL_ABOUT_FLAG, TOOL_ENDED_FLAG,
  TASKS_FLAG, SHELLS_FLAG, WORKFLOWS_FLAG, TRANSCRIPT_FLAG, LIMIT_FLAG, RESETS_FLAG, WINDOW_FLAG,
];

// Whether a refused hook word, a notify or a failed, is sent again in an older app's words
// (session-socket.ts): only when the app refused it for its words, not for the pane or for being
// unreachable, and only when the older words differ, or the same refusal comes back twice.
export function refusedForItsWords(reply: SessionReply, commandArguments: readonly string[], older: readonly string[]): boolean {
  return !reply.ok && older.length !== commandArguments.length
    && (reply.output.startsWith(NOTIFY_WORDS_REFUSED) || reply.output.startsWith(FAILED_WORDS_REFUSED));
}

// A hook's flag and value pairs, an odd last word read as empty. A flag this build does not know is read
// past, never refused, so a hook that grows one needs no retry in older words (workers-decision-4).
function flagPairs(words: readonly string[]): Map<string, string> {
  const flags = new Map<string, string>();
  for (let at = 0; at < words.length; at += 2) flags.set(words[at], words[at + 1] ?? '');
  return flags;
}

// What a notify says after its state, as flag and value pairs. Every pair is optional, so a hook of any
// build is still heard: no counts is a Stop hook that said nothing, which the app gives the grace
// period. A flag this build does not know is read past, so a hook that grows one never needs the
// command's retry in an older app's words again, as long as the flag takes a value: an odd number of
// words is refused (workers-decision-4).
function parseNotify(id: string, state: WorkerState, words: readonly string[]): Parsed {
  const flags = flagPairs(words);
  const background = flags.get('--background');
  const scheduled = flags.get('--scheduled');
  const counts = background !== undefined || scheduled !== undefined;
  if (words.length % 2 !== 0 || (counts && (state !== 'done' || !COUNT.test(background ?? '') || !COUNT.test(scheduled ?? '')))) {
    return refuse(`${NOTIFY_WORDS_REFUSED}, except ${INPUT_FLAGS.map((each) => each.split(' ').reverse().join(' after ')).join(', ')}`);
  }
  const told: HookTold = {};
  const lastMessage = flags.get(LAST_MESSAGE_FLAG);
  const promptSource = flags.get(PROMPT_SOURCE_FLAG);
  if (lastMessage !== undefined && state === 'done') told.lastMessage = lastMessage;
  const transcript = flags.get(TRANSCRIPT_FLAG);
  if (isFilledText(transcript) && state === 'done') told.transcript = transcript;
  if (promptSource !== undefined && state === 'running') told.promptSource = promptSource;
  if (flags.get(HANDED_FLAG) === 'yes' && state === 'running') told.handed = true;
  if (flags.get(APP_ASKS_FLAG) === 'yes' && state === 'running') told.appAsks = true;
  if (flags.get(APP_WROTE_FLAG) === 'yes' && state === 'running') told.appWrote = true;
  const call = flags.get(TOOL_STARTED_FLAG);
  const tool = flags.get(TOOL_NAME_FLAG);
  if (call !== undefined && tool !== undefined && state === 'running') told.toolStarted = { id: call, name: tool, about: flags.get(TOOL_ABOUT_FLAG) ?? '' };
  const ended = flags.get(TOOL_ENDED_FLAG);
  if (ended !== undefined && state === 'running') told.toolEnded = ended;
  const command: SessionCommand = { kind: 'notify', id, state };
  const lines = (flag: string) => flags.get(flag)?.split('\n').filter(Boolean) ?? [];
  const tasks = lines(TASKS_FLAG);
  const workflows = lines(WORKFLOWS_FLAG);
  const shells = flags.get(SHELLS_FLAG);
  if (counts) {
    command.waiting = {
      background: Number(background), scheduled: Number(scheduled), ...(tasks.length > 0 && { tasks }),
      ...(shells !== undefined && COUNT.test(shells) && { shells: Number(shells) }),
      ...(workflows.length > 0 && { workflows }),
    };
  }
  if (Object.keys(told).length > 0) command.told = told;
  return { ok: true, command };
}

// The flag a hook asking the command to read its input on stdin spells after each state:
// session-program.ts reads it before parsing, and the app is sent what it said, never the flag or the
// input.
const TOOL_INPUT_FLAG = '--tool-input';
const INPUT_FLAGS = ['done --stop-input', 'running --prompt-input', `running ${TOOL_INPUT_FLAG}`];

// A StopFailure hook's, after `failed <id> --project <folder>`.
const FAILURE_INPUT_FLAG = '--failure-input';
const PROJECT_FLAG = '--project';
const ERROR_FLAG = '--error';

export function readsHookInput(commandArguments: readonly string[]): boolean {
  if (commandArguments[0] === 'failed') return commandArguments.length === 5 && commandArguments[4] === FAILURE_INPUT_FLAG;
  return commandArguments.length === 4 && commandArguments[0] === 'notify'
    && INPUT_FLAGS.includes(`${commandArguments[2]} ${commandArguments[3]}`);
}

// A Stop hook's input: the arguments the app is sent in place of --stop-input. No counts when the input
// lacks either list, an older Claude Code, so the app falls back to its grace period.
export function stopInputArguments(input: string): string[] {
  const parsed = parsedJson(input);
  const waiting = stopWaiting(parsed);
  const { lastMessage, transcript } = hookTold(parsed);
  const option = (flag: string, value: string | undefined): string[] => (value === undefined ? [] : [flag, value]);
  return [
    ...(waiting === undefined ? [] : ['--background', String(waiting.background), '--scheduled', String(waiting.scheduled)]),
    ...option(TASKS_FLAG, waiting?.tasks?.join('\n')),
    ...option(SHELLS_FLAG, waiting?.shells?.toString()),
    ...option(WORKFLOWS_FLAG, waiting?.workflows?.join('\n')),
    ...option(TRANSCRIPT_FLAG, transcript),
    ...option(LAST_MESSAGE_FLAG, lastMessage),
  ];
}

// The error type a StopFailure hook's input names, or `unknown` for an input that names none.
function failureError(input: string | undefined): string {
  const parsed = input === undefined ? undefined : parsedJson(input);
  return isRecord(parsed) && isFilledText(parsed.error) ? parsed.error : 'unknown';
}

// The usage limit a StopFailure hook's input says a `rate_limit` turn ended on: the line from its last
// message or its details, else from its transcript's last API error while that is minutes old, and the
// reset and window from that entry (usage-limit.ts's limitInTranscript). With no reset there it is read
// off the line now: the app may hear this hours later (hooks-left.ts), when the line's time of day would
// be tomorrow's. `transcriptEnd` reads the
// file's end. Any other error is no limit, whatever an older line in the transcript says.
function failureLimit(input: string | undefined, transcriptEnd: (file: string) => string, now: number): string[] {
  const parsed = input === undefined ? undefined : parsedJson(input);
  if (!isRecord(parsed) || parsed.error !== 'rate_limit') return [];
  const said = [parsed.last_assistant_message, parsed.error_details].map((text) => (typeof text === 'string' ? limitLine(text) : null));
  const transcript = parsed.transcript_path;
  const entry = isFilledText(transcript) ? limitInTranscript(transcriptEnd(transcript), now) : null;
  const line = said.find((each) => each !== null) ?? entry?.line;
  if (line === undefined) return [];
  const resetsAt = entry?.resetsAt ?? limitResetsAt(line, now);
  return [
    LIMIT_FLAG, line,
    ...(resetsAt === null ? [] : [RESETS_FLAG, String(resetsAt)]),
    ...(entry?.window === undefined ? [] : [WINDOW_FLAG, entry.window]),
  ];
}

// A prompt hook's input: the arguments the app is sent in place of --prompt-input.
export function promptInputArguments(input: string): string[] {
  const { promptSource, handed, appAsks, appWrote } = hookTold(parsedJson(input));
  return [
    ...(promptSource === undefined ? [] : [PROMPT_SOURCE_FLAG, promptSource]),
    ...(handed === true ? [HANDED_FLAG, 'yes'] : []),
    ...(appAsks === true ? [APP_ASKS_FLAG, 'yes'] : []),
    ...(appWrote === true ? [APP_WROTE_FLAG, 'yes'] : []),
  ];
}

// A tool hook's input: the arguments the app is sent in place of --tool-input. PreToolUse's names the
// call starting, PostToolUse's and PostToolUseFailure's the call that ended.
export function toolInputArguments(input: string): string[] {
  const { toolStarted, toolEnded } = hookTold(parsedJson(input));
  if (toolStarted !== undefined) return [TOOL_STARTED_FLAG, toolStarted.id, TOOL_NAME_FLAG, toolStarted.name, TOOL_ABOUT_FLAG, toolStarted.about];
  return toolEnded === undefined ? [] : [TOOL_ENDED_FLAG, toolEnded];
}

// What a tool call's input says it does, on one line and short: a Bash call's or an agent's
// description, else a command.
const TOOL_ABOUT_KEPT = 200;
function toolAbout(input: unknown): string {
  const about = isRecord(input) ? [input.description, input.command].find((each) => typeof each === 'string' && each.trim() !== '') : undefined;
  return typeof about === 'string' ? oneLine(about).slice(0, TOOL_ABOUT_KEPT) : '';
}

// What a Stop hook's input says its session still waits on, or undefined when it lacks either list.
// A Claude screen's hooks are handed the input as an object (screen-workers.ts).
export function stopWaiting(input: unknown): StopWaiting | undefined {
  if (!isRecord(input)) return undefined;
  const { background_tasks: background, session_crons: scheduled } = input;
  if (!Array.isArray(background) || !Array.isArray(scheduled)) return undefined;
  const tasks = background.map(taskName).filter((name) => name !== '');
  const records = background.filter(isRecord);
  const ofType = (types: readonly string[]) => records.filter((task) => types.includes(String(task.type)));
  const shells = ofType(SHELL_TASKS).length;
  const workflows = ofType(['workflow']).map((task) => task.id).filter(isFilledText);
  return {
    background: background.length, scheduled: scheduled.length, ...(tasks.length > 0 && { tasks }),
    ...(shells > 0 && { shells }), ...(workflows.length > 0 && { workflows }),
  };
}

// The background task types Claude Code runs as a process of the session's: a Bash call sent to the
// background, and a monitor's command. Claude Code calls the type `shell` and `monitor`.
const SHELL_TASKS = ['shell', 'monitor'];

// A background task as a pause names it: a shell's command, else its description, on one line and
// short. Claude Code calls them `command` and `description`; a task with neither is left unnamed.
const TASK_NAME_KEPT = 120;
function taskName(task: unknown): string {
  const name = isRecord(task) ? [task.command, task.description].find(isFilledText) : undefined;
  return name === undefined ? '' : oneLine(name).slice(0, TASK_NAME_KEPT);
}

// What the app types into a pane that asks for no report: a job's result, and the words that resume a turn.
// ponytail: a bare `continue` the person typed reads as the app's too, so a question it answers stays listed
// until the agent reports; tell the two apart where the app sends it if that shows.
const isAppsWords = (prompt: string): boolean => prompt === RESUME_TEXT || prompt === LIMIT_RESUME_TEXT || jobResult(prompt) !== null;

// What a Stop, prompt or tool hook's input says beside the counts. Claude Code calls them
// `last_assistant_message`, `source`, `prompt`, and `hook_event_name`, `tool_use_id`, `tool_name` and
// `tool_input`.
export function hookTold(input: unknown): HookTold {
  if (!isRecord(input)) return {};
  const { last_assistant_message: lastMessage, source: promptSource, prompt, hook_event_name: event, tool_use_id: call, tool_name: tool, transcript_path: transcript } = input;
  const isCall = isFilledText(call);
  return {
    ...(isCall && event === 'PreToolUse' && typeof tool === 'string' && { toolStarted: { id: call, name: tool, about: toolAbout(input.tool_input) } }),
    ...(isCall && event !== 'PreToolUse' && { toolEnded: call }),
    ...(isFilledText(lastMessage) && { lastMessage }),
    ...(typeof promptSource === 'string' && { promptSource }),
    // Another session's message is nobody typing either: its turn's stop is still told to main.
    ...(typeof prompt === 'string' && (asksForReport(prompt) || sessionMessage(prompt) !== null) && { handed: true }),
    ...(typeof prompt === 'string' && isAppQuestion(prompt) && { appAsks: true }),
    ...(typeof prompt === 'string' && isAppsWords(prompt.trim()) && { appWrote: true }),
    ...(isFilledText(transcript) && { transcript }),
  };
}

// The arguments the app is sent for what was typed, with the hook's input read from stdin when it
// asked for that: `input` is undefined when there was none to read, a terminal, which sends nothing.
export function hookArguments(given: readonly string[], input: string | undefined, transcriptEnd: (file: string) => string = () => '', now = Date.now()): string[] {
  if (!readsHookInput(given)) return [...given];
  if (given[0] === 'failed') return [...given.slice(0, 4), ERROR_FLAG, failureError(input), ...failureLimit(input, transcriptEnd, now)];
  if (input === undefined) return given.slice(0, 3);
  if (given[2] === 'done') return [...given.slice(0, 3), ...stopInputArguments(input)];
  return [...given.slice(0, 3), ...(given[3] === TOOL_INPUT_FLAG ? toolInputArguments(input) : promptInputArguments(input))];
}

// The words an app from before the grown flags takes for the same notify or failed. A rebuild swaps
// the command under an app still running the old build, which refuses those words, and the pane would
// stay `running` with its main never told until the restart, or its failed turn never resumed
// (workers-decision-4).
export function olderHookArguments(commandArguments: readonly string[]): string[] {
  if (commandArguments[0] !== 'notify' && commandArguments[0] !== 'failed') return [...commandArguments];
  const older: string[] = [];
  for (let at = 0; at < commandArguments.length; at++) {
    if (GROWN_FLAGS.includes(commandArguments[at])) at++;
    else older.push(commandArguments[at]);
  }
  return older;
}

export function parseSessionCommand(commandArguments: readonly string[]): Parsed {
  const [verb, ...rest] = commandArguments;
  switch (verb) {
    case 'claim': {
      if (rest.length === 0) return { ok: true, command: { kind: 'claim', project: null } };
      // A name of several words may come unquoted: `--project new crm` is the project `new crm`. Only
      // the words after the one --project make the name, so `crm --project new` is refused.
      const read = readFlagWords(rest, ['project']);
      const named = !('message' in read) && read.flags.length === 1 && flagOf(rest[0])?.name === 'project';
      const project = named ? [read.flags[0][1], ...read.positional].join(' ').trim() : '';
      if (project === '') return refuse('pane claim takes nothing, or --project and a project\'s name or aka');
      return { ok: true, command: { kind: 'claim', project } };
    }
    case 'list': {
      const read = readFlagList(rest, [], ['all', 'reports']);
      const flags = new Set('message' in read ? [] : read.flags.map(([name]) => name));
      if ('message' in read || flags.size !== read.flags.length) return refuse('pane list takes nothing, --all, --reports or both');
      return { ok: true, command: { kind: 'list', all: flags.has('all'), reports: flags.has('reports') } };
    }
    case 'status': return rest.length === 0 ? { ok: true, command: { kind: 'status' } } : refuse('pane status takes nothing');
    case 'run': return parseRun(rest);
    case 'start': return parseStart(rest);
    case 'queue': return rest.length === 0 || (rest.length === 1 && isFilledText(rest[0]))
      ? { ok: true, command: { kind: 'queue', queueId: rest[0] ?? null } }
      : refuse('pane queue takes nothing, or the queue id pane start printed, like q7');
    case 'unqueue': return rest.length === 1 && rest[0].trim() !== '' ? { ok: true, command: { kind: 'unqueue', queueId: rest[0] } } : refuse('pane unqueue takes the queue id pane queue prints, like q7');
    case 'send': {
      const id = paneId(rest[0], 'send');
      if (typeof id !== 'string') return id;
      const text = rest.slice(1).join(' ');
      if (text.trim() === '') return refuse('pane send needs the text to type');
      return { ok: true, command: { kind: 'send', id, text } };
    }
    case 'model': {
      const id = paneId(rest[0], 'model');
      if (typeof id !== 'string') return id;
      const name = rest.slice(1).join(' ').trim();
      return name === '' ? refuse('pane model needs the model\'s name or alias, like opus') : { ok: true, command: { kind: 'model', id, name } };
    }
    case 'release':
    case 'finish':
    case 'report': {
      const id = paneId(rest[0], verb);
      return typeof id === 'string' ? { ok: true, command: { kind: verb, id } } : id;
    }
    case 'ci': {
      const id = paneId(rest[0], 'ci');
      if (typeof id !== 'string') return id;
      const pid = Number(rest[2]);
      if (rest.length !== 3 || (rest[1] !== 'wait' && rest[1] !== 'resume') || !isProcessId(pid)) {
        return refuse('pane ci takes a pane id, then wait or resume, then the process id of the run waiting');
      }
      return { ok: true, command: { kind: rest[1] === 'wait' ? 'ci-wait' : 'ci-resume', id, pid } };
    }
    case 'landed': {
      const [flag, name = '', ...more] = rest;
      const from = fromFlag(more);
      if ((flag !== '--branch' && flag !== '--card') || name.trim() === '' || (more.length > 0 && from === null)) {
        return refuse('pane landed takes --branch <branch> or --card <card id>, optionally then --from <id>');
      }
      return { ok: true, command: { kind: 'landed', by: flag === '--branch' ? 'branch' : 'card', name, from } };
    }
    case 'conflicted': {
      const [branch = '', pullRequest = '', ...more] = rest;
      const from = fromFlag(more);
      if (branch.trim() === '' || pullRequest.trim() === '' || (more.length > 0 && from === null)) {
        return refuse('pane conflicted takes <branch> <pull request>, optionally then --from <id>');
      }
      return { ok: true, command: { kind: 'conflicted', branch, pullRequest, from } };
    }
    case 'held': {
      const [worktree = '', ...more] = rest;
      if (worktree.trim() === '' || more.length > 0) return refuse('pane held takes <worktree>');
      return { ok: true, command: { kind: 'held', worktree } };
    }
    case 'notify': {
      const id = paneId(rest[0], 'notify');
      if (typeof id !== 'string') return id;
      const state = rest[1];
      if (state !== 'running' && state !== 'blocked' && state !== 'done') {
        return refuse('pane notify takes running, blocked or done');
      }
      return parseNotify(id, state, rest.slice(2));
    }
    case 'failed': {
      const id = paneId(rest[0], 'failed');
      if (typeof id !== 'string') return id;
      // Flag and value pairs, --project and --error first; a flag this build does not know is read past,
      // as a notify's are, so the next one a hook grows needs no retry in older words.
      const flags = flagPairs(rest.slice(1));
      const [project, error, line, resets] = [PROJECT_FLAG, ERROR_FLAG, LIMIT_FLAG, RESETS_FLAG].map((flag) => flags.get(flag));
      const resetsAt = Number(resets);
      if (rest.length % 2 === 0 || rest[1] !== PROJECT_FLAG || rest[3] !== ERROR_FLAG || !project || !error || line === ''
        || (resets !== undefined && (line === undefined || !Number.isSafeInteger(resetsAt)))) {
        return refuse(`${FAILED_WORDS_REFUSED} ${PROJECT_FLAG} <folder> ${ERROR_FLAG} <type> [${LIMIT_FLAG} <line> [${RESETS_FLAG} <ms>] [${WINDOW_FLAG} <type>]] after its id`);
      }
      const window = flags.get(WINDOW_FLAG);
      const limit = line === undefined ? undefined : { line, ...(resets !== undefined && { resetsAt }), ...(isFilledText(window) && { window }) };
      return { ok: true, command: { kind: 'failed', id, project, error, ...(limit && { limit }) } };
    }
    default: return refuse(verb === undefined ? SESSION_USAGE : `no such command: ${verb}\n\n${SESSION_USAGE}`);
  }
}

// `--from <id>`, the pane `landed` and `conflicted` are asked from: its id, or null for none or a bad one.
const fromFlag = (words: readonly string[]): string | null => (words.length === 2 && words[0] === '--from' && isAskerPaneId(words[1]) ? words[1] : null);
const fromWords = (from: string | undefined): string[] => (from === undefined ? [] : ['--from', from]);

// The words `pr land` and a board move ask `pane landed` in, from the pane they ran in when there is one.
export function landedWords(by: 'branch' | 'card', name: string, from: string | undefined): string[] {
  return ['landed', `--${by}`, name, ...fromWords(from)];
}

// The words `pr wait` and `pr land` ask pane.ci-wait or pane.ci-resume in, from the pane they run in
// and with their own process id, or null outside a pane: a plain terminal holds no slot.
export function ciWords(phase: 'wait' | 'resume', from: string | undefined, pid: number): string[] | null {
  return from === undefined || !isCommandPaneId(from) ? null : ['ci', from, phase, String(pid)];
}

// The words `pr land` asks `pane conflicted` in, as landedWords.
export function conflictedWords(branch: string, pullRequest: string, from: string | undefined): string[] {
  return ['conflicted', branch, pullRequest, ...fromWords(from)];
}

// What they print of the app's answer: its lines, or the first line of why no worker was released. An
// app from before \`pane landed\` refuses it with the whole usage after its first line.
export function landedLine(reply: SessionReply): string {
  return reply.ok ? reply.output : `no worker released: ${reply.output.split('\n')[0]}`;
}

// What `pr land` makes of the app's answer to `pane conflicted`: handed when an agent was sent
// /pr-conflicts (a line naming it), not when no agent is on the branch (''), and the first line of
// why not when the app refused, as an app from before `pane conflicted` does with its usage.
export function conflictedLine(reply: SessionReply): { handed: boolean; line: string } {
  return reply.ok ? { handed: reply.output !== '', line: reply.output } : { handed: false, line: `conflict not handed on: ${reply.output.split('\n')[0]}` };
}

// Whether the words say which project they act on without a folder to go by: a pane id names its own
// project, claim --project and list --all name theirs. The app reads it for a command from a folder in
// no open project (session-requests.ts), and outsidePaneRefusal for one from outside every pane.
export function namesItsTarget(command: SessionCommand): boolean {
  return 'id' in command || (command.kind === 'claim' && command.project !== null) || (command.kind === 'list' && command.all);
}

// Why a command run outside any pane is refused before it reaches the app, or null. A pane knows its
// project and a plain terminal does not, so a claim there has to name one: claiming in whatever
// project the terminal happens to stand in would be a guess.
export function outsidePaneRefusal(command: SessionCommand): string | null {
  // No main's worker is finished from outside every pane, so `pr land` and a board move there ask nothing.
  if (command.kind === 'landed') return 'outside a Dashboard pane, landed has no main whose worker it finished';
  if (command.kind === 'conflicted') return 'outside a Dashboard pane, conflicted has no main whose worker it hands work to';
  if (command.kind === 'claim' && !namesItsTarget(command)) {
    return 'outside a Dashboard pane, claim needs --project <name|aka> to say which project the worker is for';
  }
  return null;
}

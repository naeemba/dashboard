import type { Refused } from '../../../shared/app/bridge';
import { isAgentPick, type AgentPick } from '../../../shared/agents/agent-pick';
import { agentArguments, agentResumeArguments } from '../../../shared/panes/shell';
import { isPaneId, paneFromId, paneTaskLabel } from '../../../shared/panes/terminals';
import { workerArguments, workerPrompt, workerResumeArguments, workerSessionName } from '../../workers/dispatch';
import { isWorkerKindOrNull, type PaneKind, type WorkerKind } from '../../../shared/panes/pane-kind';
import { kindRefusal, readAskingAgent, type AskingAgent } from '../../workers/asking-agent';
import { defaultPaneKind } from '../../workers/pane-kind';
import type { ScreenStart } from '../../workers/screen-workers';
import type { AgentWork } from '../../runner/agent-panes';
import type { WorkerOff } from '../../workers/worker-off';
import { choiceArguments, withDefaults, withEveryModel, workerChoiceOf, type WorkerChoice } from '../../../shared/workers/worker-choice';
import type { Settings } from '../../../shared/settings/settings';
import { action } from '../action';
import { isFilledText, isFilledTextOrNull, NO_PANE } from '../input';

// Every agent the app starts in a pane goes through here: `pane run`, a ship, the review loop, a resume
// after a restart or from the drawer, and New Claude (workers-decision-8). It decides once whether
// the pane gets a Claude screen or Claude Code in its terminal, and starts the one it chose. A seventh
// caller is a row here.

export type PaneDispatchInput = {
  // The pane, as `2:3`, and the project whose page it is on.
  id: string;
  projectPath: string;
  // Where the agent works: the project, a card's worktree or a throwaway one.
  directory: string;
  // Its first prompt, or null for New Claude: a screen that waits for you to type.
  prompt: string | null;
  // A conversation to carry on (after a restart, from the drawer), or null for a new one.
  resume: string | null;
  cardId: string | null;
  // The page whose main the agent reports to, or null for a Claude opened by hand, which reports to
  // nobody. A ship's and the review loop's agent report to their project's main.
  dispatcherPath: string | null;
  // `pane run --screen`, `--terminal` or `--agent`; for a resume, what the conversation last ran as. Null
  // leaves it to the platform.
  as: WorkerKind | null;
  // The model, effort and mode main chose, none for a door that chooses nothing (startChoice).
  choice: WorkerChoice;
  // What the pane is called while the agent works there (paneTaskLabel): a card's title, `pane start
  // --name` or its prompt's first words; null for none, as New Claude and a plain worker's resume have.
  name: string | null;
  // The agent of the runner's that asked for the worker. It hears the report in place of the page's main.
  asker?: AskingAgent;
  // The agent and model `as` agent is to be, in place of whom the rules name. Refused with any other kind.
  pick?: AgentPick;
};

type PaneStarting = { projectPath: string; dispatcherPath: string | null; model: string | null; name: string | null };

export type PaneShell = { directory: string | undefined; running: boolean };

export type PaneDispatchPorts = {
  platform: string;
  shellCommand(): string;
  // The folder the app saves into, whose screenshots a worker is allowed to read (dispatch.ts).
  userData: string;
  // What a worker starts with off, and the model its subagents run on, asked at each start (worker-off.ts).
  workerOff(): WorkerOff;
  // A new conversation id, recorded in the session index the drawer lists with what it runs as and on.
  newSession(projectPath: string, directory: string, cardId: string | null, kind: PaneKind, choice: WorkerChoice): string;
  // What a conversation was started on, from the session index: none for one it does not know.
  startedWith(session: string): WorkerChoice;
  // settings workers.model, workers.effort and workers.everyModel, read at each start.
  defaults(): Pick<Settings['workers'], 'model' | 'effort' | 'everyModel'>;
  // A conversation carried on as `kind`, recorded for the next resume of it.
  ranAs(session: string, kind: PaneKind): void;
  // Before either half: the pane is the new agent's, main's worker when `dispatcherPath` names a main,
  // running on `model` when one was chosen, and called `name` (null for none), for pane list and the
  // pane's own frame.
  starting(id: string, start: PaneStarting): void;
  // The folder the pane's shell stands in, and whether one is running.
  shellOf(id: string): PaneShell;
  // The terminal half: the pane's shell started over in the folder, running these arguments.
  terminal(id: string, directory: string, agentArguments: string[]): void;
  // The pane's shell started over as a plain one in the folder, to sit hidden under a screen.
  plainShell(id: string, directory: string): void;
  // The screen half: a Claude screen drawn over the pane (screen-workers.ts).
  screen(id: string, projectPath: string, directory: string, start: ScreenStart, cardId: string | null, dispatcherPath: string | null): void;
  // The third: an agent of the runner's over the pane (agent-panes.ts).
  agent(id: string, projectPath: string, directory: string, work: AgentWork): void;
};

// New Claude, no prompt and nothing to carry on, is a screen. Anything else is what the door asked for,
// or the platform's default: a resume asks for what the conversation last ran as (the drawer reads the
// session index, a restart's are terminals'), so one of unknown kind opens the way pane run would.
export function paneKind(input: Pick<PaneDispatchInput, 'resume' | 'prompt' | 'as'>, platform: string): WorkerKind {
  if (input.prompt === null && input.resume === null) return 'screen';
  return input.as ?? defaultPaneKind(platform);
}

// Whether a screen's hidden shell is started over in its folder first: wherever it is not running there,
// as a terminal agent's start puts its shell there. Every worktree check (the status bar's branch, a
// removal's kill, the sweep's wait) reads the pane's folder off its shell, never off the screen.
export function screenNeedsShell(shell: PaneShell, directory: string): boolean {
  return !shell.running || shell.directory !== directory;
}

// What the agent starts on. A conversation carried on keeps what it was started on, a main's new worker
// takes settings workers.model and workers.effort for what its start left out, and a Claude opened by
// hand starts on Claude Code's own. workers.everyModel, when set, is the model of every start and
// resume a main's (a ship, the review loop, pane start), past a typed --model (withEveryModel).
export function startChoice(input: Pick<PaneDispatchInput, 'resume' | 'dispatcherPath' | 'choice'>, ports: Pick<PaneDispatchPorts, 'startedWith' | 'defaults'>): WorkerChoice {
  const started = input.resume === null ? null : ports.startedWith(input.resume);
  if (input.dispatcherPath === null) return started ?? input.choice;
  const defaults = ports.defaults();
  return withEveryModel(started ?? withDefaults(input.choice, defaults), defaults.everyModel);
}

// pane.open hands its `as` on to here, so it refuses one with the same words.
export const NOT_A_PANE_KIND: Refused = { refused: 'a pane runs a screen or a terminal' };

function paneDispatchInput(raw: Record<string, unknown>): PaneDispatchInput | Refused {
  const { id, projectPath, directory, prompt, resume, cardId, dispatcherPath, as, name, pick } = raw;
  const choice = workerChoiceOf(raw.choice);
  if (!isPaneId(id)) return NO_PANE;
  if (!isFilledText(projectPath) || !isFilledText(directory)) return { refused: 'no folder was given' };
  if (!isFilledTextOrNull(prompt) || !isFilledTextOrNull(resume) || !isFilledTextOrNull(cardId) || !isFilledTextOrNull(dispatcherPath) || !isFilledTextOrNull(name)) {
    return { refused: 'the pane request was not one the app could read' };
  }
  const asker = readAskingAgent(raw.asker);
  if (!isWorkerKindOrNull(as) || asker === null) return NOT_A_PANE_KIND;
  // Its conversations are the runner's, which start again by themselves.
  if (as === 'agent' && (prompt === null || resume !== null || dispatcherPath === null)) return { refused: 'an agent is started here on a task of a main\'s' };
  const refusedKind = kindRefusal(asker, as);
  if (refusedKind !== null) return { refused: refusedKind };
  if (pick !== undefined && !isAgentPick(pick)) return { refused: 'the agent that was picked was not one the app could read' };
  if (pick !== undefined && as !== 'agent') return { refused: 'only an agent the app runs itself is picked for a pane' };
  if (choice === undefined) return { refused: 'the worker\'s model, effort or mode was not one the app could read' };
  return { id, projectPath, directory, prompt, resume, cardId, dispatcherPath, as, choice, name, ...(asker && { asker }), ...(pick !== undefined && { pick }) };
}

// The action's whole run, synchronous: every pane it touches is set before the first await, so a door
// that goes on after the call (a restart's next pane, a ship's record) sees the agent started. A throw
// comes back as the call's rejection, which the door awaits into its own catch (a ship's `ship failed`,
// `session run failed`).
function startPane(ports: PaneDispatchPorts, input: PaneDispatchInput): { output: string } {
  const { id, projectPath, directory, prompt, resume, cardId, dispatcherPath } = input;
  const { index } = paneFromId(id);
  const kind = paneKind(input, ports.platform);
  const choice = startChoice(input, ports);
  const taskName = paneTaskLabel(input.name) ?? null;
  ports.starting(id, { projectPath, dispatcherPath, model: kind === 'agent' ? null : choice.model, name: taskName });
  if (kind === 'agent') {
    if (prompt === null || dispatcherPath === null) throw new Error(`${id} was to start an agent with no task`);
    if (screenNeedsShell(ports.shellOf(id), directory)) ports.plainShell(id, directory);
    ports.agent(id, projectPath, directory, { prompt, dispatcherPath, taskName, asker: input.asker, pick: input.pick });
    return { output: `started an agent in ${id}` };
  }
  if (resume !== null) ports.ranAs(resume, kind);
  if (kind === 'terminal') {
    ports.terminal(id, directory, terminalArguments(ports, input, index, choice));
    return { output: `started Claude Code in ${id}` };
  }
  if (screenNeedsShell(ports.shellOf(id), directory)) ports.plainShell(id, directory);
  const session = resume ?? ports.newSession(projectPath, directory, cardId, 'screen', choice);
  const first = prompt === null || dispatcherPath === null ? prompt : workerPrompt(prompt, dispatcherPath);
  const start = { session, resume: resume !== null, name: workerSessionName(projectPath, index), prompt: first, choice, taskName };
  ports.screen(id, projectPath, directory, start, cardId, dispatcherPath);
  return { output: `started a Claude screen in ${id}` };
}

// Reached through pane-actions.ts by every door: a ship and the review loop (attachPane), `pane run`,
// pane.open (New Claude, the drawer's resume) and pane.restore.
export const paneDispatch = action<PaneDispatchPorts, PaneDispatchInput, { output: string }>('pane.dispatch', {
  words: [],
  input: paneDispatchInput,
  run: async (ports, input) => startPane(ports, input),
});

// What Claude Code in the terminal is started with: a conversation carried on, or a new one, each as
// main's worker with its hooks or as a card's agent. Only a prompt reaches here new (paneKind).
function terminalArguments(ports: PaneDispatchPorts, input: PaneDispatchInput, index: number, choice: WorkerChoice): string[] {
  const { id, projectPath, directory, prompt, resume, cardId, dispatcherPath } = input;
  const shell = ports.shellCommand();
  if (resume !== null) return dispatcherPath === null ? agentResumeArguments(shell, resume, choiceArguments(choice, null)) : workerResumeArguments(shell, id, projectPath, directory, resume, ports.userData, ports.workerOff(), choice);
  if (prompt === null) throw new Error(`${id} was to start Claude Code with no prompt`);
  const session = ports.newSession(projectPath, directory, cardId, 'terminal', choice);
  if (dispatcherPath === null) return agentArguments(shell, prompt, session);
  return workerArguments(shell, projectPath, directory, id, index, prompt, dispatcherPath, session, ports.userData, ports.workerOff(), choice);
}

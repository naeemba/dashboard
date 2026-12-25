import { allCommands, invocation } from '../../workflow/hook-answer';
import { workerPrompt } from '../../workers/dispatch';
import { action } from '../action';
import { isPaneId } from '../../../shared/panes/terminals';
import { screenCommand } from '../../../shared/chat/chat-commands';
import { addressOrNull, isFilledText, NO_PANE } from '../input';
import { readAskingAgent, type AskingAgent } from '../../workers/asking-agent';
import type { Address } from '../../messages/message-store';

// Text into a pane, from `pane send`: whatever is in it is the asker's to know, an agent, a prompt, a
// REPL. A worker screen takes it as a prompt; its hidden shell would only swallow it.
//
// Text a main sends an agent is work handed to it, whoever started the agent: the pane becomes that
// main's worker, as a `pane run` makes it, and the text ends with the line telling it to report there
// (workers-decision-1). Only to an agent that tells the app its turn ends (reportsTurns): a shell or a
// REPL would run the line, and an agent without the worker hooks would be listed at work forever,
// its stop never told and the app never closing it.

type PaneSendInput = {
  id: string;
  text: string;
  // The page whose main is sending.
  dispatcherPath: string;
  // The session whose words they are, null for the app's own: the door's, never the text's.
  from: Address | null;
  // The agent of the runner's that sends, which hears the worker's report in place of the page's main.
  asker?: AskingAgent;
};

export type PaneSendPorts = {
  // Whether an agent runs in the pane: Claude Code in its terminal, or a Claude screen over it.
  agentIn(id: string): boolean;
  // Whether the pane's shell has a program in the foreground (runsAProgram): a Claude opened by hand, an
  // editor, a REPL. Always false on Windows, where the foreground cannot be read.
  programRunsIn(id: string): boolean;
  // Whether a Claude screen runs in the pane.
  screenIn(id: string): boolean;
  // Whether an agent of the runner's does.
  runnerAgentIn(id: string): boolean;
  // Whether the pane is a main's worker now, which a terminal agent is only when it was started with
  // the worker hooks (pane.dispatch with a dispatcher) or handed work since.
  mainsWorkerIn(id: string): boolean;
  // The pane is that main's worker from now on: its stop is told there and main may release it.
  handTo(id: string, dispatcherPath: string, asker?: AskingAgent): void;
  // The text as the screen's next prompt, or typed into the pane's shell when it has none, Enter
  // pressed a moment after (panePrompt). Answers why nothing was typed, for a pane whose session is
  // being replaced (pane-handovers.ts) or one that has answered `from` too often, else null.
  prompt(id: string, text: string, from: Address | null): string | null;
};

// Whether the pane's agent says when its turn ends: a Claude screen always does, through its own
// hooks, and so does an agent of the runner's; Claude Code in the terminal only when it was started as a worker. One you resumed from the
// drawer or a Claude opened in a terminal by hand has no hooks.
function reportsTurns(ports: Pick<PaneSendPorts, 'agentIn' | 'screenIn' | 'runnerAgentIn' | 'mainsWorkerIn'>, id: string): boolean {
  return ports.screenIn(id) || ports.runnerAgentIn(id) || (ports.agentIn(id) && ports.mainsWorkerIn(id));
}

// Whether text typed into a shell starts Claude Code: `claude` as the first word of any of its commands,
// by name or by path, read the way the running-app guard reads a command line, the commands nested in one too.
// Only asked of a shell at its prompt, since an agent or a program takes the same text as input.
// ponytail: it reads the text. `npx @anthropic-ai/claude-code`, a `$(…)` or a script of your own that
// runs claude still gets through; matching those means running the shell. A program that does not read
// its input, npm test or make, leaves the text for the shell to run once it exits.
export function startsClaude(text: string): boolean {
  return allCommands(text).some((part) => invocation(part, 'claude') !== null);
}

export const STARTS_CLAUDE_REFUSAL = 'typing claude starts a worker with none of the app\'s settings that never'
  + ' reports to you: start it with pane start (--card, --worktree or --in <folder>)';

// The setting a line like `/model opus` changes: model, effort or fast. It starts no turn, so it gets no
// report ask (which would reach the command as its arguments) and the pane is not counted at work. Any
// other slash command, a skill like `pane conflicted`'s /pr-conflicts, is work and handed over as a
// prompt is. On a screen these are the screen's own commands, read only from its box, so
// pane.send refuses them there; pane.model switches a screen's model.
const SETTING_COMMANDS: ReadonlySet<string> = new Set(['model', 'effort', 'fast']);
export function settingCommand(text: string): string | null {
  const kind = screenCommand(text)?.kind;
  return kind !== undefined && SETTING_COMMANDS.has(kind) ? kind : null;
}

export const screenSettingRefusal = (id: string, setting: string): string => `/${setting} on a screen is the screen's own`
  + ` command, never the session's: ${setting === 'model' ? `pane model ${id} <name>` : 'only typed in its box'}`;

// `handed`: the pane's agent is the sending main's worker now.
export const paneSend = action<PaneSendPorts, PaneSendInput, { output: string; handed: boolean }>('pane.send', {
  words: [],
  input({ id, text, dispatcherPath, from, ...raw }) {
    const asker = readAskingAgent(raw.asker);
    if (asker === null) return { refused: 'the sending agent was not one the app could read' };
    if (!isPaneId(id)) return NO_PANE;
    return typeof text === 'string' && isFilledText(dispatcherPath) ? { id, text, dispatcherPath, from: addressOrNull(from), ...(asker && { asker }) } : { refused: 'no text or sending main was given' };
  },
  async run(ports, { id, text, dispatcherPath, from, asker }) {
    if (!ports.agentIn(id) && !ports.programRunsIn(id) && startsClaude(text)) return { refused: STARTS_CLAUDE_REFUSAL };
    const setting = settingCommand(text);
    if (setting !== null && (ports.screenIn(id) || ports.runnerAgentIn(id))) return { refused: screenSettingRefusal(id, setting) };
    const handed = setting === null && reportsTurns(ports, id);
    // An agent of the runner's has been told that its last message is its report.
    const typed = handed && !ports.runnerAgentIn(id) ? workerPrompt(text, dispatcherPath) : text;
    // Handed over only once typed: the session the text was refused for is not the main's worker.
    // Before any report of the turn, which the session's hooks and the Enter typed after both wait for.
    const refused = ports.prompt(id, typed, from);
    if (refused !== null) return { refused };
    if (handed) ports.handTo(id, dispatcherPath, asker);
    return { output: `typed into ${id}`, handed };
  },
});

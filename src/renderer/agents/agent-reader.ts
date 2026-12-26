import { agentConversation, type AgentConversation } from './agent-conversation';
import type { SessionLine } from '../../shared/agents/session-line';
import type { AgentPaneRead, AgentPaneState } from '../../shared/app/bridge';

// The conversation in an agent's pane, kept up with what main pushes. Lines pushed while a read is on its
// way are held until it lands: it may have them already, or they may come after its last.

export type AgentReader = {
  // A read was asked for.
  reading(): void;
  landed(read: AgentPaneRead): void;
  // False when lines are missing between these and those before, or they are another session's: all of it
  // has to be read again.
  take(session: string, lines: SessionLine[]): boolean;
  // The same for how the session stands, which its lines do not say.
  stands(state: AgentPaneState): boolean;
  session(): string | null;
  // Its agent, by its recipe's id.
  agent(): string | null;
  // Why no agent is there, when the conversation does not say it.
  refused(): string | null;
  isOpening(): boolean;
  // The session's agent runs, as far as its lines say.
  isUp(): boolean;
  conversation(): AgentConversation;
};

export function agentReader(): AgentReader {
  let folded = agentConversation();
  let session: string | null = null;
  let agent: string | null = null;
  let refused: string | null = null;
  let isOpening = true;
  let last = 0;
  let early: (() => boolean)[] | null = null;

  function fold(line: SessionLine): void {
    last = line.order;
    folded.take(line);
    if (line.kind !== 'opened' && line.kind !== 'closed') return;
    isOpening = false;
    if (line.kind === 'opened') refused = null;
  }

  function add(lines: SessionLine[]): boolean {
    for (const line of lines) {
      if (line.order <= last) continue;
      if (line.order !== last + 1) return false;
      fold(line);
    }
    return true;
  }

  function take(from: string, lines: SessionLine[]): boolean {
    return from === session && add(lines);
  }

  function stands(state: AgentPaneState): boolean {
    if (state.session !== session) return false;
    ({ agent, isOpening, refused } = state);
    if (state.isInterrupted) folded.interrupted();
    return true;
  }

  function afterRead(what: () => boolean): boolean {
    if (early === null) return what();
    early.push(what);
    return true;
  }

  return {
    reading() {
      early ??= [];
    },
    landed(read) {
      folded = agentConversation();
      last = 0;
      ({ session } = read);
      read.lines.forEach(fold);
      stands(read);
      const waiting = early ?? [];
      early = null;
      for (const what of waiting) what();
    },
    take: (from, lines) => afterRead(() => take(from, lines)),
    stands: (state) => afterRead(() => stands(state)),
    session: () => session,
    agent: () => agent,
    refused: () => refused,
    isOpening: () => isOpening,
    isUp: () => folded.isUp(),
    conversation: () => folded.read(),
  };
}

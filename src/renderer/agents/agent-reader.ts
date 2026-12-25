import { agentConversation, type AgentConversation } from '../../shared/agents/agent-conversation';
import type { SessionLine } from '../../shared/agents/session-line';
import type { AgentPaneRead } from '../../shared/app/bridge';

// The conversation in an agent's pane, kept up with what main pushes. Lines pushed while a read is on its
// way are held until it lands: it may have them already, or they may come after its last.

export type AgentReader = {
  // A read was asked for.
  reading(): void;
  landed(read: AgentPaneRead): void;
  // False when lines are missing between these and those before, or they are another session's: all of it
  // has to be read again.
  take(session: string, lines: SessionLine[]): boolean;
  session(): string | null;
  // Why no agent is there, when the conversation does not say it.
  refused(): string | null;
  isOpening(): boolean;
  conversation(): AgentConversation;
};

export function agentReader(): AgentReader {
  let folded = agentConversation();
  let session: string | null = null;
  let refused: string | null = null;
  let isOpening = true;
  let last = 0;
  let early: { session: string; lines: SessionLine[] }[] | null = null;

  function fold(line: SessionLine): void {
    last = line.order;
    folded.take(line);
    if (line.kind === 'opened' || line.kind === 'closed') isOpening = false;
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

  return {
    reading() {
      early ??= [];
    },
    landed(read) {
      folded = agentConversation();
      last = 0;
      ({ session, refused } = read);
      read.lines.forEach(fold);
      ({ isOpening } = read);
      if (read.isInterrupted) folded.interrupted();
      const waiting = early ?? [];
      early = null;
      for (const pushed of waiting) if (pushed.session === session) add(pushed.lines);
    },
    take(from, lines) {
      if (early !== null) {
        early.push({ session: from, lines });
        return true;
      }
      return from === session && add(lines);
    },
    session: () => session,
    refused: () => refused,
    isOpening: () => isOpening,
    conversation: () => folded.read(),
  };
}

import type { SessionLine } from '../../shared/agents/session-line';
import type { Content } from '../../shared/agents/agent-record';

// The agent's last message of the turn that ended, which is a worker's report: '' for a turn that said
// nothing. `lines` are a conversation's, joined (joined-lines.ts), and `own` the agent's own name for the
// session, since a subagent speaks in it too.
export function lastMessage(lines: readonly SessionLine[], own: string | null | undefined): string {
  const said = new Map<string, string>();
  const words = (content: readonly Content[] | undefined): string => (content ?? []).flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('');
  let last = '';
  for (const line of lines) {
    if (line.kind !== 'event' || line.session !== own) continue;
    const { record } = line;
    if (record.kind !== 'message') continue;
    if (record.who === 'person') last = '';
    if (record.who !== 'agent') continue;
    const text = (record.content === undefined ? said.get(record.id) ?? '' : words(record.content)) + words(record.append);
    said.set(record.id, text);
    last = text;
  }
  return last.trim();
}

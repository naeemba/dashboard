import type { RewindFilesResult } from '@anthropic-ai/claude-agent-sdk';
import type { Refused } from '../../../shared/app/bridge';
import { isRecord } from '../../../shared/app/is-record';
import { conversationAfterRewind, type RewindChoice, type RewindPoint } from '../../../shared/chat/chat-rewind';
import { action, isRefused } from '../action';
import { isFilledText, isSlot } from '../input';
import { stillWorking, WORKER_KEEPS_ITS_CONVERSATION } from '../../chat/slot-conversation';
import type { ConversationPorts } from './conversation-ports';
import { pageFolder } from '../../projects/page-folder';

// A prompt picked in /rewind. The code goes back first, counted by a dry run, and a rewind that cannot
// put it back leaves the conversation alone too. The conversation goes back by closing the session and
// starting one that resumes up to the message before the prompt; before the first one there is nothing
// to resume, which is a new conversation.

export type SessionRewindPorts = ConversationPorts & {
  // The files the session changed since `pointId` put back, or with `dryRun` only counted. Starts the
  // session if it has ended, since only a running one can rewind.
  rewindFiles(slot: number, projectPath: string, pointId: string, dryRun: boolean): Promise<RewindFilesResult>;
  // Why `change` would start no new conversation now, null when it would.
  newConversationRefusal(slot: number): Refused | null;
};

type SessionRewindInput = { slot: number; point: RewindPoint; choice: RewindChoice };

function read(raw: Record<string, unknown>): SessionRewindInput | null {
  const { slot, point, choice } = raw;
  if (!isSlot(slot) || !isRecord(point) || !isRecord(choice) || !isFilledText(point.id)) return null;
  if (!(point.before === null || typeof point.before === 'string')) return null;
  if (typeof choice.code !== 'boolean' || typeof choice.conversation !== 'boolean') return null;
  return { slot, point: point as RewindPoint, choice: choice as RewindChoice };
}

// The refusal of a rewind on main's worker screen or under a running turn, which /rewind asks too
// before its sheets open.
export const rewindRefusal = (ports: Pick<ConversationPorts, 'conversation' | 'working'>, slot: number): string | undefined => {
  if (ports.conversation(slot).keeps) return WORKER_KEEPS_ITS_CONVERSATION;
  return ports.working(slot) ? stillWorking('rewind') : undefined;
};

export const sessionRewind = action<SessionRewindPorts, SessionRewindInput, { output: string; restored: RewindFilesResult | null }>('session.rewind', {
  words: [],
  input: (raw) => read(raw) ?? { refused: 'the prompt to rewind to was not one the app could read' },
  async run(ports, { slot, point, choice }) {
    const projectPath = pageFolder(ports, slot);
    const refused = rewindRefusal(ports, slot);
    if (refused !== undefined) return { refused };
    if (isRefused(projectPath)) return projectPath;
    // Asked before the files go back, or a refused rewind would have undone them.
    const notStarted = conversationAfterRewind(point, choice, null) === 'forget' ? ports.newConversationRefusal(slot) : null;
    if (notStarted !== null) return notStarted;
    const conversation = ports.conversation(slot);
    let restored: RewindFilesResult | null = null;
    if (choice.code) {
      const preview = await ports.rewindFiles(slot, projectPath, point.id, true);
      restored = preview.canRewind ? { ...preview, ...(await ports.rewindFiles(slot, projectPath, point.id, false)) } : preview;
    }
    const conversationRewind = conversationAfterRewind(point, choice, restored);
    if (conversationRewind !== 'keep') {
      const notChanged = await ports.change(slot, projectPath, conversation, conversationRewind === 'forget' ? undefined : conversationRewind);
      if (notChanged !== null) return notChanged;
    }
    return { output: `rewound to ${point.id}`, restored };
  },
});

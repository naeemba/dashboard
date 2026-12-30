import type { ModelInfo, PermissionResult, Query, SlashCommand } from '@anthropic-ai/claude-agent-sdk';
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import type { ChatContent, ChatPreferences, ChatSessions, ChatState, ConversationPage, ExportWrite } from '../../shared/app/bridge';
import { measureOf, type ChatMeasure } from '../../shared/chat/chat-status';
import { EMPTY_TRANSCRIPT, withEarlier } from '../../shared/chat/chat-transcript';
import { HISTORY_CONVERSATIONS, sentPrompts, staleConversations, type PromptsRead } from '../../shared/chat/chat-history';
import { changeMcpServer, mcpServers, type McpAction, type McpServer } from '../../shared/chat/chat-mcp';
import { pdfRefusal, type PdfRead } from '../../shared/chat/chat-pdf';
import { taskOutputRefusal, type TaskOutputRead } from '../../shared/chat/chat-agents';
import { rewindPoints, rewoundTo, type RewindPoint } from '../../shared/chat/chat-rewind';
import type { ChannelHandler, Channels } from '../app/channels';
import { replaceFile } from '../app/replace-file';
import { projectFiles } from '../app/git';
import { recordWeeklyUsage } from '../usage/weekly-usage-file';
import { fileCandidates } from '../nvim/file-open';
import { exportTarget } from './chat-export-target';
import { findChatFiles } from './chat-file-find';
import { sessionToMeasure } from './chat-start';
import { conversationPage } from './conversation-pages';
import { onScreen, type SlotConversation } from './slot-conversation';
import { resumeRefusal } from '../actions/session/resume';
import { rewindRefusal } from '../actions/session/rewind';
import { claudeFolder } from '../workers/language-servers';
import type { PermissionAsk } from '../../shared/chat/chat-elicitation';
import type { ChatHost } from './chat-sessions';
import { NO_PROJECT_FOLDER, pageFolder } from '../projects/page-folder';
import { isRefused } from '../actions/action';

// The Claude screen's channels: what a screen reads of the page's session and the sends that are not
// actions. chat-sessions.ts holds the sessions and hands this what it needs of them.

export type ChatChannelPorts = {
  host: Pick<ChatHost, 'projectPath'>;
  send(slot: number, content: ChatContent): void;
  withdraw(slot: number, id: string): Promise<boolean>;
  // The slot's session, started if it is not running.
  running(slot: number, projectPath: string): Promise<Query>;
  // The slot's session if one is running or starting, never started for the asking.
  session(slot: number): Promise<Query> | undefined;
  // The slot's turn stopped, if a session is running.
  interrupt(slot: number): void;
  // The questions the slot's session waits on, and one of them answered.
  asks(slot: number): Promise<PermissionAsk[]>;
  answer(slot: number, id: string, result: PermissionResult): void;
  conversation(slot: number, projectPath?: string): SlotConversation;
  preferences(slot: number): ChatPreferences;
  // Whether the slot's session is mid-turn.
  working(slot: number): boolean;
};

// A channel only a slot with a folder answers: the rest answer `none`.
export function inProject<A extends unknown[], T>(
  host: Pick<ChatHost, 'projectPath'>,
  none: NoInfer<T>,
  answer: (slot: number, projectPath: string, ...rest: A) => T | Promise<T>,
): ChannelHandler {
  return async (_screen: string, slot: number, ...rest: A) => {
    const folder = pageFolder(host, slot);
    return isRefused(folder) ? none : answer(slot, folder, ...rest);
  };
}

// The call /btw makes. The pinned SDK has it on every query but does not declare it yet.
type SideQuestions = { askSideQuestion(question: string): Promise<{ response: string } | null> };

export function registerChatChannels(table: Channels, ports: ChatChannelPorts): void {
  const { host, running, session } = ports;
  const handle = <A extends unknown[], T>(channel: string, none: NoInfer<T>, answer: (slot: number, projectPath: string, ...rest: A) => T | Promise<T>): void => {
    table.handle(channel, inProject(host, none, answer));
  };

  table.on('chat:send', (_screen, slot: number, content: ChatContent) => { ports.send(slot, content); });

  // The slash commands the session would run, for the menu. The list is the CLI's, and only a running
  // session has it; one that has ended is started again by the asking, as a prompt would.
  handle('chat-commands:read', [], async (slot, projectPath): Promise<SlashCommand[]> => (await running(slot, projectPath)).supportedCommands());

  // The project's files for the @ list.
  handle('chat-files:read', [], (_slot, projectPath): Promise<string[]> => projectFiles(projectPath));

  // /export saving the conversation: the file goes in the project's folder, a name typed with a folder
  // in it relative to there, never outside it and never over a file (exportTarget). Answers where it
  // went, or the refusal as a value; it throws only when the write fails.
  handle('chat-export:write', { refused: NO_PROJECT_FOLDER }, (_slot, projectPath, name: string, text: string): ExportWrite => {
    const target = exportTarget(projectPath, name, existsSync);
    if ('path' in target) replaceFile(target.path, text);
    return target;
  });

  // The models /model lists, as the session offers them; asking starts it, as the command list does.
  handle('chat-models:read', [], async (slot, projectPath): Promise<ModelInfo[]> => (await running(slot, projectPath)).supportedModels());

  // The project's earlier conversations, as Claude Code's own /resume lists them for the folder:
  // a worktree's are its own, so a worker's conversations do not crowd the project's. Refused under a
  // running turn before the sheet opens, as session.resume would refuse the one picked.
  handle('chat-sessions:read', { current: null, sessions: [] }, async (slot, projectPath): Promise<ChatSessions | { refused: string }> => {
    const working = resumeRefusal(ports, slot);
    if (working !== undefined) return { refused: working };
    const { listSessions } = await import('@anthropic-ai/claude-agent-sdk');
    const found = await listSessions({ dir: projectPath, includeWorktrees: false, limit: 50 });
    return {
      current: onScreen(ports.conversation(slot, projectPath)),
      sessions: found.map(({ sessionId, summary, lastModified, gitBranch }) => ({ sessionId, summary, lastModified, gitBranch })),
    };
  });

  table.handle('chat:withdraw', (_screen, slot: number, id: string): Promise<boolean> => ports.withdraw(slot, id));

  // /btw: a question answered from the conversation so far and never added to it (chat-decision-8).
  // Null for no answer.
  handle('chat-side-question:ask', null, async (slot, projectPath, question: string): Promise<string | null> => {
    const query = await running(slot, projectPath);
    return (await (query as unknown as SideQuestions).askSideQuestion(question))?.response ?? null;
  });

  // The prompts sent in the project's recent conversations, newest conversation first, for the history
  // search. Read from their transcripts as the screen reads its own back, so the terminal's
  // conversations in the folder count too. The page's own conversation is left out: it moves with
  // every message, so it would be read whole on every Ctrl+R, and the screen already holds it. Any
  // other is read again only once it has changed, and only what this call listed is kept, per project.
  const promptsRead = new Map<string, Map<string, PromptsRead>>();
  handle('chat-history:read', [], async (slot, projectPath): Promise<string[][]> => {
    const { getSessionMessages, listSessions } = await import('@anthropic-ai/claude-agent-sdk');
    const { live } = ports.conversation(slot, projectPath);
    const found = (await listSessions({ dir: projectPath, includeWorktrees: false, limit: HISTORY_CONVERSATIONS }))
      .filter(({ sessionId }) => sessionId !== live);
    const kept = promptsRead.get(projectPath) ?? new Map<string, PromptsRead>();
    const stale = new Set(staleConversations(found, kept));
    const read = new Map(await Promise.all(found.map(async ({ sessionId, lastModified }): Promise<[string, PromptsRead]> => {
      const prompts = stale.has(sessionId)
        ? sentPrompts(withEarlier(EMPTY_TRANSCRIPT, await getSessionMessages(sessionId, { dir: projectPath })).entries)
        : kept.get(sessionId)?.prompts ?? [];
      return [sessionId, { lastModified, prompts }];
    })));
    promptsRead.set(projectPath, read);
    return [...read.values()].map(({ prompts }) => prompts);
  });

  table.on('chat:interrupt', (_screen, slot: number) => ports.interrupt(slot));

  // Only a running session has tasks, so neither starts one. The session reports the change itself,
  // as a task_notification or task_updated, and the strip follows that.
  table.handle('chat-task:stop', async (_screen, slot: number, taskId: string) => {
    await (await session(slot))?.stopTask(taskId);
  });

  table.handle('chat-task:background', async (_screen, slot: number, toolUseId?: string): Promise<boolean> => {
    return (await session(slot))?.backgroundTasks(toolUseId) ?? false;
  });

  // A shell or Monitor task's output for the agents list's viewer, which asks again while it is open.
  // Reading changes nothing, so this is a channel, not an action. Claude Code answers get_task_output
  // for a running task and once more after it ends; the SDK's Query has the call but not its type.
  type OutputQuery = Query & { getTaskOutput?: (id: string) => Promise<TaskOutputRead> };
  table.handle('chat-task:output', async (_screen, slot: number, taskId: string): Promise<TaskOutputRead> => {
    const query: OutputQuery | undefined = await session(slot);
    if (!query?.getTaskOutput) return { refused: taskOutputRefusal(query) };
    return query.getTaskOutput(taskId);
  });

  table.on('chat:answer', (_screen, slot: number, id: string, result: PermissionResult) => { ports.answer(slot, id, result); });

  // What the status line shows: how full the context window is, read from the last response rather
  // than counted again, the model by its shown name, and the plan's limits. The limits come from an
  // experimental call; a release that drops it leaves the line without them and nothing else. A screen
  // shown for the first time asks with `start`, which is what starts a page's session; any other
  // measure, a model picked after the session ended say, reads null rather than starting a CLI. Null
  // means no session to measure and nothing else: the renderer prints it as NOT_RUNNING
  // (chat-measure-refresh.ts).
  handle('chat:measure', null, async (slot, projectPath, start: boolean): Promise<ChatMeasure | null> => {
    const measured = await sessionToMeasure(start, () => running(slot, projectPath), session(slot));
    if (!measured) return null;
    const [context, models, usage] = await Promise.all([
      measured.getContextUsage({ detail: 'summary' }),
      measured.supportedModels(),
      measured.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors: true }).catch(() => null),
    ]);
    const measure = measureOf(context, models, usage, Date.now());
    recordWeeklyUsage(measure.sevenDay, measure.at);
    return measure;
  });

  // The conversation this page would resume, read back from its transcript, as far as a /rewind left it.
  // A worker screen's, once it has one on disk.
  async function transcript(slot: number): Promise<Record<string, unknown>[]> {
    const projectPath = pageFolder(host, slot);
    if (isRefused(projectPath)) return [];
    const { live, cut } = ports.conversation(slot, projectPath);
    if (live === undefined) return [];
    const { getSessionMessages } = await import('@anthropic-ai/claude-agent-sdk');
    return rewoundTo(await getSessionMessages(live, { dir: projectPath }), cut);
  }

  // What a screen opening this page needs at once: the questions the session is waiting on, and the choices
  // made so far. Every open project asks at launch, so the conversation is apart, below.
  table.handle('chat:read', async (_screen, slot: number): Promise<ChatState> => (
    { asks: await ports.asks(slot), preferences: ports.preferences(slot) }
  ));

  // The conversation this page would resume, a page at a time from its end, asked for once its screen is
  // looked at. One a /rewind left cut is read whole: the cut can be anywhere in it, and the next prompt
  // carries it on in a file of its own.
  handle('chat-conversation:read', { messages: [], before: null }, async (slot, projectPath, before?: number): Promise<ConversationPage> => {
    const { live, cut } = ports.conversation(slot, projectPath);
    if (live === undefined) return { messages: [], before: null };
    if (cut !== undefined) return { messages: await transcript(slot), before: null };
    return conversationPage(live, projectPath, claudeFolder(process.env, homedir()), before ?? undefined);
  });

  // A PDF the conversation names, for the tile that opens it. A mention is relative to the session's
  // folder, as Claude Code reads it; a Read call's path is whole. A page with no folder has nowhere a
  // mention could be.
  table.handle('pdf:read', async (_screen, slot: number, file: string): Promise<PdfRead> => {
    const [absolute] = fileCandidates(file, [host.projectPath(slot)], homedir());
    if (absolute === undefined) return { refused: pdfRefusal(file, null) };
    const size = await stat(absolute).then((info) => (info.isFile() ? info.size : null), () => null);
    const refused = pdfRefusal(file, size);
    if (refused !== null) return { refused };
    return { data: (await readFile(absolute)).toString('base64') };
  });

  // The files the paths in the screen's messages name (chat-file-find.ts), a worker report's `folder`
  // before the session's own. A page with no folder has none.
  handle('chat-files:find', [], (_slot, projectPath, paths: string[], folder: string | null) => (
    findChatFiles(paths, folder === null ? [projectPath] : [folder, projectPath], homedir())
  ));

  // The prompts /rewind lists. Refused on main's worker screen, and under a running turn, before
  // either sheet opens, as session.rewind would refuse after them.
  table.handle('chat-prompts:read', async (_screen, slot: number): Promise<RewindPoint[] | { refused: string }> => {
    const refused = rewindRefusal(ports, slot);
    if (refused !== undefined) return { refused };
    return rewindPoints(await transcript(slot));
  });

  // The session's MCP servers for /mcp, and the one picked reconnected, disabled or enabled. Both start
  // a session that has ended, as the slash list does, since only a running one has servers.
  handle('chat-mcp:read', [], async (slot, projectPath): Promise<McpServer[]> => mcpServers(await (await running(slot, projectPath)).mcpServerStatus()));

  handle('chat-mcp:change', undefined, async (slot, projectPath, name: string, action: McpAction): Promise<void> => {
    await changeMcpServer(await running(slot, projectPath), name, action);
  });
}

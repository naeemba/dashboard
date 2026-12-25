import { StringDecoder } from 'node:string_decoder';
import type * as kit from '@agentclientprotocol/sdk/experimental/v2/unstable';
import type { AgentRecord, Content, SessionOption, SessionState, StateRecord, TokenCount, ToolCallContent, ToolCallRecord } from '../../../shared/agents/agent-record';
import { isRecord } from '../../../shared/app/is-record';
import type { AcpDialect, Version2Permission, Version2Update } from './dialect';
import type { TextsOfChange } from './version-1';

// One session's updates into our records. Whatever it cannot read, a kind the kit does not know or a
// known kind with its fields wrong, comes out as an `extra` holding the update whole.
export function recordReader(dialect: AcpDialect): (update: Record<string, unknown>) => AgentRecord {
  const outputs = new Map<string, StringDecoder>();
  const toVersion2 = dialect.updateReader();
  const read = (update: Record<string, unknown>): AgentRecord => {
    try {
      const newer = toVersion2(update);
      const record = isComplete(newer) ? recordOf(newer, outputs) : undefined;
      if (record !== undefined) return record;
    } catch {
      // A field of the wrong shape: kept as it came, below.
    }
    return { kind: 'extra', name: String(update.sessionUpdate), data: update };
  };
  return (update) => {
    const record = read(update);
    const { _meta: meta } = update;
    // A null clears what was attached, but not on a chunk, and in version 1 for a few kinds only.
    const clears = meta === null && (dialect.version === 2 ? !('append' in record) : CLEARED_IN_VERSION_1.includes(String(update.sessionUpdate)));
    return isRecord(meta) || clears ? { ...record, meta } : record;
  };
}

const CLEARED_IN_VERSION_1 = ['cursor_update', 'session_message', 'subagent_update'];

// The fields a record cannot be made without. A wrong one elsewhere either fails its reading or is
// harmless to keep.
const TEXT = (value: unknown): boolean => typeof value === 'string';
const REQUIRED: Record<string, Record<string, (value: unknown) => boolean>> = {
  user_message: { messageId: TEXT },
  user_message_chunk: { messageId: TEXT, content: isRecord },
  agent_message: { messageId: TEXT },
  agent_message_chunk: { messageId: TEXT, content: isRecord },
  agent_thought: { messageId: TEXT },
  agent_thought_chunk: { messageId: TEXT, content: isRecord },
  session_message: { messageId: TEXT },
  session_message_chunk: { messageId: TEXT, content: isRecord },
  tool_call_update: { toolCallId: TEXT },
  tool_call_content_chunk: { toolCallId: TEXT, content: isRecord },
  terminal_update: { terminalId: TEXT },
  terminal_output_chunk: { terminalId: TEXT, data: TEXT },
  plan_removed: { planId: TEXT },
  state_update: { state: TEXT },
  notice: { severity: TEXT, title: TEXT },
  cursor_update: { cursorId: TEXT },
  session_rewound: { cursorId: TEXT },
  subagent_update: { sessionId: TEXT },
};
const isComplete = (update: Version2Update): boolean =>
  Object.entries(REQUIRED[update.sessionUpdate] ?? {}).every(([field, isRight]) => isRight((update as Record<string, unknown>)[field]));

const WHO = {
  user_message: 'person', user_message_chunk: 'person',
  agent_message: 'agent', agent_message_chunk: 'agent',
  agent_thought: 'thinking', agent_thought_chunk: 'thinking',
  session_message: 'session', session_message_chunk: 'session',
} as const;

function recordOf(update: Version2Update, outputs: Map<string, StringDecoder>): AgentRecord | undefined {
  switch (update.sessionUpdate) {
    case 'user_message':
    case 'agent_message':
    case 'agent_thought':
    case 'session_message': {
      const { messageId, content, sessionUpdate, senderSessionId, recipientSessionId } = update as Partial<kit.SessionMessage> & kit.AgentMessage & { sessionUpdate: keyof typeof WHO };
      return given({ kind: 'message', id: messageId, who: WHO[sessionUpdate], from: senderSessionId, to: recipientSessionId, ...replaced(content, contentOf) });
    }
    case 'user_message_chunk':
    case 'agent_message_chunk':
    case 'agent_thought_chunk':
    case 'session_message_chunk': {
      const { messageId, content, sessionUpdate } = update as kit.ContentChunk & { sessionUpdate: keyof typeof WHO };
      return { kind: 'message', id: messageId, who: WHO[sessionUpdate], append: [contentOf(content)] };
    }
    case 'tool_call_update':
      return toolCallRecord(update as kit.ToolCallUpdate);
    case 'tool_call_content_chunk': {
      const { toolCallId, content } = update as kit.ToolCallContentChunk;
      return { kind: 'tool-call', id: toolCallId, append: [toolCallContentOf(content)] };
    }
    case 'terminal_update': {
      const { terminalId, command, cwd, output, exitStatus } = update as kit.TerminalUpdate;
      if (output !== undefined) outputs.delete(terminalId);
      return given({
        kind: 'terminal', id: terminalId, command, folder: cwd,
        output: output === undefined ? undefined : decoded(outputs, terminalId, output?.data ?? ''),
        exit: exitStatus ? { code: exitStatus.exitCode ?? null, signal: exitStatus.signal ?? null } : exitStatus,
      });
    }
    case 'terminal_output_chunk': {
      const { terminalId, data } = update as kit.TerminalOutputChunk;
      return { kind: 'terminal', id: terminalId, append: decoded(outputs, terminalId, data) };
    }
    case 'plan_update':
      return planRecord((update as kit.PlanUpdate).plan);
    case 'plan_removed':
      return { kind: 'plan', id: (update as kit.PlanRemoved).planId, removed: true };
    case 'state_update':
      return stateRecord(update as StateFields);
    case 'usage_update': {
      const { used, size, cost } = update as kit.UsageUpdate;
      return given({ kind: 'usage', used, size, cost: cost ? { amount: cost.amount, currency: cost.currency } : cost });
    }
    case 'notice': {
      const { severity, title, description } = update as kit.Notice;
      return given({ kind: 'notice', severity, title, description: description ?? undefined });
    }
    case 'subagent_update': {
      const { sessionId, title, description, state, capabilities } = update as kit.SubagentUpdate;
      const told = state ? stateRecord(state as StateFields) : undefined;
      return given({
        kind: 'child', id: sessionId, title, description, state: state ? told?.state : state, stopped: told?.stopped, error: told?.error,
        ...(capabilities !== undefined && { cancel: isRecord(capabilities?.cancel) }),
      });
    }
    case 'cursor_update': {
      const { cursorId, anchor, capabilities } = update as kit.CursorUpdate;
      return given({ kind: 'cursor', id: cursorId, at: anchor ? anchorOf(anchor) : undefined, ...(capabilities !== undefined && { fork: capabilities?.fork != null, rewind: capabilities?.rewind != null }) });
    }
    case 'session_rewound':
      return { kind: 'cursor', id: (update as kit.SessionRewound).cursorId, rewound: true };
    case 'session_info_update':
      return given({ kind: 'details', title: (update as kit.SessionInfoUpdate).title });
    case 'config_option_update':
      return { kind: 'details', options: (update as kit.ConfigOptionUpdate).configOptions.map(sessionOption) };
    case 'available_commands_update':
      return {
        kind: 'details',
        commands: (update as kit.AvailableCommandsUpdate).availableCommands.map(({ name, description, type }) => ({ name, description, type })),
      };
    case 'replay_complete':
      return { kind: 'history-end' };
    default:
      return undefined;
  }
}

// Leaves out what the agent left out, so an absent field stays "unchanged" when the record is written as JSON or merged.
function given<const Fields extends object>(fields: Fields): Fields {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as Fields;
}

// The same where a null says no more than leaving the field out.
export function known<Fields extends object>(fields: Fields): { [Field in keyof Fields]?: NonNullable<Fields[Field]> } {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value != null)) as { [Field in keyof Fields]?: NonNullable<Fields[Field]> };
}

const replaced = <Item, Ours>(content: Item[] | null | undefined, ours: (item: Item) => Ours): { content?: Ours[] } =>
  (content === undefined ? {} : { content: (content ?? []).map(ours) });

function contentOf(block: kit.ContentBlock): Content {
  if (block.type === 'text' && typeof block.text === 'string') return { type: 'text', text: block.text };
  if (block.type === 'image' && typeof block.data === 'string') return { type: 'image', data: block.data, mimeType: String(block.mimeType) };
  return { type: 'other', content: block };
}

export const blockOf = (content: Content): unknown => (content.type === 'other' ? content.content : content);

function toolCallRecord(call: kit.ToolCallUpdate): ToolCallRecord {
  return given({
    kind: 'tool-call', id: call.toolCallId, name: call.name, title: call.title, action: call.kind, status: call.status,
    ...replaced(call.content, toolCallContentOf),
    files: call.locations === undefined ? undefined : (call.locations ?? []).map(({ path, line }) => given({ path, line })),
    input: call.rawInput, output: call.rawOutput,
  });
}

function toolCallContentOf(item: kit.ToolCallContent): ToolCallContent {
  switch (item.type) {
    case 'content':
      return contentOf((item as kit.Content).content);
    case 'terminal':
      return { type: 'terminal', id: (item as kit.Terminal).terminalId };
    case 'session':
      return { type: 'session', id: (item as kit.SessionReference).sessionId };
    case 'diff': {
      const { changes, patch, texts } = item as kit.Diff & { texts?: TextsOfChange };
      return given({
        type: 'file-change',
        files: changes.map((change) => given({ change: change.operation, path: String(change.path), from: 'oldPath' in change ? String(change.oldPath) : undefined })),
        patch: patch?.text, ...texts,
      });
    }
    default:
      return { type: 'other', content: item };
  }
}

// Each chunk is base64 of bytes, cut anywhere, so half a letter waits for the chunk with its other half.
function decoded(outputs: Map<string, StringDecoder>, terminal: string, data: string): string {
  const decoder = outputs.get(terminal) ?? new StringDecoder('utf8');
  outputs.set(terminal, decoder);
  return decoder.write(Buffer.from(data, 'base64'));
}

function planRecord(plan: kit.PlanUpdateContent): AgentRecord | undefined {
  if (typeof plan.planId !== 'string') return undefined;
  if (plan.type === 'items') {
    const entries = (plan as kit.PlanItems).entries.map(({ content, status, priority }) => ({ text: content, status, priority }));
    return { kind: 'plan', id: plan.planId, entries };
  }
  if (plan.type === 'markdown') return { kind: 'plan', id: plan.planId, text: (plan as kit.PlanMarkdown).content };
  return { kind: 'plan', id: plan.planId, other: plan };
}

type StateFields = {
  state: string;
  stopReason?: string | null;
  error?: { message?: string } | null;
  usage?: kit.Usage | null;
  background?: ({ type: string } & Record<string, unknown>)[] | null;
};
const STATES: Record<string, SessionState> = { running: 'running', idle: 'idle', requires_action: 'needs-you' };

function stateRecord({ state, stopReason, error, usage, background }: StateFields): StateRecord {
  return given({
    kind: 'state',
    state: STATES[state] ?? 'unknown',
    stopped: stopReason ?? undefined,
    error: error?.message,
    tokens: usage ? tokensOf(usage) : undefined,
    background: background?.map((work) => ({ type: work.type, id: String(work.terminalId ?? work.toolCallId ?? work.sessionId ?? '') })),
  });
}

function tokensOf(usage: kit.Usage): TokenCount {
  return given({
    total: usage.totalTokens, input: usage.inputTokens, output: usage.outputTokens,
    thinking: usage.thoughtTokens ?? undefined, cacheRead: usage.cachedReadTokens ?? undefined, cacheWrite: usage.cachedWriteTokens ?? undefined,
  });
}

function anchorOf({ type, ...fields }: kit.CursorAnchor): { type: string; id: string; position: string } {
  const { messageId, toolCallId, compactionId, position } = fields as Record<string, unknown>;
  return { type, id: String(messageId ?? toolCallId ?? compactionId ?? ''), position: String(position ?? '') };
}

function sessionOption(option: kit.SessionConfigOption): SessionOption {
  const named = given({ id: option.configId, name: option.name, description: option.description ?? undefined, category: option.category ?? undefined });
  if (option.type === 'boolean') return { ...named, type: 'switch', value: (option as kit.SessionConfigBoolean).currentValue };
  if (option.type !== 'select') return { ...named, type: 'other', option };
  const { currentValue, options } = option as kit.SessionConfigSelect;
  // Either a list of choices, or a list of groups of them.
  const choices = options.flatMap((choice): kit.SessionConfigSelectOption[] => ('options' in choice ? choice.options : [choice]));
  return {
    ...named, type: 'choice', value: currentValue,
    choices: choices.map(({ value, name, description }) => given({ value, name, description: description ?? undefined })),
  };
}

// The question, without the id we give it.
export function permissionQuestion({ title, description, subject, options }: Version2Permission) {
  const about = (subject ?? {}) as { type?: string; toolCall?: kit.ToolCallUpdate; toolCallId?: string; command?: string; cwd?: string };
  return given({
    asks: 'permission' as const,
    title,
    description: description ?? undefined,
    toolCall: about.toolCall?.toolCallId ?? about.toolCallId ?? undefined,
    command: about.command,
    folder: about.cwd,
    choices: options.map(({ optionId, name, kind }) => ({ id: optionId, name, effect: kind })),
  });
}

// What the agent says of the call it asks about. It may have said nothing of it before.
export function askedToolCall({ subject }: Version2Permission): ToolCallRecord | undefined {
  const call = subject?.type === 'tool_call' ? (subject as kit.ToolCallPermissionSubject).toolCall : undefined;
  return call === undefined ? undefined : toolCallRecord(call);
}

export function quotaRecord(params: unknown): AgentRecord {
  try {
    const { pools } = params as kit.QuotaStatusUpdateNotification;
    return {
      kind: 'quota',
      limits: pools.map(({ poolId, label, description, url, state, meters }) => ({
        ...known({ label, description, url, state }),
        id: poolId,
        meters: meters.map(({ meterId, label, usedPercent, used, limit, remaining, unit, window, resetsAt, status }) =>
          ({ ...known({ label, usedPercent, used, limit, remaining, unit, window, resetsAt, status }), id: meterId })),
      })),
    };
  } catch {
    return { kind: 'extra', name: 'quota/status_update', data: params };
  }
}

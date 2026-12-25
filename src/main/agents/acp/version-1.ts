import { randomUUID } from 'node:crypto';
import type * as kit from '@agentclientprotocol/sdk/unstable';
import type * as next from '@agentclientprotocol/sdk/experimental/v2/unstable';
import { programFields, type AcpDialect, type Version2Permission, type Version2Update } from './dialect';
import { known } from './records';

export const version1: AcpDialect = {
  version: 1,
  answerEndsTurn: true,
  abilities: (initialized) => {
    const capabilities = (initialized.agentCapabilities ?? {}) as kit.AgentCapabilities;
    const session = capabilities.sessionCapabilities;
    return {
      resume: capabilities.loadSession === true || session?.resume != null,
      replay: capabilities.loadSession === true,
      // Version 1 has no word on a prompt during a turn. The trial's agent took one, and then answered
      // both under the second, the first with no text (docs/research/v3-trial.md#the-25-calls).
      messageDuringTurn: false,
      close: session?.close != null,
      images: capabilities.promptCapabilities?.image === true,
      instructions: session?.systemPrompt != null,
      fork: session?.fork != null,
      quota: capabilities.quota != null,
      signInState: capabilities.auth?.status != null,
    };
  },
  identity: (initialized) => initialized.agentInfo,
  tools: (tools) => tools.map((tool) => programFields(tool) satisfies kit.McpServer),
  resume: (replay) => ({ method: replay ? 'session/load' : 'session/resume', params: {} }),
  optionValue: (value) => (typeof value === 'boolean' ? { type: 'boolean', value } : { value }),
  updateReader,
  permission: (params) => {
    const { toolCall, ...rest } = params as kit.RequestPermissionRequest;
    return { ...rest, title: toolCall.title ?? '', subject: { type: 'tool_call', toolCall: toolCallOf(toolCall) } } as Version2Permission;
  },
};

// `state_update` is the end of a turn, as agent-connection.ts reads it here. The agent can go on after it by
// itself, with what a subagent reported.
const ENDS_THE_MESSAGE = ['tool_call', 'session_message', 'session_message_chunk', 'compaction_update', 'state_update'];

function updateReader(): (update: Record<string, unknown>) => Version2Update {
  // The message the last chunk belonged to. A chunk of another kind, or anything between two chunks
  // that has a place of its own in the conversation, starts a new one.
  let open: { kind: string; id: string } | undefined;
  return (raw) => {
    if (ENDS_THE_MESSAGE.includes(String(raw.sessionUpdate))) open = undefined;
    const update = raw as kit.SessionUpdate;
    switch (update.sessionUpdate) {
      case 'user_message_chunk':
      case 'agent_message_chunk':
      case 'agent_thought_chunk': {
        if (update.messageId != null) return update as Version2Update;
        if (open?.kind !== update.sessionUpdate) open = { kind: update.sessionUpdate, id: randomUUID() };
        return { ...update, messageId: open.id };
      }
      case 'tool_call':
        return { ...toolCallOf(update), status: update.status ?? 'pending', sessionUpdate: 'tool_call_update' };
      case 'tool_call_update':
        return { ...toolCallOf(update), sessionUpdate: 'tool_call_update' };
      case 'plan':
        // Version 1 has one plan a session, and no id for it.
        return { sessionUpdate: 'plan_update', plan: { type: 'items', planId: 'plan', entries: update.entries } };
      case 'config_option_update':
        return { ...update, configOptions: update.configOptions.map(optionOf) };
      case 'available_commands_update':
        return { ...update, availableCommands: update.availableCommands.map((command) => ({ type: 'command', ...command }) as next.AvailableCommand) };
      default:
        return update as Version2Update;
    }
  };
}

const optionOf = ({ id, ...option }: kit.SessionConfigOption): next.SessionConfigOption => ({ configId: id, ...option }) as next.SessionConfigOption;

// In version 1 a null means the same as leaving the field out; in version 2 it clears the field.
function toolCallOf(call: kit.ToolCallUpdate | kit.ToolCall): next.ToolCallUpdate {
  const given = known(call) as typeof call;
  if (given.content == null) return given as next.ToolCallUpdate;
  return { ...given, content: given.content.map((item) => (item.type === 'diff' ? changeOf(item) : item)) } as next.ToolCallUpdate;
}

// Version 1 sends the texts and leaves the comparing to us; version 2 has a list of files and a patch.
export type TextsOfChange = { before: string | null; after: string };
const changeOf = ({ path, oldText, newText }: kit.Diff): next.Diff & { type: 'diff'; texts: TextsOfChange } => ({
  type: 'diff',
  changes: [{ operation: oldText == null ? 'add' : 'modify', path } as next.DiffChange],
  texts: { before: oldText ?? null, after: newText },
});

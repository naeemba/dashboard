import type * as kit from '@agentclientprotocol/sdk/experimental/v2/unstable';
import { programFields, type AcpDialect, type Version2Permission, type Version2Update } from './dialect';

// ACP version 2, a preview: a bump of the kit can change it without a word in our code.
export const version2: AcpDialect = {
  version: 2,
  answerEndsTurn: false,
  // Resuming with a replay, closing, and taking a prompt during a turn are part of version 2 itself.
  abilities: (initialized) => {
    const { session, quota, auth } = (initialized.capabilities ?? {}) as kit.AgentCapabilities;
    return {
      resume: true,
      replay: true,
      messageDuringTurn: true,
      close: true,
      images: session?.prompt?.image != null,
      instructions: session?.systemPrompt != null,
      fork: session?.fork != null,
      quota: quota != null,
      signInState: auth?.status != null,
    };
  },
  identity: (initialized) => initialized.info,
  tools: (tools) => tools.map((tool) => ({ type: 'stdio', ...programFields(tool) }) satisfies kit.McpServer),
  resume: () => ({ method: 'session/resume', params: { replayFrom: { type: 'start' } satisfies kit.ReplayFrom } }),
  optionValue: (value) => ({ type: typeof value === 'boolean' ? 'boolean' : 'id', value }),
  updateReader: () => (update) => update as Version2Update,
  permission: (params) => params as Version2Permission,
};

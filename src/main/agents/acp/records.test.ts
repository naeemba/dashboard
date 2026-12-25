import { describe, expect, it } from 'vitest';
import { isToolCallRunning, type AgentRecord } from '../../../shared/agents/agent-record';
import { permissionQuestion, quotaRecord, recordReader } from './records';
import { version1 } from './version-1';
import { version2 } from './version-2';

type Update = Record<string, unknown>;
const reader = (dialect = version2): ((update: Update) => AgentRecord) => recordReader(dialect);
const base64 = (bytes: Uint8Array | string): string => Buffer.from(bytes as string).toString('base64');

describe('an update of version 2', () => {
  it.each<[string, Update, AgentRecord]>([
    ['a whole message', { sessionUpdate: 'agent_message', messageId: 'm', content: [{ type: 'text', text: 'Hi' }] }, { kind: 'message', id: 'm', who: 'agent', content: [{ type: 'text', text: 'Hi' }] }],
    ['a cleared message', { sessionUpdate: 'agent_thought', messageId: 'm', content: null }, { kind: 'message', id: 'm', who: 'thinking', content: [] }],
    ['a message with nothing new in it', { sessionUpdate: 'user_message', messageId: 'm' }, { kind: 'message', id: 'm', who: 'person' }],
    ['a picture', { sessionUpdate: 'user_message_chunk', messageId: 'm', content: { type: 'image', data: 'AA==', mimeType: 'image/png' } }, { kind: 'message', id: 'm', who: 'person', append: [{ type: 'image', data: 'AA==', mimeType: 'image/png' }] }],
    ['content of a kind we do not know', { sessionUpdate: 'agent_message_chunk', messageId: 'm', content: { type: 'smell', of: 'rain' } }, { kind: 'message', id: 'm', who: 'agent', append: [{ type: 'other', content: { type: 'smell', of: 'rain' } }] }],
    ['a message between sessions', { sessionUpdate: 'session_message', messageId: 'm', senderSessionId: 'a', recipientSessionId: 'b', content: [{ type: 'text', text: 'Hi' }] }, { kind: 'message', id: 'm', who: 'session', from: 'a', to: 'b', content: [{ type: 'text', text: 'Hi' }] }],
    ['more of one', { sessionUpdate: 'session_message_chunk', messageId: 'm', content: { type: 'text', text: '!' } }, { kind: 'message', id: 'm', who: 'session', append: [{ type: 'text', text: '!' }] }],
    [
      'a call with everything in it',
      {
        sessionUpdate: 'tool_call_update', toolCallId: 'c', name: 'Edit', title: null, kind: 'edit', status: 'paused', locations: [{ path: '/a', line: 3 }], rawOutput: 'ok',
        content: [
          { type: 'terminal', terminalId: 't' }, { type: 'session', sessionId: 's' }, { type: 'hologram' },
          { type: 'diff', changes: [{ operation: 'move', oldPath: '/a', path: '/b' }, { operation: 'delete', path: '/c' }], patch: { format: 'git_patch', text: 'diff' } },
        ],
      },
      {
        kind: 'tool-call', id: 'c', name: 'Edit', title: null, action: 'edit', status: 'paused', files: [{ path: '/a', line: 3 }], output: 'ok',
        content: [
          { type: 'terminal', id: 't' }, { type: 'session', id: 's' }, { type: 'other', content: { type: 'hologram' } },
          { type: 'file-change', files: [{ change: 'move', path: '/b', from: '/a' }, { change: 'delete', path: '/c' }], patch: 'diff' },
        ],
      },
    ],
    ['a call whose files are cleared', { sessionUpdate: 'tool_call_update', toolCallId: 'c', locations: null, content: null }, { kind: 'tool-call', id: 'c', files: [], content: [] }],
    ['more of a call', { sessionUpdate: 'tool_call_content_chunk', toolCallId: 'c', content: { type: 'terminal', terminalId: 't' } }, { kind: 'tool-call', id: 'c', append: [{ type: 'terminal', id: 't' }] }],
    ['a command that ended', { sessionUpdate: 'terminal_update', terminalId: 't', command: 'ls', cwd: '/a', output: { data: base64('a\n') }, exitStatus: { exitCode: 0 } }, { kind: 'terminal', id: 't', command: 'ls', folder: '/a', output: 'a\n', exit: { code: 0, signal: null } }],
    ['a command killed', { sessionUpdate: 'terminal_update', terminalId: 't', exitStatus: { signal: 'SIGKILL' } }, { kind: 'terminal', id: 't', exit: { code: null, signal: 'SIGKILL' } }],
    ['a terminal cleared', { sessionUpdate: 'terminal_update', terminalId: 't', output: null, exitStatus: null }, { kind: 'terminal', id: 't', output: '', exit: null }],
    ['a plan of steps', { sessionUpdate: 'plan_update', plan: { type: 'items', planId: 'p', entries: [{ content: 'Look', status: 'pending', priority: 'high' }] } }, { kind: 'plan', id: 'p', entries: [{ text: 'Look', status: 'pending', priority: 'high' }] }],
    ['a plan in prose', { sessionUpdate: 'plan_update', plan: { type: 'markdown', planId: 'p', content: '# Look' } }, { kind: 'plan', id: 'p', text: '# Look' }],
    ['a plan of a kind we do not know', { sessionUpdate: 'plan_update', plan: { type: 'song', planId: 'p' } }, { kind: 'plan', id: 'p', other: { type: 'song', planId: 'p' } }],
    ['a plan taken away', { sessionUpdate: 'plan_removed', planId: 'p' }, { kind: 'plan', id: 'p', removed: true }],
    [
      'work left in the background',
      { sessionUpdate: 'state_update', state: 'idle', stopReason: 'end_turn', background: [{ type: 'terminal', terminalId: 't' }, { type: 'tool_call', toolCallId: 'c' }, { type: 'subagent', sessionId: 's' }, { type: 'dream' }] },
      { kind: 'state', state: 'idle', stopped: 'end_turn', background: [{ type: 'terminal', id: 't' }, { type: 'tool_call', id: 'c' }, { type: 'subagent', id: 's' }, { type: 'dream', id: '' }] },
    ],
    ['a state we do not know', { sessionUpdate: 'state_update', state: 'asleep' }, { kind: 'state', state: 'unknown' }],
    ['tokens in full', { sessionUpdate: 'state_update', state: 'idle', usage: { totalTokens: 6, inputTokens: 1, outputTokens: 2, thoughtTokens: 1, cachedReadTokens: 1, cachedWriteTokens: 1 } }, { kind: 'state', state: 'idle', tokens: { total: 6, input: 1, output: 2, thinking: 1, cacheRead: 1, cacheWrite: 1 } }],
    ['the context used', { sessionUpdate: 'usage_update', used: 5, size: 10, cost: { amount: 0.1, currency: 'USD' } }, { kind: 'usage', used: 5, size: 10, cost: { amount: 0.1, currency: 'USD' } }],
    ['a cost taken back', { sessionUpdate: 'usage_update', cost: null }, { kind: 'usage', cost: null }],
    ['a notice', { sessionUpdate: 'notice', severity: 'warning', title: 'Slow', description: null }, { kind: 'notice', severity: 'warning', title: 'Slow' }],
    ['a subagent', { sessionUpdate: 'subagent_update', sessionId: 's', title: 'Look', state: { state: 'requires_action' } }, { kind: 'child', id: 's', title: 'Look', state: 'needs-you' }],
    [
      'a subagent that failed, and can be stopped',
      { sessionUpdate: 'subagent_update', sessionId: 's', state: { state: 'idle', stopReason: 'error', error: { code: 1, message: 'Overloaded' } }, capabilities: { cancel: {} } },
      { kind: 'child', id: 's', state: 'idle', stopped: 'error', error: 'Overloaded', cancel: true },
    ],
    ['a subagent that can no longer be stopped, in a state taken back', { sessionUpdate: 'subagent_update', sessionId: 's', state: null, capabilities: null }, { kind: 'child', id: 's', state: null, cancel: false }],
    ['a place to go back to', { sessionUpdate: 'cursor_update', cursorId: 'x', anchor: { type: 'user_message', messageId: 'm', position: 'before' }, capabilities: { rewind: {} } }, { kind: 'cursor', id: 'x', at: { type: 'user_message', id: 'm', position: 'before' }, fork: false, rewind: true }],
    ['a place with no more to it', { sessionUpdate: 'cursor_update', cursorId: 'x' }, { kind: 'cursor', id: 'x' }],
    ['a place that can do nothing any more', { sessionUpdate: 'cursor_update', cursorId: 'x', capabilities: null }, { kind: 'cursor', id: 'x', fork: false, rewind: false }],
    ['a session taken back', { sessionUpdate: 'session_rewound', cursorId: 'x' }, { kind: 'cursor', id: 'x', rewound: true }],
    ['a title', { sessionUpdate: 'session_info_update', title: 'Lynx' }, { kind: 'details', title: 'Lynx' }],
    ['the commands', { sessionUpdate: 'available_commands_update', availableCommands: [{ type: 'command', name: 'context', description: 'Show it', input: null }] }, { kind: 'details', commands: [{ type: 'command', name: 'context', description: 'Show it' }] }],
    ['the end of a replay', { sessionUpdate: 'replay_complete' }, { kind: 'history-end' }],
    ['what the agent attached', { sessionUpdate: 'replay_complete', _meta: { origin: 'x' } }, { kind: 'history-end', meta: { origin: 'x' } }],
    ['what it attached, taken away', { sessionUpdate: 'agent_message', messageId: 'm', _meta: null }, { kind: 'message', id: 'm', who: 'agent', meta: null }],
    ['a chunk with nothing attached', { sessionUpdate: 'agent_message_chunk', messageId: 'm', content: { type: 'text', text: 'x' }, _meta: null }, { kind: 'message', id: 'm', who: 'agent', append: [{ type: 'text', text: 'x' }] }],
  ])('%s', (_, update, record) => {
    expect(reader()(update)).toEqual(record);
  });

  it('options in groups, a switch, and one of a kind we do not know', () => {
    const option = { sessionUpdate: 'config_option_update', configOptions: [
      { configId: 'model', name: 'Model', description: 'Which', type: 'select', currentValue: 'b', options: [{ groupId: 'g', name: 'G', options: [{ value: 'b', name: 'B', description: 'Big' }] }] },
      { configId: 'fast', name: 'Fast', type: 'boolean', currentValue: true },
      { configId: 'mood', name: 'Mood', type: 'dial' },
    ] };
    expect(reader()(option)).toEqual({ kind: 'details', options: [
      { id: 'model', name: 'Model', description: 'Which', type: 'choice', value: 'b', choices: [{ value: 'b', name: 'B', description: 'Big' }] },
      { id: 'fast', name: 'Fast', type: 'switch', value: true },
      { id: 'mood', name: 'Mood', type: 'other', option: { configId: 'mood', name: 'Mood', type: 'dial' } },
    ] });
  });

  it('puts a letter cut in two between chunks together again', () => {
    const read = reader();
    const [first, second] = [Buffer.from('é').subarray(0, 1), Buffer.from('é').subarray(1)];
    expect(read({ sessionUpdate: 'terminal_output_chunk', terminalId: 't', data: base64(first) })).toEqual({ kind: 'terminal', id: 't', append: '' });
    expect(read({ sessionUpdate: 'terminal_output_chunk', terminalId: 't', data: base64(second) })).toEqual({ kind: 'terminal', id: 't', append: 'é' });
  });

  it.each<[string, Update]>([
    ['a kind the kit does not know', { sessionUpdate: 'weather_update' }],
    ['one it knows and we have no record for', { sessionUpdate: 'compaction_update', compactionId: 'k' }],
    ['a message without an id', { sessionUpdate: 'agent_message', content: [] }],
    ['a list that is none', { sessionUpdate: 'agent_message', messageId: 'm', content: 'Hi' }],
    ['a plan without an id', { sessionUpdate: 'plan_update', plan: { type: 'items' } }],
    ['no kind at all', {}],
  ])('keeps %s whole', (_, update) => {
    expect(reader()(update)).toEqual({ kind: 'extra', name: String(update.sessionUpdate), data: update });
  });

  it('tells a balance, and why a pool is closed', () => {
    const pools = [{
      poolId: 'credit', label: null, description: 'No card on file', url: 'https://example.com/usage', state: 'unavailable',
      meters: [{ meterId: 'balance', usedPercent: null, remaining: 12.5, unit: 'USD' }, { meterId: 'hours', used: 3, limit: 10, unit: 'requests', window: 'PT5H' }],
    }];
    expect(quotaRecord({ pools })).toEqual({ kind: 'quota', limits: [{
      id: 'credit', description: 'No card on file', url: 'https://example.com/usage', state: 'unavailable',
      meters: [{ id: 'balance', remaining: 12.5, unit: 'USD' }, { id: 'hours', used: 3, limit: 10, unit: 'requests', window: 'PT5H' }],
    }] });
  });

  it('asks about a command with the folder it would run in', () => {
    const subject = { type: 'command' as const, command: 'rm -rf build', cwd: '/work' };
    expect(permissionQuestion({ sessionId: 's', title: 'Remove?', subject, options: [] })).toEqual({ asks: 'permission', title: 'Remove?', command: 'rm -rf build', folder: '/work', choices: [] });
  });

  it('keeps limits it cannot read', () => {
    expect(quotaRecord({ pools: 'none' })).toEqual({ kind: 'extra', name: 'quota/status_update', data: { pools: 'none' } });
  });
});

describe('an update of version 1', () => {
  it.each<[string, Update, AgentRecord]>([
    ['a new call, with no state', { sessionUpdate: 'tool_call', toolCallId: 'c', title: 'ls' }, { kind: 'tool-call', id: 'c', title: 'ls', status: 'pending' }],
    ['a null, which clears nothing', { sessionUpdate: 'tool_call_update', toolCallId: 'c', title: null, content: null, status: 'failed' }, { kind: 'tool-call', id: 'c', status: 'failed' }],
    ['a null attached, which clears nothing', { sessionUpdate: 'tool_call_update', toolCallId: 'c', _meta: null }, { kind: 'tool-call', id: 'c' }],
    ['a null attached to a subagent, which clears', { sessionUpdate: 'subagent_update', sessionId: 's', _meta: null }, { kind: 'child', id: 's', meta: null }],
    [
      'the texts of a change',
      { sessionUpdate: 'tool_call_update', toolCallId: 'c', content: [{ type: 'diff', path: '/a', oldText: 'x', newText: 'y' }, { type: 'diff', path: '/b', newText: 'z' }] },
      { kind: 'tool-call', id: 'c', content: [
        { type: 'file-change', files: [{ change: 'modify', path: '/a' }], before: 'x', after: 'y' },
        { type: 'file-change', files: [{ change: 'add', path: '/b' }], before: null, after: 'z' },
      ] },
    ],
    ['its one plan', { sessionUpdate: 'plan', entries: [{ content: 'Look', status: 'pending', priority: 'low' }] }, { kind: 'plan', id: 'plan', entries: [{ text: 'Look', status: 'pending', priority: 'low' }] }],
    ['the options', { sessionUpdate: 'config_option_update', configOptions: [{ id: 'fast', name: 'Fast', type: 'boolean', currentValue: false }] }, { kind: 'details', options: [{ id: 'fast', name: 'Fast', type: 'switch', value: false }] }],
    ['the commands', { sessionUpdate: 'available_commands_update', availableCommands: [{ name: 'x', description: 'X' }] }, { kind: 'details', commands: [{ type: 'command', name: 'x', description: 'X' }] }],
    ['a mode, which only it has', { sessionUpdate: 'current_mode_update', currentModeId: 'plan' }, { kind: 'extra', name: 'current_mode_update', data: { sessionUpdate: 'current_mode_update', currentModeId: 'plan' } }],
  ])('%s', (_, update, record) => {
    expect(reader(version1)(update)).toEqual(record);
  });

  const chunkOf = (read: ReturnType<typeof reader>) => (kind: string): string =>
    (read({ sessionUpdate: kind, content: { type: 'text', text: 'x' } }) as { id: string }).id;

  it('starts a new message with other words for who speaks', () => {
    const [first, again, thought, back] = ['agent_message_chunk', 'agent_message_chunk', 'agent_thought_chunk', 'agent_message_chunk'].map(chunkOf(reader(version1)));
    expect(again).toBe(first);
    expect(new Set([first, thought, back]).size).toBe(3);
  });

  it.each<[string, Update]>([
    ['a call', { sessionUpdate: 'tool_call', toolCallId: 'c', title: 'ls' }],
    ['a message between sessions', { sessionUpdate: 'session_message', messageId: 'm', content: [] }],
    ['a piece of one', { sessionUpdate: 'session_message_chunk', messageId: 'm', content: { type: 'text', text: 'x' } }],
    ['a compaction', { sessionUpdate: 'compaction_update', compactionId: 'c' }],
    ['the end of a turn', { sessionUpdate: 'state_update', state: 'idle' }],
  ])('starts a new message after %s', (_, between) => {
    const read = reader(version1);
    const before = chunkOf(read)('agent_message_chunk');
    read(between);
    expect(chunkOf(read)('agent_message_chunk')).not.toBe(before);
  });
});

describe('isToolCallRunning', () => {
  it.each([
    ['pending', 'running', true], ['in_progress', 'running', true], [undefined, 'running', true], [null, 'running', true],
    ['paused', 'running', false], ['completed', 'running', false], ['failed', 'running', false], ['cancelled', 'running', false],
    // Left over from a turn that was cut, or waiting for a permission.
    ['pending', 'idle', false], ['pending', 'needs-you', false],
  ] as const)('of %s while the session is %s', (status, session, running) => {
    expect(isToolCallRunning(status, session)).toBe(running);
  });
});

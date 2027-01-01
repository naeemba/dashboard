import { describe, expect, it } from 'vitest';
import { applyMessage, EMPTY_TRANSCRIPT } from './chat-transcript';

const assistant = (content: unknown[], parent: string | null) => ({ type: 'assistant', parent_tool_use_id: parent, message: { content } });

function afterHandback(input: Record<string, unknown>, result: string, name = 'SubagentHandback') {
  const transcript = [
    assistant([{ type: 'tool_use', id: 'a1', name: 'Agent', input: {} }], null),
    assistant([{ type: 'tool_use', id: 'h1', name, input }], 'a1'),
    { type: 'user', parent_tool_use_id: 'a1', message: { content: [{ type: 'tool_result', tool_use_id: 'h1', content: result }] } },
  ].reduce(applyMessage, EMPTY_TRANSCRIPT);
  const call = transcript.entries[0];
  return { conversation: transcript.agents.a1, steps: call.kind === 'tool' ? call.steps : undefined };
}

describe('a subagent\'s handback', () => {
  it('is a message in its conversation and in its Agent call\'s steps', () => {
    const answer = { kind: 'text', text: '```mermaid\ngraph TD\n```' };
    expect(afterHandback({ message: answer.text }, '{"success":true}')).toEqual({ conversation: [answer], steps: [answer] });
  });

  it.each([
    ['refused', { message: 'report' }, '{"success":false}'],
    ['without a message', {}, '{"success":true}'],
    ['with an empty message', { message: '' }, '{"success":true}'],
  ])('stays a tool line when %s', (_, input, result) => {
    const line = { kind: 'tool', name: 'SubagentHandback' };
    expect(afterHandback(input, result)).toMatchObject({ conversation: [line], steps: [line] });
  });

  it('is not read from another tool\'s call that has a message', () => {
    const line = { kind: 'tool', name: 'SendMessage' };
    expect(afterHandback({ message: 'hi' }, '{"success":true}', 'SendMessage')).toMatchObject({ conversation: [line], steps: [line] });
  });
});

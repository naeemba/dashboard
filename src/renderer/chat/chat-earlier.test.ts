import { describe, expect, it } from 'vitest';
import { registeredLead, resultText } from '../../shared/jobs/job-result';
import { addedBefore, withPageBefore } from './chat-earlier';
import { applyMessage, EMPTY_TRANSCRIPT, type ChatEntry } from '../../shared/chat/chat-transcript';

const user = (content: unknown) => ({ type: 'user', parent_tool_use_id: null, message: { content } });
const assistant = (content: unknown) => ({ type: 'assistant', parent_tool_use_id: null, message: { content, usage: { input_tokens: 10, output_tokens: 5 } } });

const CONVERSATION = [
  user('run the tests'),
  assistant([{ type: 'tool_use', id: 'call', name: 'Bash', input: { command: 'job run' } }]),
  user([{ type: 'tool_result', tool_use_id: 'call', content: `${registeredLead('j7', false)}running now. End your turn now` }]),
  assistant([{ type: 'text', text: 'waiting' }]),
  user(resultText({ id: 'j7', command: 'pnpm test', folder: '/work/app', log: '/l/j7', startedAt: '2026-12-01T10:00:00.000Z', endedAt: '2026-12-01T10:00:58.000Z', exitCode: 0 }, ['ok'])),
  assistant([{ type: 'text', text: 'they pass' }]),
];

describe('withPageBefore', () => {
  it('makes the conversation one read would, a job\'s result on the call in the earlier page', () => {
    const whole = CONVERSATION.reduce(applyMessage, EMPTY_TRANSCRIPT);
    expect(whole.entries).toContainEqual(expect.objectContaining({ kind: 'tool', job: expect.objectContaining({ id: 'j7' }) }));
    const end = CONVERSATION.slice(4).reduce(applyMessage, EMPTY_TRANSCRIPT);
    const { entries, readings } = withPageBefore(end, CONVERSATION.slice(0, 4));
    expect(entries).toEqual(whole.entries);
    expect(readings).toEqual(whole.readings);
  });
});

describe('addedBefore', () => {
  const [one, two, three, four] = ['one', 'two', 'three', 'four'].map((text): ChatEntry => ({ kind: 'text', text }));

  it('counts the entries now above those drawn, also when the first drawn was replaced', () => {
    expect(addedBefore([three, four], [one, two, three, four])).toBe(2);
    expect(addedBefore([three, four], [one, two, { ...three }, four])).toBe(2);
  });

  it('counts none for entries added below, a first drawing, or another conversation', () => {
    expect(addedBefore([one], [one, two])).toBe(0);
    expect(addedBefore([], [one, two])).toBe(0);
    expect(addedBefore([one, two], [three, four])).toBe(0);
  });
});

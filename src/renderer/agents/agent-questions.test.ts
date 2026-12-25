import { describe, expect, it } from 'vitest';
import type { Question } from '../../shared/agents/agent-record';
import type { ChatEntry } from '../../shared/chat/chat-transcript';
import { callAsked, digitAnswer, questionLines, questionTitle, takesDigit } from './agent-questions';

type Permission = Extract<Question, { asks: 'permission' }>;
const asked = (more: Partial<Permission> = {}): Permission => ({
  kind: 'question', id: 'q', asks: 'permission', title: 'Remove the notes?', command: 'rm notes.txt',
  choices: [{ id: 'yes', name: 'Allow', effect: 'allow_once' }, { id: 'no', name: 'Reject', effect: 'reject_once' }], ...more,
});
const call = (id: string, more: Partial<Extract<ChatEntry, { kind: 'tool' }>> = {}): ChatEntry => ({ kind: 'tool', id, name: 'Run', input: {}, result: null, ...more });

describe('a question on its manager row', () => {
  it('shows the command, and takes a digit for a choice', () => {
    expect(questionLines(asked(), 'Remove the notes?')).toEqual(['rm notes.txt', '1. Allow', '2. Reject']);
    expect(digitAnswer(asked(), '2')).toEqual({ choice: 'no' });
    expect(digitAnswer(asked(), '3')).toBeNull();
    expect(digitAnswer(asked(), 'y')).toBeNull();
  });

  it('joins the lines of a command, so none is left out', () => {
    expect(questionLines(asked({ command: 'echo ok\n  rm -rf ~' }), '')[0]).toBe('echo ok ⏎ rm -rf ~');
  });

  it('says where the command runs', () => {
    expect(questionLines(asked({ folder: '/work/api' }), '')[0]).toBe('rm notes.txt (in /work/api)');
  });

  it('takes no digit for what the row does not show whole', () => {
    for (const question of [asked({ command: undefined }), asked({ description: 'It reaches ~/.ssh, which is closed.' }), asked({ folder: `/${'x'.repeat(200)}` }), asked({ command: 'x'.repeat(500) })]) {
      expect(takesDigit(question)).toBe(false);
      expect(digitAnswer(question, '1')).toBeNull();
      expect(questionLines(question, 'Title')).toEqual(['Title']);
    }
    expect(takesDigit({ kind: 'question', id: 'f', asks: 'form', title: 'Which?', form: {} })).toBe(false);
  });
});

describe('what a question is known by', () => {
  it('is its title, else its call\'s, a subagent\'s call among them', () => {
    const entries = [call('one'), call('agent', { steps: [call('two', { about: 'npm test' })] })];
    const about = (id?: string) => callAsked(asked({ toolCall: id }), entries);
    expect(questionTitle(asked(), about('two'))).toBe('Remove the notes?');
    expect(questionTitle(asked({ title: '' }), about('two'))).toBe('npm test');
    expect(questionTitle(asked({ title: '' }), about('one'))).toBe('May the agent use Run?');
    expect(questionTitle(asked({ title: '' }), about())).toBe('The agent asks for your permission');
    expect(about('missing')).toBeUndefined();
  });
});

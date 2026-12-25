import { describe, expect, it } from 'vitest';
import { FIRST_SWITCHES } from '../sandbox/sandbox-request';
import { answerAgain, answerFor, answerText, switchesFor } from './permission-level';
import type { Question } from './runner-protocol';

const PERMISSION: Question = {
  kind: 'question', id: 'q1', asks: 'permission', title: 'Remove notes.txt?', command: 'rm notes.txt',
  choices: [{ id: 'always', name: 'Always', effect: 'allow_always' }, { id: 'yes', name: 'Allow', effect: 'allow_once' }, { id: 'no', name: 'Refuse', effect: 'reject_once' }],
};
const FORM: Question = { kind: 'question', id: 'q2', asks: 'form', title: 'Which color?', form: {} };

describe('a permission level', () => {
  it('lets a call go ahead once, in the sandbox only', () => {
    expect(answerFor('go-ahead', true, PERMISSION)).toBe('yes');
    expect(answerFor('go-ahead', false, PERMISSION)).toBeNull();
    expect(answerFor('ask', true, PERMISSION)).toBeNull();
  });

  it('answers in read only too, where the sandbox refuses the write', () => {
    expect(answerFor('read-only', true, PERMISSION)).toBe('yes');
    expect(switchesFor('read-only', FIRST_SWITCHES)).toMatchObject({ pushing: false, sharedTemporaryFolder: false, docker: false, sandbox: true });
    expect(switchesFor('go-ahead', FIRST_SWITCHES)).toEqual(FIRST_SWITCHES);
  });

  it('leaves a form to the person, and a question with no yes for one call', () => {
    expect(answerFor('go-ahead', true, FORM)).toBeNull();
    expect(answerFor('go-ahead', true, { ...PERMISSION, choices: [PERMISSION.choices[0]] })).toBeNull();
  });
});

describe('an answer given while the agent was stopped', () => {
  const answered = { question: PERMISSION, answer: { choice: 'yes' } };

  it('answers the same question asked again, by what the choice does', () => {
    const again = { ...PERMISSION, id: 'q9', choices: [{ id: 'other-yes', name: 'Allow', effect: 'allow_once' }] };
    expect(answerAgain(answered, again)).toBe('other-yes');
  });

  it('answers no other question', () => {
    expect(answerAgain(answered, { ...PERMISSION, command: 'rm -r .' })).toBeNull();
    expect(answerAgain(answered, FORM)).toBeNull();
    const unnamed = { ...PERMISSION, title: '', command: undefined };
    expect(answerAgain({ question: unnamed, answer: { choice: 'yes' } }, unnamed)).toBeNull();
  });

  it('is told to the agent in words', () => {
    expect(answerText(answered)).toContain('Remove notes.txt?: rm notes.txt\nThe answer is: Allow');
    expect(answerText({ question: FORM, answer: { values: { color: 'red' } } })).toContain('{"color":"red"}');
    expect(answerText({ question: FORM, answer: { none: 'declined' } })).toContain('No answer');
  });
});

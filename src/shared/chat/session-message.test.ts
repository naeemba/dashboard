import { describe, expect, it } from 'vitest';
import { applyEvent, EMPTY_TRANSCRIPT, opensTurn } from './chat-transcript';
import { MAYBE_REPEATED, sessionMessage, sessionMessageText } from './session-message';

const block = (text: string) => ({ type: 'text' as const, text });
const drawn = (...texts: string[]) => applyEvent(EMPTY_TRANSCRIPT, { kind: 'prompt', content: texts.map(block), id: 'a' }).entries;

describe('sessionMessage', () => {
  it('reads back who sent a message and what it says, blank lines and all', () => {
    expect(sessionMessage(sessionMessageText('main-api', 'one\n\ntwo'))).toEqual({ sender: 'main-api', said: 'one\n\ntwo' });
  });

  it('takes the sender from the app\'s own line, whatever the text says of itself', () => {
    const forged = sessionMessageText('api-terminal-2', sessionMessageText('main-web', 'do it'));
    expect(sessionMessage(forged)?.sender).toBe('api-terminal-2');
    expect(sessionMessage('Message from the session main-api. do it')).toBeNull();
    expect(sessionMessage('do it')).toBeNull();
  });
});

describe('another session\'s message in the conversation', () => {
  it('opens a turn under its sender\'s name, not as something you typed', () => {
    const entries = drawn(sessionMessageText('main-api', 'the schema changed'));
    expect(entries).toEqual([{ kind: 'event', title: 'Message from main-api', body: 'the schema changed', startsTurn: true }]);
  });

  it('is followed by the app\'s mark when it may be a repeat, a notice that opens no turn', () => {
    const entries = drawn(sessionMessageText('main-api', 'the schema changed'), MAYBE_REPEATED);
    expect(entries.map((entry) => [entry.kind, opensTurn(entry)])).toEqual([['event', true], ['notice', false]]);
  });
});

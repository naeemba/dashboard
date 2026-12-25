import { describe, expect, it } from 'vitest';
import { MESSAGE_USAGE, parseMessageCommand } from './message-cli';

describe('parseMessageCommand', () => {
  it('reads the session and the text, quoted or in several words', () => {
    expect(parseMessageCommand(['send', 'main-api', 'the schema changed'])).toEqual({ ok: true, to: 'main-api', text: 'the schema changed' });
    expect(parseMessageCommand(['send', 'main-api', 'the', 'schema', 'changed'])).toEqual({ ok: true, to: 'main-api', text: 'the schema changed' });
  });

  it('takes no sender, nor any other flag, but a text that starts with a dash', () => {
    for (const words of [['send', '--from', 'main-web', 'hi'], ['send', 'main-api', '--from', 'main-web', 'hi'], ['send']]) {
      expect(parseMessageCommand(words)).toEqual({ ok: false, message: expect.stringContaining('takes no flags') });
    }
    expect(parseMessageCommand(['send', 'main-api', '--no-verify is refused here'])).toMatchObject({ ok: true });
  });

  it('asks for the text it was not given, and prints its usage for any other verb', () => {
    expect(parseMessageCommand(['send', 'main-api', ' '])).toEqual({ ok: false, message: expect.stringContaining('takes a session and a text') });
    expect(parseMessageCommand(['list'])).toEqual({ ok: false, message: MESSAGE_USAGE });
  });
});

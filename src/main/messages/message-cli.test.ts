import { describe, expect, it } from 'vitest';
import { messageUsage, parseMessageCommand } from './message-cli';

describe('parseMessageCommand', () => {
  it('reads the session and the text, quoted or in several words', () => {
    expect(parseMessageCommand(['main-api', 'the schema changed'])).toEqual({ ok: true, to: 'main-api', text: 'the schema changed' });
    expect(parseMessageCommand(['main-api', 'the', 'schema', 'changed'])).toEqual({ ok: true, to: 'main-api', text: 'the schema changed' });
  });

  it('takes no sender, nor any other flag, but a text that starts with a dash', () => {
    for (const words of [['--from', 'main-web', 'hi'], ['main-api', '--from', 'main-web', 'hi'], []]) {
      expect(parseMessageCommand(words)).toEqual({ ok: false, message: expect.stringContaining('takes no flags') });
    }
    expect(parseMessageCommand(['main-api', '--no-verify is refused here'])).toMatchObject({ ok: true });
  });

  it('asks for the text it was not given', () => {
    expect(parseMessageCommand(['main-api', ' '])).toEqual({ ok: false, message: expect.stringContaining('takes a session and a text') });
  });
});

describe('messageUsage', () => {
  it('starts with the command, as the help of every other noun does', () => {
    expect(messageUsage(4)).toMatch(/^dashboard message — /);
  });

  it('names the limit set, or says there is none', () => {
    expect(messageUsage(4)).toContain('At 4 messages between two sessions');
    expect(messageUsage(0)).toContain('the person set no limit');
    expect(messageUsage(0)).not.toContain('refused');
  });
});

import { describe, expect, it } from 'vitest';
import type { HookCallbackMatcher } from '@anthropic-ai/claude-agent-sdk';
import { callsOf } from '../testing/source-files';
import { reportSender, withReportsHeard } from './reports-heard';

const envelope = (name: string) => `<cross-session-message from="uds:/run/user/1000/cc-socks/2008077.sock" from-name="${name}" from-mode="prompting">\nPR #89 is ready for you to merge.\n</cross-session-message>`;

describe('reportSender', () => {
  // The kamandsystem retro: both reports came while main was mid-turn, folded into its turn.
  it('names the sender of a report folded into the turn under way', () => {
    expect(reportSender({ prompt: envelope('kamandsystem-terminal-2'), source: 'system' })).toBe('kamandsystem-terminal-2');
  });

  it('names the sender of a report that starts a turn of its own, or one with no source given', () => {
    expect(reportSender({ prompt: `Another Claude session sent a message:\n${envelope('api-terminal-3')}` })).toBe('api-terminal-3');
  });

  it('hears no prompt a person typed or the app sent, nor one only quoting an envelope', () => {
    expect(reportSender({ prompt: envelope('api-terminal-2'), source: 'user' })).toBeUndefined();
    expect(reportSender({ prompt: envelope('api-terminal-2'), source: 'sdk' })).toBeUndefined();
    expect(reportSender({ prompt: `Look at <b>this</b>: ${envelope('api-terminal-2')}`, source: 'system' })).toBeUndefined();
    expect(reportSender({ prompt: 'merge it', source: 'system' })).toBeUndefined();
    expect(reportSender(undefined)).toBeUndefined();
  });
});

describe('withReportsHeard', () => {
  const run = async (matchers: HookCallbackMatcher[] | undefined, input: unknown) => {
    for (const matcher of matchers ?? []) {
      for (const hook of matcher.hooks) await hook(input as never, undefined, { signal: new AbortController().signal });
    }
  };

  it('hears the report and keeps a worker screen\'s own hooks', async () => {
    const heard: string[] = [];
    const own: string[] = [];
    const ownHook: HookCallbackMatcher = { hooks: [async () => { own.push('prompt'); return {}; }] };
    const hooks = withReportsHeard({ UserPromptSubmit: [ownHook], Stop: [ownHook] }, (sender) => heard.push(sender));
    expect(hooks.Stop).toEqual([ownHook]);
    await run(hooks.UserPromptSubmit, { prompt: envelope('api-terminal-2'), source: 'system' });
    await run(hooks.UserPromptSubmit, { prompt: 'go on', source: 'sdk' });
    expect(heard).toEqual(['api-terminal-2']);
    expect(own).toEqual(['prompt', 'prompt']);
  });

  it('hears the report on main\'s session, which has no hooks of its own', async () => {
    const heard: string[] = [];
    await run(withReportsHeard(undefined, (sender) => heard.push(sender)).UserPromptSubmit, { prompt: envelope('api-terminal-2') });
    expect(heard).toEqual(['api-terminal-2']);
  });

  // The stream carries a report only when it starts a turn, so a door reading it there misses every
  // one main reads mid-turn. A report is heard through this hook, which chat-sessions.ts gives every
  // session, and nowhere else.
  it('is the only door a report is heard through', () => {
    expect(callsOf('withReportsHeard(')).toEqual({ 'src/main/chat/chat-sessions.ts': 1, 'src/main/chat/reports-heard.ts': 1 });
    expect(callsOf('host.heard(')).toEqual({ 'src/main/chat/chat-sessions.ts': 1 });
  });
});

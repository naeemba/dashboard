import { expect, it } from 'vitest';
import { channels } from '../app/channels';
import { registerChatSessions, type ChatHost } from './chat-sessions';

// An outdated window still has the Claude screen, whose Claude would work in the same folder with the person's
// full rights.
it('starts no Claude on a page whose main is an agent of the runner\'s', async () => {
  const started: string[] = [];
  const kept = { read: () => ({}), write: () => undefined };
  const host = {
    projectPath: () => '/work/api', isRunners: () => true, worker: () => undefined, kept: () => undefined,
    saved: { conversations: kept, contexts: kept }, remembered: () => undefined,
    scoped: () => { started.push('scoped'); return Promise.reject(new Error('started')); },
    hosted: () => { started.push('hosted'); return Promise.reject(new Error('started')); },
  } as unknown as ChatHost;
  const { actionPorts, units } = registerChatSessions(channels(), host);
  await expect(actionPorts.start(1)).rejects.toThrow('Another agent is this page\'s main');
  expect(await units()).toEqual([]);
  expect(started).toEqual([]);
});

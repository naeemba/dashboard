import { expect, it, vi } from 'vitest';
import { channels } from '../app/channels';
import { paneLeases } from '../command/pane-environment';
import { temporaryFolders } from '../command/pane-temporary';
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

// The screen host may still be running the session from before a restart, in the scope it started in then.
it('tells the pane the scope its screen\'s Claude runs in, as the screen host names it', async () => {
  // No login shell to ask for its PATH: a slow rc would time the test out.
  vi.stubEnv('SHELL', '');
  const told: string[][] = [];
  const kept = { read: () => ({}), write: () => undefined };
  const query = {
    initializationResult: () => Promise.resolve({}),
    [Symbol.asyncIterator]: () => ({ next: () => new Promise(() => undefined) }),
  };
  const host = {
    projectPath: () => '/work/api', isRunners: () => false, kept: () => undefined, send: () => undefined,
    worker: () => ({ id: '2:3', projectPath: '/work/api', session: 'a-session', resume: false, name: 'worker-3', hooks: {}, owner: 'main', carryOnIn: () => undefined, preferences: {} }),
    saved: { conversations: kept, contexts: kept }, remembered: () => undefined, workerOff: () => ({}),
    environment: { DASHBOARD_COMMAND: '/dashboard.js' }, userData: '/nonexistent', mail: { deliver: () => undefined, ended: () => undefined },
    leases: paneLeases({ take: () => null, release: () => undefined, releaseProject: () => undefined, prune: () => undefined }, temporaryFolders(null)),
    scoped: () => Promise.resolve({ file: 'scoped', args: [], unit: 'agent-asked-for.scope' }),
    hosted: () => Promise.resolve({ query, unit: 'agent-running-in.scope' }),
    screenScope: (paneId: string, unit: string) => { told.push([paneId, unit]); },
  } as unknown as ChatHost;
  await registerChatSessions(channels(), host).actionPorts.start(1);
  expect(told).toEqual([['2:3', 'agent-running-in.scope']]);
});

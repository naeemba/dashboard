import path from 'node:path';
import { expect, it } from 'vitest';
import type { WorktreeEntry } from '../../shared/app/bridge';
import { BOARD_REQUEST } from '../board/board-cli';
import { MESSAGE_REQUEST } from '../messages/message-cli';
import type { StoredSession } from '../runner/agent-store';
import { FIRST_SWITCHES } from '../sandbox/sandbox-request';
import { temporaryFolder } from '../testing/temporary-folder';
import { answered } from '../workers/session-cli';
import type { QueueEntry } from '../workers/pane-pool';
import { appAgentDoor } from './app-agent-door';

const API = '/work/api';
const PANES: Record<string, { session: string; place: number }> = { '0:1': { session: 'main', place: 1 }, '0:2': { session: 'worker', place: 2 }, '0:3': { session: 'other', place: 3 } };
const queued = (id: string, asker?: { session: string; place: number }) => ({
  entry: { id, dispatcherPath: API, work: { kind: 'run', asker } } as unknown as QueueEntry,
});

function door() {
  const worktreePath = temporaryFolder('api-fix-');
  const stored = (id: string) => ({ role: id === 'worker' ? 'worker' : 'main', folder: id === 'worker' ? worktreePath : API, level: 'ask', switches: FIRST_SWITCHES }) as StoredSession;
  return appAgentDoor({
    userData: path.join(worktreePath, 'userdata'),
    agents: {
      session: stored,
      panes: {
        paneOf: (session) => Object.keys(PANES).find((pane) => PANES[pane].session === session) ?? (session === 'closed' ? '9:1' : undefined),
        sessionIn: (pane) => PANES[pane]?.session,
        // The one in 0:2 was started by main, the one in 0:3 by nobody of the runner's.
        askerOf: (pane) => (pane === '0:2' ? PANES['0:1'] : undefined),
      },
    },
    mainsWorkers: new Map([['0:2', API], ['0:3', API]]),
    queued: () => [queued('q1', PANES['0:1']), queued('q2')],
    worktrees: () => [{ cardId: 'card-1', projectPath: API, worktreePath } as WorktreeEntry],
    mail: {
      paneNamed: (name) => ({ 'api-terminal-2': '0:2', 'main-api': '0:0' })[name],
      addressOfPane: (pane) => (pane.startsWith('0') ? { project: API, place: Number(pane.slice(2)) } : null),
    },
    browser: { tabOf: () => undefined },
    answer: async ({ args }) => answered(args.join(' ')),
  });
}
const ask = async (session: string, ...args: string[]) => {
  const { ok, output } = await door()(session, { directory: '/', args });
  return ok ? output : 'refused';
};

it('knows whose worker is in a pane, and whose start is in the queue', async () => {
  expect(await Promise.all([ask('main', 'finish', '0:2'), ask('main', 'finish', '0:3'), ask('main', 'finish', '0:4')])).toEqual(['finish 0:2', 'refused', 'refused']);
  expect(await Promise.all([ask('main', 'unqueue', 'q1'), ask('main', 'unqueue', 'q2'), ask('main', 'unqueue', 'q3')])).toEqual(['unqueue q1', 'refused', 'refused']);
});

it('answers nobody whose pane is gone, or whose project is closed', async () => {
  expect(await Promise.all([ask('gone', 'list'), ask('closed', 'list')])).toEqual(['refused', 'refused']);
});

it('knows the card of a worker by its worktree, and a receiver by its pane\'s name', async () => {
  expect(await ask('worker', BOARD_REQUEST, 'comment', '', 'card', 'Found it')).toBe(`${BOARD_REQUEST} comment ${API} card-1 Found it`);
  expect(await ask('worker', BOARD_REQUEST, 'comment', '', 'other', 'Found it')).toBe('refused');
  // A Claude screen, and nobody.
  expect(await Promise.all(['api-terminal-2', 'main-api', 'nobody'].map((name) => ask('main', MESSAGE_REQUEST, name, 'Hello')))).toEqual([`${MESSAGE_REQUEST} api-terminal-2 Hello`, 'refused', 'refused']);
});

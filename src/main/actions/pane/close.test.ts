import { describe, expect, it } from 'vitest';
import { bind } from '../action';
import type { LogDraft } from '../../../shared/app/log-entry';
import { callsOf } from '../../testing/source-files';
import { paneClose, type PaneClosePorts } from './close';

function closeWith(done: string[], ports: Partial<PaneClosePorts> = {}) {
  return bind(paneClose, {
    openPanes: () => [0, 2],
    project: () => ({ path: '/work/api' }),
    scopesOf: () => [],
    drop: (id) => { done.push(`drop ${id}`); },
    endClaim: (projectPath, index) => { done.push(`claim ${projectPath} ${index}`); },
    changed: () => { done.push('changed'); },
    stopScope: async (unit) => { done.push(`stop ${unit}`); },
    log: (draft) => { done.push(`${draft.level} ${draft.message}`); },
    ...ports,
  });
}

describe('pane.close', () => {
  it('drops an open worker, ends a card record\'s claim on it and redraws, and refuses one not open', async () => {
    const done: string[] = [];
    const close = closeWith(done);
    expect(await close.call({ id: '2:2' })).toEqual({ output: 'closed 2:2' });
    expect(done).toEqual(['drop 2:2', 'claim /work/api 2', 'changed']);
    done.length = 0;
    const scoped = closeWith(done, { scopesOf: () => ['pane-api-5-k4f2.scope'] });
    expect(await scoped.call({ id: '2:5' })).toEqual({ refused: '2:5 is not open' });
    expect(done).toEqual([]);
  });

  it('stops every scope the pane had, its shell\'s and its screens\', read before the drop forgets them', async () => {
    const done: string[] = [];
    const units = new Map([['2:2', ['pane-api-2-k4f2.scope', 'agent-api-worker-2-x9q0.scope']]]);
    const close = closeWith(done, {
      scopesOf: (id) => units.get(id) ?? [],
      drop: (id) => { units.delete(id); done.push(`drop ${id}`); },
    });
    expect(await close.call({ id: '2:2' })).toEqual({ output: 'closed 2:2' });
    expect(done).toEqual(['drop 2:2', 'claim /work/api 2', 'changed', 'stop pane-api-2-k4f2.scope', 'stop agent-api-worker-2-x9q0.scope']);
  });

  it('closes the pane anyway when its scopes will not stop, names each and warns in the log', async () => {
    const done: string[] = [];
    const logged: LogDraft[] = [];
    const close = closeWith(done, {
      scopesOf: () => ['pane-api-2-k4f2.scope', 'agent-api-worker-2-x9q0.scope'],
      stopScope: async () => { throw new Error('Access denied'); },
      log: (draft) => { logged.push(draft); },
    });
    expect(await close.call({ id: '2:2' })).toEqual({
      output: 'closed 2:2; pane-api-2-k4f2.scope was not stopped: Access denied; agent-api-worker-2-x9q0.scope was not stopped: Access denied',
    });
    expect(done).toEqual(['drop 2:2', 'claim /work/api 2', 'changed']);
    expect(logged).toMatchObject(['pane-api-2-k4f2.scope', 'agent-api-worker-2-x9q0.scope'].map((unit) => ({
      level: 'warn', action: 'pane.close', message: `${unit} was not stopped: Access denied`, context: { slot: 2, pane: 2 },
    })));
  });
});

describe('stopOrWarn', () => {
  // Every door that stops a pane's scope goes through stopOrWarn, so a change to how one that will not stop is
  // handled reaches them all: the stop is called in it and nowhere else, its definition and the ports
  // that declare it aside.
  it('is the one place a pane\'s scope is stopped', () => {
    expect(callsOf('stopScope(')).toEqual({
      'src/main/actions/pane/close.ts': 2,
      'src/main/actions/project/close.ts': 1,
      'src/main/processes/launch-scopes.ts': 1,
      // An agent's scope, no pane's, and in a process with no log.
      'src/main/runner/runner-server.ts': 2,
    });
  });
});

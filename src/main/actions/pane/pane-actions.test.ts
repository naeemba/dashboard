import { describe, expect, it, vi } from 'vitest';
import type { LogDraft } from '../../../shared/app/log-entry';
import { paneActions } from './pane-actions';
import type { PaneDispatchInput } from './dispatch';
import type { ScreenBack } from './restore';
import { NO_CHOICE } from '../../../shared/workers/worker-choice';
import { screenKey } from '../../../shared/workers/screen-key';
import type { ChatPreferences } from '../../../shared/app/bridge';

const RUN: PaneDispatchInput = {
  id: '2:3', projectPath: '/work/api', directory: '/work/api', prompt: 'research the cache',
  resume: null, cardId: null, dispatcherPath: '/work/desk', as: null, choice: NO_CHOICE,
};

// The pane's scope before the dispatch.
const replacing = () => new Map([['2:3', 'pane-api-3-old.scope']]);

// `units` is each pane's scope as main holds it; a spawn hands the pane the next one in `spawned`.
function wired({ startScreen = () => undefined, units = new Map<string, string>(), spawned = [], stopScope = async () => undefined, screensBack = [], screen = true }: {
  screensBack?: ScreenBack[]; screen?: boolean;
  startScreen?: () => void; units?: Map<string, string>; spawned?: string[]; stopScope?: (unit: string) => Promise<void>;
} = {}) {
  const mainsWorkers = new Map<string, string>();
  const stops = vi.fn(stopScope);
  const logged: LogDraft[] = [];
  const configured: [number, ChatPreferences][] = [];
  const { dispatch, send, model, modelOf, restore, forget } = paneActions({
    platform: 'linux', shellCommand: () => '/bin/zsh', userData: '/home/me/.config/Dashboard', workerOff: () => ({}), newSession: () => 'new-session', ranAs: () => undefined, startedWith: () => NO_CHOICE, defaults: () => ({ ...NO_CHOICE, everyModel: null }),
    forgetAnswers: () => undefined, mainsWorkers,
    commands: new Map([['2:3', { args: [], directory: '/work/api' }]]), setPaneCommand: () => undefined,
    shells: new Map([['2:3', { kill: () => undefined }]]), spawn: (id) => { const unit = spawned.shift(); if (unit === undefined) units.delete(id); else units.set(id, unit); }, agentStarted: () => undefined,
    startScreen, log: (draft) => logged.push(draft),
    project: () => undefined, openPanes: () => [], drop: () => undefined, scopeOf: (id) => units.get(id), stopScope: stops,
    endClaim: () => undefined, changed: () => undefined, agentIn: () => true, programRunsIn: () => false, screenIn: () => screen, prompt: () => null,
    kept: () => [], unclaimed: () => [], keep: () => undefined, inSession: () => false, killKept: () => undefined, pruneLeases: () => undefined, listenTo: () => undefined, takeResume: () => null, owedResumes: () => [], moveResume: () => undefined,
    screensBack: () => screensBack, worktrees: () => [], panesBeforeLaunch: new Map(), realPath: (folder) => folder,
    givePane: () => undefined,
    // A screen's models under its own key, a terminal worker's under its page's main's slot.
    modelsUnder(key) {
      if (key === screenKey('2:3')) return Promise.resolve([{ value: 'opus', displayName: 'Opus', description: '' }]);
      return key === 2 ? Promise.resolve([{ value: 'sonnet', displayName: 'Sonnet', description: '' }]) : undefined;
    },
    configure: async (key, change) => { configured.push([key, change]); },
  });
  return { dispatch, send, model, modelOf, restore, forget, mainsWorkers, stops, logged, configured };
}

describe('paneActions', () => {
  it('claims the pane for the main its worker reports to, and lets go of it for an agent of nobody\'s', async () => {
    const { dispatch, mainsWorkers } = wired();
    await dispatch.call(RUN);
    expect(mainsWorkers.get('2:3')).toBe('/work/desk');
    await dispatch.call({ ...RUN, dispatcherPath: null });
    expect(mainsWorkers.has('2:3')).toBe(false);
  });

  it('names the model a pane\'s worker started on, until another starts there on none, and a screen\'s after a restart', async () => {
    const { dispatch, modelOf } = wired();
    await dispatch.call({ ...RUN, choice: { model: 'opus', effort: null, mode: null } });
    expect(modelOf('2:3')).toBe('opus');
    await dispatch.call(RUN);
    expect(modelOf('2:3')).toBeNull();
    const back = wired({ screensBack: [{ index: 4, directory: '/work/api', session: 's', dispatcherPath: '/work/desk', choice: { model: 'sonnet', effort: null, mode: null } }] });
    await back.restore.call({ slot: 2, projectPath: '/work/api' });
    expect(back.modelOf('2:4')).toBe('sonnet');
  });

  it('moves a screen\'s session under its key onto the model pane.model names, and names it from then on', async () => {
    const { dispatch, model, modelOf, configured } = wired();
    await dispatch.call({ ...RUN, choice: { model: 'sonnet', effort: null, mode: null } });
    expect(await model.call({ id: '2:3', name: 'opus' })).toEqual({ output: '2:3 runs on opus now' });
    expect(configured).toEqual([[screenKey('2:3'), { model: 'opus' }]]);
    expect(modelOf('2:3')).toBe('opus');
  });

  it('reads a terminal worker\'s model against the models of the main on its page', async () => {
    const { model } = wired({ screen: false });
    expect(await model.call({ id: '2:3', name: 'opsu' })).toEqual({ refused: 'Claude has no model named opsu: sonnet' });
  });

  it('forgets a dropped pane\'s model, so a plain shell later opened at its id names none', async () => {
    const { dispatch, modelOf, forget } = wired();
    await dispatch.call({ ...RUN, choice: { model: 'opus', effort: null, mode: null } });
    forget('2:3');
    expect(modelOf('2:3')).toBeNull();
  });

  it('claims the pane for the main that sends its agent work', async () => {
    const { send, mainsWorkers } = wired();
    await send.call({ id: '2:3', text: 'fix it', dispatcherPath: '/work/desk' });
    expect(mainsWorkers.get('2:3')).toBe('/work/desk');
  });

  it('rejects to the caller when a start fails, so its own catch reports it', async () => {
    const { dispatch } = wired({ startScreen: () => { throw new Error('no screen'); } });
    await expect(dispatch.call(RUN)).rejects.toThrow('no screen');
  });

  it('stops the scope of the shell a terminal agent replaces, once the new one has its own', async () => {
    const { dispatch, stops } = wired({ units: replacing(), spawned: ['agent-api-3-new.scope'] });
    await dispatch.call({ ...RUN, as: 'terminal' });
    expect(stops.mock.calls).toEqual([['pane-api-3-old.scope']]);
  });

  it('stops the replaced scope when the new shell starts unscoped, and nothing when there was none', async () => {
    const replaced = wired({ units: replacing() });
    await replaced.dispatch.call({ ...RUN, as: 'terminal' });
    expect(replaced.stops).toHaveBeenCalledWith('pane-api-3-old.scope');
    const none = wired({ spawned: ['agent-api-3-new.scope'] });
    await none.dispatch.call({ ...RUN, as: 'terminal' });
    expect(none.stops).not.toHaveBeenCalled();
  });

  it('leaves a scope alone when the shell is not replaced, and logs a stop that fails', async () => {
    // A screen into a pane whose shell already stands in the folder keeps the shell and its scope.
    const kept = wired({ units: replacing() });
    await kept.dispatch.call({ ...RUN, as: 'screen' });
    expect(kept.stops).not.toHaveBeenCalled();
    const failing = wired({ units: replacing(), spawned: ['agent-api-3-new.scope'], stopScope: async () => { throw new Error('timed out'); } });
    await failing.dispatch.call({ ...RUN, as: 'terminal' });
    await vi.waitFor(() => expect(failing.logged.at(-1)?.message).toBe('pane-api-3-old.scope was not stopped: timed out'));
  });
});

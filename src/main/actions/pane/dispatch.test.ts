import { describe, expect, it } from 'vitest';
import { bind } from '../action';
import { NO_CHOICE, type WorkerChoice } from '../../../shared/workers/worker-choice';
import { paneDispatch, paneKind, screenNeedsShell, startChoice, type PaneDispatchInput, type PaneDispatchPorts, type PaneShell } from './dispatch';

const SHIP: PaneDispatchInput = {
  id: '2:3', projectPath: '/work/api', directory: '/work/api.worktrees/fix', prompt: '/start-task c1',
  resume: null, cardId: 'c1', dispatcherPath: null, as: null, choice: NO_CHOICE, name: null,
};
const RUN: PaneDispatchInput = { ...SHIP, directory: '/work/api', prompt: 'research the cache', cardId: null, dispatcherPath: '/work/desk' };

const DEFAULTS = { model: null, effort: null, everyModel: null };

function started(platform = 'linux', shell: PaneShell = { directory: '/work/api', running: true }, defaults: ReturnType<PaneDispatchPorts['defaults']> = DEFAULTS) {
  const seen: {
    claimed?: string | null; model?: string | null; recorded?: WorkerChoice; plainShell?: string;
    terminal?: { id: string; directory: string; words: string }; screen?: unknown[]; agent?: unknown[]; ranAs?: string; order: string[];
  } = { order: [] };
  const ports: PaneDispatchPorts = {
    platform,
    shellCommand: () => '/bin/zsh',
    userData: '/home/me/.config/Dashboard',
    workerOff: () => ({ enabledPlugins: { 'typescript-lsp@claude-plugins-official': false } }),
    newSession: (_projectPath, _directory, _cardId, kind, choice) => { seen.recorded = choice; return `new-${kind}-session`; },
    startedWith: (session) => (session === 'old' ? { model: 'opus', effort: 'max', mode: null } : NO_CHOICE),
    defaults: () => defaults,
    ranAs: (session, kind) => { seen.ranAs = `${session} ${kind}`; },
    starting: (_id, { dispatcherPath, model }) => { seen.claimed = dispatcherPath; seen.model = model; },
    shellOf: () => shell,
    terminal: (id, directory, agentArguments) => { seen.terminal = { id, directory, words: agentArguments.join(' ') }; },
    plainShell: (_id, directory) => { seen.plainShell = directory; seen.order.push('plainShell'); },
    screen: (...given) => { seen.screen = given; seen.order.push('screen'); },
    agent: (...given) => { seen.agent = given; },
  };
  return { seen, dispatch: bind(paneDispatch, ports) };
}

describe('paneKind', () => {
  // Each caller's case: pane run, a ship or a column's run, a resume after a restart, New Claude.
  it('picks a screen off Windows, a terminal on it, and whatever pane run asked for either way', () => {
    expect(paneKind(SHIP, 'linux')).toBe('screen');
    expect(paneKind(SHIP, 'darwin')).toBe('screen');
    expect(paneKind(SHIP, 'win32')).toBe('terminal');
    expect(paneKind({ ...RUN, as: 'terminal' }, 'linux')).toBe('terminal');
    expect(paneKind({ ...RUN, as: 'screen' }, 'win32')).toBe('screen');
  });

  it('resumes a conversation as what it last ran as, and one of unknown kind as pane run would', () => {
    const resume = { ...SHIP, prompt: null, resume: 'old' };
    expect(paneKind({ ...resume, as: 'terminal' }, 'linux')).toBe('terminal');
    expect(paneKind({ ...resume, as: 'screen' }, 'linux')).toBe('screen');
    expect(paneKind({ ...resume, as: 'screen' }, 'win32')).toBe('screen');
    expect(paneKind(resume, 'linux')).toBe('screen');
    expect(paneKind(resume, 'win32')).toBe('terminal');
  });

  it('opens New Claude as a screen everywhere', () => {
    expect(paneKind({ ...SHIP, prompt: null }, 'win32')).toBe('screen');
  });
});

describe('pane.dispatch', () => {
  it('starts a card\'s agent on a screen with its prompt as the first message, before the call settles', () => {
    const { seen, dispatch } = started();
    void dispatch.call({ ...SHIP, name: 'Fix login' });
    expect(seen.screen).toEqual(['2:3', '/work/api', '/work/api.worktrees/fix', { session: 'new-screen-session', resume: false, name: 'api-terminal-4', prompt: '/start-task c1', choice: NO_CHOICE, taskName: 'Fix login' }, 'c1', null]);
    expect(seen.terminal).toBeUndefined();
    expect(seen.claimed).toBeNull();
  });

  it('claims the pane for the main a worker reports to', async () => {
    const { seen, dispatch } = started();
    await dispatch.call(RUN);
    expect(seen.claimed).toBe('/work/desk');
    expect(seen.plainShell).toBeUndefined();
  });

  it('puts the hidden shell in the worktree before the screen, for a new pane or one standing in the project', async () => {
    const fresh = started('linux', { directory: undefined, running: false });
    await fresh.dispatch.call(SHIP);
    expect(fresh.seen.plainShell).toBe('/work/api.worktrees/fix');
    expect(fresh.seen.order).toEqual(['plainShell', 'screen']);
    const reused = started();
    await reused.dispatch.call(SHIP);
    expect(reused.seen.plainShell).toBe('/work/api.worktrees/fix');
  });

  it('opens New Claude as a screen of yours that waits for you to type', async () => {
    const { seen, dispatch } = started('win32');
    await dispatch.call({ ...RUN, prompt: null, dispatcherPath: null });
    expect(seen.screen).toEqual(['2:3', '/work/api', '/work/api', { session: 'new-screen-session', resume: false, name: 'api-terminal-4', prompt: null, choice: NO_CHOICE, taskName: null }, null, null]);
    expect(seen.claimed).toBeNull();
    expect(seen.plainShell).toBeUndefined();
  });

  it('gives main\'s worker its report-back prompt on a screen, and its hooks in a terminal', async () => {
    const screen = started();
    await screen.dispatch.call(RUN);
    expect((screen.seen.screen?.[3] as { prompt: string }).prompt).toMatch(/^research the cache\n\nWhen done, end your turn with your report to main-desk,/);
    const terminal = started('win32');
    expect(await terminal.dispatch.call(RUN)).toEqual({ output: 'started Claude Code in 2:3' });
    expect(terminal.seen.terminal?.words).toContain('--settings');
    expect(terminal.seen.terminal?.words).toContain('--session-id');
  });

  // The terminal's two worker starts each carry the plugins off; a screen's is chat-sessions.ts's,
  // through the same appSessionSettings.
  it('starts a terminal worker, new or resumed, with its language-server plugins off', async () => {
    const fresh = started('win32');
    await fresh.dispatch.call(RUN);
    expect(fresh.seen.terminal?.words).toContain('typescript-lsp@claude-plugins-official');
    const resumed = started();
    await resumed.dispatch.call({ ...RUN, prompt: null, resume: 'old', as: 'terminal' });
    expect(resumed.seen.terminal?.words).toContain('typescript-lsp@claude-plugins-official');
  });

  it('resumes a terminal\'s conversation in the terminal, as a worker or as a card\'s agent', async () => {
    const worker = started();
    await worker.dispatch.call({ ...RUN, prompt: null, resume: 'old', as: 'terminal' });
    expect(worker.seen.terminal?.words).toMatch(/--resume.*old.*--settings/);
    const agent = started();
    await agent.dispatch.call({ ...SHIP, prompt: null, resume: 'old', as: 'terminal' });
    expect(agent.seen.terminal?.words).toContain('claude --resume old');
    expect(agent.seen.screen).toBeUndefined();
    expect(agent.seen.ranAs).toBe('old terminal');
  });

  // 2026-11-09: a screen's conversation resumed from the drawer came back as Claude Code in a terminal.
  it('resumes a screen\'s conversation on a screen, on that conversation rather than a new one', async () => {
    const { seen, dispatch } = started();
    expect(await dispatch.call({ ...RUN, prompt: null, resume: 'old', dispatcherPath: null, as: 'screen' })).toEqual({ output: 'started a Claude screen in 2:3' });
    expect(seen.screen?.[3]).toEqual({ session: 'old', resume: true, name: 'api-terminal-4', prompt: null, choice: { model: 'opus', effort: 'max', mode: null }, taskName: null });
    expect(seen.terminal).toBeUndefined();
    expect(seen.ranAs).toBe('old screen');
  });

  it('records a new conversation as what it runs as', async () => {
    const terminal = started('win32');
    await terminal.dispatch.call(SHIP);
    expect(terminal.seen.terminal?.words).toContain('new-terminal-session');
    expect(terminal.seen.ranAs).toBeUndefined();
  });

  it('refuses what it cannot read', async () => {
    const { seen, dispatch } = started();
    expect(await dispatch.call({ ...SHIP, as: 'window' })).toEqual({ refused: 'a pane runs a screen or a terminal' });
    expect(await dispatch.call({ ...SHIP, id: '' })).toEqual({ refused: 'no pane was given' });
    // A name is null for none, never blank, and never left out: a door that forgets it is refused.
    const unread = { refused: 'the pane request was not one the app could read' };
    expect(await dispatch.call({ ...SHIP, name: '' })).toEqual(unread);
    expect(await dispatch.call({ ...SHIP, name: undefined })).toEqual(unread);
    expect(seen).toEqual({ order: [] });
  });
});

describe('the choice a worker starts on', () => {
  const CHOSEN: WorkerChoice = { model: 'sonnet', effort: null, mode: 'plan' };
  const ports = { startedWith: () => ({ model: 'opus', effort: 'max' as const, mode: null }), defaults: () => ({ model: 'haiku', effort: 'low' as const, everyModel: null }) };

  it('fills a main\'s worker\'s from the settings, leaves one of yours on Claude Code\'s own, and resumes what was started', () => {
    expect(startChoice({ ...RUN, choice: CHOSEN }, ports)).toEqual({ model: 'sonnet', effort: 'low', mode: 'plan' });
    expect(startChoice({ ...RUN, dispatcherPath: null, choice: CHOSEN }, ports)).toEqual(CHOSEN);
    expect(startChoice({ ...RUN, resume: 'old', choice: CHOSEN }, ports)).toEqual({ model: 'opus', effort: 'max', mode: null });
  });

  it('puts every start and resume of a main\'s on workers.everyModel, a typed --model too, and leaves yours alone', () => {
    const every = { ...ports, defaults: () => ({ model: 'haiku', effort: 'low' as const, everyModel: 'fable' }) };
    expect(startChoice({ ...RUN, choice: CHOSEN }, every)).toEqual({ model: 'fable', effort: 'low', mode: 'plan' });
    expect(startChoice({ ...RUN, choice: NO_CHOICE }, every)).toEqual({ model: 'fable', effort: 'low', mode: null });
    expect(startChoice({ ...RUN, resume: 'old', choice: CHOSEN }, every)).toEqual({ model: 'fable', effort: 'max', mode: null });
    expect(startChoice({ ...RUN, dispatcherPath: null, choice: CHOSEN }, every)).toEqual(CHOSEN);
    expect(startChoice({ ...RUN, dispatcherPath: null, resume: 'old', choice: CHOSEN }, every)).toEqual({ model: 'opus', effort: 'max', mode: null });
  });

  it('starts a terminal worker with its flags, records them for a resume and names the model for pane list', async () => {
    const { seen, dispatch } = started('win32', undefined, { model: null, effort: 'high', everyModel: null });
    await dispatch.call({ ...RUN, choice: { model: 'opus', effort: null, mode: 'acceptEdits' } });
    expect(seen.terminal?.words).toMatch(/--permission-mode acceptEdits --model opus --effort high --settings/);
    expect(seen.recorded).toEqual({ model: 'opus', effort: 'high', mode: 'acceptEdits' });
    expect(seen.model).toBe('opus');
  });

  it('resumes a terminal worker on what it was started on', async () => {
    const { seen, dispatch } = started();
    await dispatch.call({ ...RUN, prompt: null, resume: 'old', as: 'terminal' });
    expect(seen.terminal?.words).toMatch(/--resume old --permission-mode auto --model opus --effort max/);
  });

  // A drawer resume as a terminal came back on Claude Code's default model while pane list named the chosen one.
  it('resumes a Claude of yours in the terminal on the model and effort it started on, in its own mode', async () => {
    const { seen, dispatch } = started();
    await dispatch.call({ ...RUN, prompt: null, resume: 'old', dispatcherPath: null, as: 'terminal' });
    expect(seen.terminal?.words).toContain('claude --resume old --model opus --effort max');
    expect(seen.terminal?.words).not.toContain('--permission-mode');
    expect(seen.model).toBe('opus');
  });

  it('starts a screen on them, which its foot shows', async () => {
    const { seen, dispatch } = started();
    await dispatch.call({ ...RUN, choice: { model: 'opus', effort: 'low', mode: null } });
    expect((seen.screen?.[3] as { choice: unknown }).choice).toEqual({ model: 'opus', effort: 'low', mode: null });
  });

  it('refuses a choice it cannot read', async () => {
    const { dispatch } = started();
    expect(await dispatch.call({ ...RUN, choice: { effort: 'huge' } })).toEqual({ refused: 'the worker\'s model, effort or mode was not one the app could read' });
  });
});

describe('screenNeedsShell', () => {
  it('starts the hidden shell over wherever it is not running in the screen\'s folder', () => {
    expect(screenNeedsShell({ directory: '/work/api.worktrees/fix', running: false }, '/work/api.worktrees/fix')).toBe(true);
    expect(screenNeedsShell({ directory: '/work/api', running: true }, '/work/api.worktrees/fix')).toBe(true);
    expect(screenNeedsShell({ directory: '/work/api.worktrees/old', running: true }, '/work/api.worktrees/fix')).toBe(true);
    expect(screenNeedsShell({ directory: undefined, running: true }, '/work/api')).toBe(true);
  });

  it('leaves one already running in the screen\'s folder', () => {
    expect(screenNeedsShell({ directory: '/work/api', running: true }, '/work/api')).toBe(false);
    expect(screenNeedsShell({ directory: '/work/api.worktrees/fix', running: true }, '/work/api.worktrees/fix')).toBe(false);
  });

  it('starts an agent of the runner\'s on a main\'s task, with the agent that asked for it', async () => {
    const { seen, dispatch } = started('linux', { directory: '/work/other', running: true });
    const asker = { session: 's1', place: 3 };
    expect(await dispatch.call({ ...RUN, as: 'agent', name: 'Cache study', asker })).toEqual({ output: 'started an agent in 2:3' });
    expect(seen.agent).toEqual(['2:3', '/work/api', '/work/api', { prompt: 'research the cache', dispatcherPath: '/work/desk', taskName: 'Cache study', asker }]);
    expect([seen.screen, seen.terminal, seen.model]).toEqual([undefined, undefined, null]);
    expect(seen.plainShell).toBe('/work/api');
  });

  it('starts the agent that was picked for the work', async () => {
    const { seen, dispatch } = started();
    const pick = { agent: 'opencode', model: 'big/one' };
    await dispatch.call({ ...RUN, as: 'agent', pick });
    expect(seen.agent?.[3]).toMatchObject({ pick });
    expect(await dispatch.call({ ...RUN, as: 'agent', pick: 'opencode' })).toEqual({ refused: 'the agent that was picked was not one the app could read' });
    expect(await dispatch.call({ ...RUN, as: 'screen', pick })).toEqual({ refused: 'only an agent the app runs itself is picked for a pane' });
  });

  it('starts nothing but an agent of the runner\'s for an agent in the sandbox', async () => {
    const { seen, dispatch } = started();
    for (const as of [null, 'screen', 'terminal']) {
      expect(await dispatch.call({ ...RUN, as, asker: { session: 's1', place: 3 } })).toEqual({ refused: 'an agent in the sandbox starts only agents in the sandbox' });
    }
    expect(await dispatch.call({ ...RUN, as: 'agent', asker: 's1' })).toEqual({ refused: expect.any(String) });
    expect(await dispatch.call({ ...RUN, as: 'agent', prompt: null })).toEqual({ refused: expect.any(String) });
    expect([seen.screen, seen.terminal, seen.agent]).toEqual([undefined, undefined, undefined]);
  });
});

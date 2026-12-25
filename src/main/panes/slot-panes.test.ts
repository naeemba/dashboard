import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Project } from '../../shared/app/bridge';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import type { PaneCommand } from '../../shared/panes/pane-reading';
import { EDITOR_INDEX, PANEL_INDEX, terminalId } from '../../shared/panes/terminals';
import { temporaryFolder } from '../testing/temporary-folder';
import { slotPanes, type SlotPaneSources } from './slot-panes';

const project = (projectPath: string): Project => ({ path: projectPath, name: path.basename(projectPath), missing: false });

// One project on slot 0 at /work/crm: its editor, an idle worker 1, worker 2 in a worktree running an
// agent, and worker 3 running a program in its shell.
function sources(overrides: Partial<SlotPaneSources> = {}): SlotPaneSources {
  const commands = new Map<string, PaneCommand>([
    [terminalId(0, EDITOR_INDEX), { args: 'editor', directory: '/work/crm' }],
    [terminalId(0, 1), { args: [], directory: '/work/crm' }],
    [terminalId(0, 2), { args: ['claude'], directory: '/work/crm.worktrees/fix-login' }],
    [terminalId(0, 3), { args: [], directory: '/work/crm' }],
  ]);
  return {
    projects: [project('/work/crm')],
    commands,
    shells: new Map([[terminalId(0, 1), {}], [terminalId(0, 2), {}], [terminalId(0, EDITOR_INDEX), {}]]),
    foregroundOf: (id) => (id === terminalId(0, 3) ? 'npm' : 'zsh'),
    startedWith: new Map([[terminalId(0, 1), 'zsh'], [terminalId(0, 2), 'zsh'], [terminalId(0, 3), 'zsh']]),
    workerScreens: () => ({ has: () => false, working: () => undefined, ids: () => [], folder: () => undefined }),
    agentPanes: () => ({ has: () => false, working: () => undefined, ids: () => [] }),
    agentsAtWork: { works: () => false }, now: Date.now,
    pausedOn: () => null,
    names: () => ({}),
    ...overrides,
  };
}

describe('slotPanes', () => {
  it('reads each open worker, less the editor, with whether it sits in a worktree and has exited', () => {
    const panes = slotPanes(sources());
    expect(panes.openPanes(0)).toEqual([1, 2, 3]);
    expect(panes.paneUsesIn(0).map(({ index, inWorktree, exited }) => ({ index, inWorktree, exited }))).toEqual([
      { index: 1, inWorktree: false, exited: false },
      { index: 2, inWorktree: true, exited: false },
      { index: 3, inWorktree: false, exited: true },
    ]);
  });

  it('counts the terminal panel for a close only while its shell runs, and never as a worker', () => {
    const base = sources();
    const panel = terminalId(0, PANEL_INDEX);
    const commands = new Map<string, PaneCommand>([...base.commands, [panel, { args: [], directory: '/work/crm' }]]);
    expect(slotPanes({ ...base, commands }).paneUsesIn(0).map(({ index }) => index)).toEqual([1, 2, 3]);
    const panes = slotPanes({ ...base, commands, shells: new Map([...base.shells, [panel, {}]]) });
    expect(panes.paneUsesIn(0).at(-1)).toMatchObject({ index: PANEL_INDEX, exited: false });
    expect(panes.openPanes(0)).toEqual([1, 2, 3]);
    expect(panes.freePaneIn(0)).toBe(1);
  });

  it('reads the manager slot against its own folder', () => {
    const panes = slotPanes(sources({ commands: new Map([[terminalId(MANAGER_SLOT, 1), { args: [], directory: '/elsewhere' }]]) }));
    expect(panes.paneReadingsIn(MANAGER_SLOT)).toMatchObject([{ index: 1, inWorktree: true }]);
  });

  it('picks the idle worker outside a worktree, and the next number once every worker is busy', () => {
    expect(slotPanes(sources()).freePaneIn(0)).toBe(1);
    const busy = sources();
    const commands = new Map(busy.commands);
    commands.set(terminalId(0, 1), { args: ['claude'], directory: '/work/crm' });
    expect(slotPanes({ ...busy, commands }).freePaneIn(0)).toBe(4);
  });

  it('counts an agent from its command or its Claude screen, and has it working by the screen before the report', () => {
    const screen: { working: boolean | undefined } = { working: undefined };
    const panes = slotPanes(sources({
      workerScreens: () => ({ has: (id) => id === terminalId(0, 1), working: () => screen.working, ids: () => [terminalId(0, 1)], folder: () => undefined }),
      agentsAtWork: { works: () => true },
    }));
    expect([panes.agentIn(terminalId(0, 1)), panes.agentIn(terminalId(0, 2)), panes.agentIn(terminalId(0, 3))]).toEqual([true, true, false]);
    expect(panes.agentRunsIn(0, null)).toBe(false);
    expect(panes.agentWorksIn(0, 3)).toBe(false);
    expect(panes.agentWorksIn(0, 1)).toBe(true);
    screen.working = false;
    expect(panes.agentWorksIn(0, 1)).toBe(false);
    expect(panes.agentWorksIn(0, null)).toBe(false);
  });

  it('has an agent paused on its own background work still working, and no pane without an agent', () => {
    const panes = slotPanes(sources({
      workerScreens: () => ({ has: (id) => id === terminalId(0, 1), working: () => false, ids: () => [terminalId(0, 1)], folder: () => undefined }),
      pausedOn: (id) => (id === terminalId(0, 1) ? 'waiting on 1 background task (pnpm dev)' : null),
    }));
    expect(panes.agentWorksIn(0, 1)).toBe(true);
    expect(panes.agentWorksIn(0, 3)).toBe(false);
    // What the pause waits on is named, and nothing for an agent in a turn or no agent at all.
    expect(panes.pausedOn(0, 1)).toBe('waiting on 1 background task (pnpm dev)');
    expect(panes.pausedOn(0, 3)).toBeNull();
    expect(panes.pausedOn(0, null)).toBeNull();
    const inTurn = slotPanes(sources({
      workerScreens: () => ({ has: () => true, working: () => true, ids: () => [terminalId(0, 1)], folder: () => undefined }),
      pausedOn: () => 'waiting on 1 background task',
    }));
    expect(inTurn.pausedOn(0, 1)).toBeNull();
  });

  it('lists every page with its workers, the screens, which pages have their editor running and the panes\' names', () => {
    const projects = [project('/work/crm'), undefined];
    const names = { [terminalId(0, 1)]: 'Fix the login' };
    expect(slotPanes(sources({ projects, names: () => names })).openProjects()).toEqual({
      projects: [project('/work/crm'), null], panes: [[1, 2, 3], []], manager: [], screens: [], agents: [], editors: [0], names,
    });
  });

  it('finds a project opened through a symlink by its real path, and -1 for one not open', () => {
    const folder = temporaryFolder('dashboard-slot-panes-');
    const real = path.join(folder, 'crm');
    mkdirSync(real);
    symlinkSync(real, path.join(folder, 'link'));
    const panes = slotPanes(sources({ projects: [undefined, project(path.join(folder, 'link'))] }));
    expect(panes.slotOfProject(real)).toBe(1);
    expect(panes.slotOfProject(path.join(folder, 'other'))).toBe(-1);
  });

  it("reads a pane's folder off its Claude screen before its command", () => {
    const panes = slotPanes(sources({
      workerScreens: () => ({ has: () => false, working: () => undefined, ids: () => [], folder: (id) => (id === terminalId(0, 1) ? '/work/crm.worktrees/x' : undefined) }),
    }));
    expect([panes.directoryOf(terminalId(0, 1)), panes.directoryOf(terminalId(0, 3)), panes.directoryOf('0:9')])
      .toEqual(['/work/crm.worktrees/x', '/work/crm', undefined]);
  });
});

// The one answer a ship, a review's start, `pane run --card` and `pane run --in` refuse on: real folders, so the symlink and
// the nested worktree's `.git` file are the disk's.
describe('slotPanes agentAtWorkIn', () => {
  function disk() {
    const folder = temporaryFolder('dashboard-agent-in-worktree-');
    const worktree = path.join(folder, 'code', 'api.worktrees', 'fix-login');
    const nested = path.join(worktree, '.claude', 'worktrees', 'y');
    mkdirSync(nested, { recursive: true });
    writeFileSync(path.join(nested, '.git'), `gitdir: ${path.join(worktree, '.git', 'worktrees', 'y')}\n`);
    symlinkSync(path.join(folder, 'code'), path.join(folder, 'link'));
    return { worktree, nested, linked: path.join(folder, 'link', 'api.worktrees', 'fix-login') };
  }
  const panesWith = (rows: [string, string[], string][]) => slotPanes(sources({
    commands: new Map(rows.map(([id, args, directory]) => [id, { args, directory }])),
  }));

  // The card's recorded pane 3 has exited to its shell; the agent `pane run 0:1 --in` started is on no
  // record, and was opened through the symlink.
  it('finds an agent started by --in through a symlinked spelling, past an exited recorded pane', () => {
    const { worktree, linked } = disk();
    const panes = panesWith([['0:1', ['claude'], linked], ['0:3', [], worktree]]);
    expect(panes.agentAtWorkIn(worktree)).toBe('0:1');
    expect(panes.agentAtWorkIn(linked)).toBe('0:1');
  });

  it('finds the recorded pane\'s own agent by the folder it was started in, below the top too', () => {
    const { worktree } = disk();
    expect(panesWith([['0:2', ['claude'], path.join(worktree, 'src')]]).agentAtWorkIn(worktree)).toBe('0:2');
  });

  it('passes over an agent in a worktree nested below, main and a pane with no agent', () => {
    const { worktree, nested } = disk();
    const panes = panesWith([['0:0', ['claude'], worktree], ['0:1', ['claude'], nested], ['0:3', [], worktree]]);
    expect(panes.agentAtWorkIn(worktree)).toBeUndefined();
    expect(panes.agentAtWorkIn(nested)).toBe('0:1');
  });

  it('passes over the pane its caller excepts, and still finds another', () => {
    const { worktree } = disk();
    const panes = panesWith([['0:2', ['claude'], worktree], ['0:3', ['claude'], worktree]]);
    expect(panes.agentAtWorkIn(worktree, '0:2')).toBe('0:3');
    expect(panesWith([['0:2', ['claude'], worktree]]).agentAtWorkIn(worktree, '0:2')).toBeUndefined();
  });
});

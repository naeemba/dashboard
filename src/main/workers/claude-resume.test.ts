import { describe, expect, it } from 'vitest';
import {
  agentToResume, isPaneConversation, mainResume, resumable, sessionToWrite, withClaude, workerDispatcher,
  type PaneConversation,
} from './claude-resume';
import type { WorktreeEntry } from '../../shared/app/bridge';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { evenLayout } from '../../shared/panes/pane-arrangement';

const ID = 'ccaaf965-c864-48db-8044-30bf27d93087';
const OTHER = '4a8480d2-4e1d-4dca-8cac-f7a8e29548a3';
const conversation = (session: string, directory = '/work/api'): PaneConversation => ({ session, directory });
const none = (): undefined => undefined;

describe('isPaneConversation', () => {
  it('keeps a session id and the folder it ran in', () => {
    expect(isPaneConversation(conversation(ID))).toBe(true);
  });

  // The id is typed into a shell, so anything but a UUID is a command waiting to run.
  it('refuses an id that is not a UUID', () => {
    expect(isPaneConversation(conversation(`${ID}; rm -rf ~`))).toBe(false);
    expect(isPaneConversation(conversation('a'))).toBe(false);
  });

  it('refuses a conversation with no folder, or nothing at all', () => {
    expect(isPaneConversation(conversation(ID, ''))).toBe(false);
    expect(isPaneConversation({ session: ID })).toBe(false);
    expect(isPaneConversation(null)).toBe(false);
    expect(isPaneConversation(7)).toBe(false);
  });
});

describe('withClaude', () => {
  const layout = {
    activeIndex: 1,
    pages: [
      { path: '/work/api', mode: 'terminals' as const, focused: 0, names: [], layout: evenLayout() },
      { path: '/work/web', mode: 'board' as const, focused: 2, names: ['dev'], layout: evenLayout() },
    ],
  };
  const slots: Record<string, number> = { '/work/api': 0, '/work/web': 2 };
  const slotOf = (projectPath: string): number => slots[projectPath] ?? -1;

  // As far as the highest pane holding one, since workers have no fixed count.
  it('puts each pane\'s session on its page by slot, one entry per pane number', () => {
    const held = new Map([['0:1', conversation(ID)], ['2:4', conversation(OTHER, '/work/web')]]);
    expect(withClaude(layout, slotOf, held, none, none)).toEqual({
      activeIndex: 1,
      pages: [
        { ...layout.pages[0], claude: [null, conversation(ID)] },
        { ...layout.pages[1], claude: [null, null, null, null, conversation(OTHER, '/work/web')] },
      ],
      manager: [],
    });
  });

  // The layout has no page for the manager, so its workers go beside the pages.
  it('puts the manager\'s workers beside the pages, with whose main dispatched them', () => {
    const held = new Map([[`${MANAGER_SLOT}:2`, conversation(ID, '/home/.dashboard/board')]]);
    expect(withClaude(layout, slotOf, held, () => '/home/.dashboard/board', none).manager)
      .toEqual([null, null, { ...conversation(ID, '/home/.dashboard/board'), dispatched: true, dispatcher: '/home/.dashboard/board' }]);
  });

  // The live reading carries the pid; only the two fields a resume needs are written.
  it('writes only the session and the folder', () => {
    const held = new Map([['0:1', { pid: 900, ...conversation(ID) }]]);
    expect(withClaude(layout, slotOf, held, none, none).pages[0].claude[1]).toEqual(conversation(ID));
  });

  // The editor runs nvim, never a conversation to resume, and its number is below the terminals'.
  it('leaves out a reading that is not a terminal', () => {
    const held = new Map([['0:-1', conversation(ID)]]);
    expect(withClaude(layout, slotOf, held, none, none).pages[0].claude).toEqual([]);
  });

  // Main is the Claude screen. Pane 0's conversation, taken on the launch that handed it over, would
  // otherwise be written back and handed over again, over the one main has moved on to.
  it('leaves out main', () => {
    const held = new Map([['0:0', conversation(ID)]]);
    expect(withClaude(layout, slotOf, held, none, none).pages[0].claude).toEqual([]);
  });

  // Only main knows which panes hold its workers, and only those come back as its workers.
  it('marks the panes holding main\'s workers with whose main dispatched them, and no others', () => {
    const held = new Map([['0:1', conversation(ID)], ['0:2', conversation(OTHER)]]);
    expect(withClaude(layout, slotOf, held, (id) => (id === '0:1' ? '/work/web' : undefined), none).pages[0].claude)
      .toEqual([null, { ...conversation(ID), dispatched: true, dispatcher: '/work/web' }, conversation(OTHER)]);
  });

  it('saves the name main gave its worker\'s pane, and no name for a pane that is not its worker', () => {
    const held = new Map([['0:1', conversation(ID)], ['0:2', conversation(OTHER)]]);
    const claude = withClaude(layout, slotOf, held, (id) => (id === '0:1' ? '/work/api' : undefined), () => 'fix the timeout').pages[0].claude;
    expect(claude[1]).toMatchObject({ dispatched: true, name: 'fix the timeout' });
    expect(claude[2]).toEqual(conversation(OTHER));
  });

  it('gives a page whose project has no slot no sessions rather than throwing', () => {
    expect(withClaude(layout, () => -1, new Map(), none, none).pages[0].claude).toEqual([]);
  });
});

describe('sessionToWrite', () => {
  const layout = { activeIndex: 0, pages: [{ path: '/work/api', mode: 'terminals' as const, focused: 0, names: [], layout: evenLayout() }] };
  const slotOf = (): number => 0;
  const held = new Map([['0:1', conversation(ID)]]);

  // The first sweep can run before the renderer has sent anything: writing then would save no pages,
  // and a crash during startup would come back to an empty window.
  it('writes nothing before the renderer has sent a layout', () => {
    expect(sessionToWrite(null, slotOf, held, none, '', none)).toBeNull();
  });

  it('writes nothing when the file would say what the last write said', () => {
    const first = sessionToWrite(layout, slotOf, held, none, '', none);
    expect(first?.session).toEqual(withClaude(layout, slotOf, held, none, none));
    expect(sessionToWrite(layout, slotOf, held, none, first?.encoded ?? '', none)).toBeNull();
  });
});

describe('agentToResume', () => {
  const card: WorktreeEntry = {
    cardId: 'c1', title: 'Fix login', projectPath: '/work/api', branch: 'fix-login',
    worktreePath: '/work/api.worktrees/fix-login', pane: null, startedAt: '2026-10-22', reviewing: false,
  };
  const asGiven = (path: string): string => path;
  const inWorktree = conversation(ID, '/work/api.worktrees/fix-login');

  const inPane2 = new Map([['c1', 2]]);

  it('names the card whose worktree the conversation ran in, in the pane its record named', () => {
    expect(agentToResume([card], inPane2, inWorktree, '/work/api', 2, asGiven)).toBe(card);
  });

  it('types any other conversation into a shell', () => {
    expect(agentToResume([card], inPane2, conversation(ID), '/work/api', 2, asGiven)).toBeUndefined();
  });

  // A Claude started by hand in another project's pane, after a `cd` into the worktree: the record's
  // pane counts in the card's own project, so naming it there would point at a plain shell.
  it('leaves a conversation in another project\'s pane a shell', () => {
    expect(agentToResume([card], inPane2, inWorktree, '/work/web', 2, asGiven)).toBeUndefined();
  });

  // The agent is in pane 4 and a second Claude was opened by hand in the worktree in pane 2. Pane 2
  // spawns first and must not come back as the agent, or the real one is typed into a shell.
  it('leaves a second pane in the worktree a shell, whichever spawns first', () => {
    const inPane4 = new Map([['c1', 4]]);
    expect(agentToResume([card], inPane4, inWorktree, '/work/api', 2, asGiven)).toBeUndefined();
    expect(agentToResume([card], inPane4, inWorktree, '/work/api', 4, asGiven)).toBe(card);
  });

  it('leaves a card with no pane before the launch a shell', () => {
    expect(agentToResume([card], new Map(), inWorktree, '/work/api', 2, asGiven)).toBeUndefined();
  });

  // The project was opened through a symlink, and Claude Code recorded the folder it really is.
  it('matches the worktree through its real path', () => {
    const real = (path: string): string => path.replace('/work/', '/mnt/data/');
    const recorded = conversation(ID, '/mnt/data/api.worktrees/fix-login');
    expect(agentToResume([card], inPane2, recorded, '/work/api', 2, real)).toBe(card);
  });
});

describe('mainResume', () => {
  const asGiven = (path: string): string => path;

  it('resumes main from a conversation in the project\'s checkout', () => {
    expect(mainResume(conversation(ID), '/work/api', asGiven)).toEqual({ session: ID });
  });

  // Opened through a symlink: Claude Code recorded the folder it really is.
  it('matches the checkout through its real path', () => {
    const real = (path: string): string => path.replace('/work/', '/mnt/data/');
    expect(mainResume(conversation(ID, '/mnt/data/api'), '/work/api', real)).toEqual({ session: ID });
  });

  // A session.json from before main held a card's agent in the first pane.
  it('hands a conversation from anywhere else to a worker rather than to main', () => {
    const inWorktree = conversation(ID, '/work/api.worktrees/fix-login');
    expect(mainResume(inWorktree, '/work/api', asGiven)).toEqual({ worker: inWorktree });
  });

  it('starts main fresh when nothing was saved', () => {
    expect(mainResume(null, '/work/api', asGiven)).toEqual({});
  });
});

describe('resumable', () => {
  it('resumes only a conversation whose folder is still there', () => {
    expect(resumable(conversation(ID), () => true)).toBe(true);
    expect(resumable(conversation(ID), () => false)).toBe(false);
    expect(resumable(null, () => true)).toBe(false);
    expect(resumable(undefined, () => true)).toBe(false);
  });
});

describe('workerDispatcher', () => {
  // A worker claimed with --project reports to the page that dispatched it, not the one it runs on.
  it('names the page whose main dispatched the worker', () => {
    expect(workerDispatcher({ ...conversation(ID), dispatched: true, dispatcher: '/work/web' }, '/work/api')).toBe('/work/web');
  });

  it('falls back to the pane\'s own page for a file written before the field', () => {
    expect(workerDispatcher({ ...conversation(ID), dispatched: true }, '/work/api')).toBe('/work/api');
  });
});

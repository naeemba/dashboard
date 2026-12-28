import { describe, expect, it } from 'vitest';
import { managerLabel, modeLabel, terminalStatus, type StatusPage } from './status';

function page(overrides: Partial<StatusPage>): StatusPage {
  return {
    mode: 'terminals',
    mainFocused: false,
    focused: 0,
    paneCount: 5,
    boardLabel: '',
    browserLabel: '',
    filesLabel: '',
    hasProjects: true,
    managerStatusLabel: '',
    pickerBinding: '',
    pickerDescription: '',
    worktrees: [],
    focusedDirectory: '',
    focusedTokens: 0,
    focusedMemory: undefined,
    ...overrides,
  };
}

describe('managerLabel', () => {
  it('names the selection once a project is open', () => {
    expect(managerLabel(true, 'terminal 3 waiting', 'ctrl+o', 'open project')).toBe('terminal 3 waiting');
  });

  it('names the picker key when nothing is open', () => {
    expect(managerLabel(false, 'terminal 3 waiting', 'ctrl+o', 'open project')).toBe('ctrl+o · open project');
  });
});

describe('modeLabel', () => {
  it('names the log and the queues and nothing more, as neither shows a pane', () => {
    expect(modeLabel(page({ mode: 'log' }))).toBe('log');
    expect(modeLabel(page({ mode: 'queues' }))).toBe('queues');
    expect(modeLabel(page({ mode: 'feedback' }))).toBe('feedback');
    expect(modeLabel(page({ mode: 'more' }))).toBe('more');
  });

  it('reads the manager label on manager mode', () => {
    expect(modeLabel(page({ mode: 'manager', hasProjects: true, managerStatusLabel: 'row 1' }))).toBe('row 1');
    expect(modeLabel(page({
      mode: 'manager', hasProjects: false, pickerBinding: 'ctrl+o', pickerDescription: 'open project',
    }))).toBe('ctrl+o · open project');
  });

  it('names nvim on nvim mode', () => {
    expect(modeLabel(page({ mode: 'nvim' }))).toBe('nvim');
  });

  // nvim sets the terminal title to the file it has open, the same way a shell does, and the manager's
  // row for that pane says so. Answer a bare 'nvim' here and one pane has two names.
  it('adds the file nvim has open, when nvim has said what it is', () => {
    expect(modeLabel(page({ mode: 'nvim', editorName: 'board.json' }))).toBe('board.json · nvim');
  });

  it('names the board and its label on board mode', () => {
    expect(modeLabel(page({ mode: 'board', boardLabel: 'Doing · high' }))).toBe('board · Doing · high');
  });

  it('names the browser and its tab on screen on browser mode', () => {
    expect(modeLabel(page({ mode: 'browser', browserLabel: 'Pull request #3' }))).toBe('browser · Pull request #3');
  });

  it('names the file tab in front on files mode', () => {
    expect(modeLabel(page({ mode: 'files', filesLabel: 'docs/README.md' }))).toBe('files · docs/README.md');
  });

  // One box, no selection in it and no key of its own. Without the branch this falls through to the
  // pane label and names a terminal you are not looking at.
  it('names notes on the notes screen, rather than a pane behind it', () => {
    expect(modeLabel(page({ mode: 'notes' }))).toBe('notes');
  });

  it('names main, with its tokens, while main has the keyboard beside another view', () => {
    expect(modeLabel(page({ mode: 'board', boardLabel: 'Todo', mainFocused: true, focusedTokens: 9_200_000 }))).toBe('main · 9.2M');
  });

  it('is empty when a project has no panes', () => {
    expect(modeLabel(page({ mode: 'terminals', paneCount: 0 }))).toBe('');
  });

  const worktrees = [{
    worktreePath: '/Users/sharp/workspace/personal/dashboard.worktrees/panes-name-themselves',
    branch: 'panes-name-themselves',
  }];

  it('names the focused pane plainly when it is on the project checkout', () => {
    expect(modeLabel(page({
      mode: 'terminals',
      focused: 0,
      worktrees,
      focusedDirectory: '/Users/sharp/workspace/personal/dashboard',
    }))).toBe('main');
  });

  it('names the branch when the focused pane is in a worktree', () => {
    expect(modeLabel(page({
      mode: 'terminals', focused: 2, worktrees, focusedDirectory: worktrees[0].worktreePath,
    }))).toBe('terminal 3 · panes-name-themselves');
  });

  // The shell an agent left behind is still in the branch's folder, and a second pane can be shipped
  // into the same worktree. Both say the branch, because both are in it.
  it('names the branch for every pane in the folder, not just the one a record holds', () => {
    expect(modeLabel(page({
      mode: 'terminals', focused: 4, worktrees, focusedDirectory: worktrees[0].worktreePath,
    }))).toBe('terminal 5 · panes-name-themselves');
  });
});

describe('terminalStatus', () => {
  it('is just the mode label when nothing is waiting', () => {
    expect(terminalStatus(page({ mode: 'nvim' }), [])).toBe('nvim');
  });

  it('appends the waiting names to the mode label', () => {
    expect(terminalStatus(page({ mode: 'nvim' }), ['terminal 2', 'terminal 4'])).toBe(
      'nvim · terminal 2, terminal 4 waiting',
    );
  });
});

describe('the focused pane’s tokens', () => {
  it('says what the agent in the pane has cost, after the name', () => {
    expect(modeLabel(page({ focusedTokens: 9_200_000 }))).toBe('main · 9.2M');
  });

  it('says nothing for a pane with no agent in it, which is most of them', () => {
    expect(modeLabel(page({ focusedTokens: 0 }))).toBe('main');
  });

  it('keeps out of the board, the manager and nvim, which name no single shell', () => {
    expect(modeLabel(page({ mode: 'board', boardLabel: 'Todo', focusedTokens: 9_200_000 }))).toBe('board · Todo');
  });
});

describe('the focused pane’s memory', () => {
  const GIB = 1024 ** 3;

  it('says what its scope holds after the tokens', () => {
    expect(modeLabel(page({ focusedTokens: 9_200_000, focusedMemory: { bytes: 2.1 * GIB, cap: 6 * GIB } }))).toBe('main · 9.2M · 2.1 GB');
  });

  it('names the cap once the scope is near it', () => {
    expect(modeLabel(page({ focusedMemory: { bytes: 5.1 * GIB, cap: 6 * GIB } }))).toBe('main · 5.1 GB of 6.0 GB');
  });

  it('says nothing for a pane with no scope recorded', () => {
    expect(modeLabel(page({ focusedMemory: undefined }))).toBe('main');
  });
});

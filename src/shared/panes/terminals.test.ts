import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PANE_SIZE, closeQuestion, EDITOR_INDEX, MAIN_INDEX, PANEL_INDEX, branchOfPane, isPaneId, isCommandPaneId, isWorker, modeOfPane, paneFromId,
  cardPaneName, paneLabel, paneName, startName, workerAbout, sizeOfPane, paneTaskLabel, startsWhenShown, terminalId, workersOfSlot,
} from './terminals';

describe('paneLabel', () => {
  it('names a worker by its number', () => {
    expect(paneLabel(1)).toBe('terminal 2');
    expect(paneLabel(2)).toBe('terminal 3');
  });

  // Main is not the first worker, and a column of workers under `terminal 1` would say it was.
  it('calls the main session main', () => {
    expect(paneLabel(MAIN_INDEX)).toBe('main');
  });

  // The numbering stays, because the focus keys are numbered. The branch is added to it, not swapped
  // for it.
  it('adds the branch when the pane is on a worktree', () => {
    expect(paneLabel(2, 'panes-name-themselves')).toBe('terminal 3 · panes-name-themselves');
  });

  // The name goes last so a truncated status bar drops it before it drops the branch, which is the
  // part that stops a command landing in the wrong checkout.
  // The editor is a pane like the others to everything that lists panes — the manager's rows, the
  // sentence that refuses to close a project — and it is numbered below the terminals.
  it('calls the editor nvim rather than a sixth terminal', () => {
    expect(paneLabel(EDITOR_INDEX)).toBe('nvim');
    expect(paneLabel(PANEL_INDEX)).toBe('terminal panel');
    expect(paneLabel(EDITOR_INDEX, undefined, 'board.json')).toBe('board.json · nvim');
  });

  it('leads with the name, then the number and branch, and reads without one', () => {
    expect(paneLabel(2, undefined, 'dev server')).toBe('dev server · terminal 3');
    expect(paneLabel(2, 'panes-name-themselves', 'dev server'))
      .toBe('dev server · terminal 3 · panes-name-themselves');
  });
});

describe('isWorker', () => {
  it('counts the panes after main and nothing else', () => {
    expect(isWorker(3)).toBe(true);
    expect(isWorker(MAIN_INDEX)).toBe(false);
    expect(isWorker(EDITOR_INDEX)).toBe(false);
    expect(isWorker(PANEL_INDEX)).toBe(false);
  });
});

describe('paneName', () => {
  it('has nothing to say about a pane that has never been named', () => {
    expect(paneName({})).toBeUndefined();
  });

  // A title is a hint: the shell rewrites it on every prompt, so it is taken only when nothing better
  // is set. Take it over a typed name and the name you chose is gone by the next `ls`.
  it('prefers the name you typed over the title the program set', () => {
    expect(paneName({ title: 'npm test' })).toBe('npm test');
    expect(paneName({ typedName: 'dev server', title: 'npm test' })).toBe('dev server');
  });

  // Clearing the name is how you go back to following the title, so an empty name is no name rather
  // than a pane labelled ` · terminal 3`. Same for a title, which a program can set to nothing at all.
  it('ignores a name or a title that is blank', () => {
    expect(paneName({ typedName: '', title: 'npm test' })).toBe('npm test');
    expect(paneName({ typedName: '   ', title: '' })).toBeUndefined();
    expect(paneName({ title: '  ' })).toBeUndefined();
  });

  // Trimmed once here rather than at each end that stores one: a name typed with a stray space is the
  // same name, and the overlay, the session file and the title all arrive through this.
  it('trims what it gives back', () => {
    expect(paneName({ typedName: '  dev server  ' })).toBe('dev server');
  });

  // A title is whatever the program in the pane printed, and neither place a name is drawn can shrink
  // below its text: the status bar is one line whose right end says which pane is ringing, and the
  // manager's row keeps its state and age at the far end. Unbounded, one zsh theme that titles the
  // window with the full path pushes both off the window.
  it('cuts a name too long for the line it goes on', () => {
    const long = 'working on the pane naming card in the dashboard repository';
    expect(paneName({ title: long })).toBe('working on the pane naming card in the…');
    expect(paneName({ typedName: long })).toBe('working on the pane naming card in the…');
  });

  // The cut lands wherever the name happens to be long enough, which is as often just after a space as
  // mid-word. Left there, the space sits in front of the ellipsis as a gap the ellipsis already says.
  it('eats the space it cut at', () => {
    expect(paneName({ title: `${'a'.repeat(38)} tail` })).toBe(`${'a'.repeat(38)}…`);
  });

  // A length counted in UTF-16 units cuts through the middle of an emoji, and the half that survives
  // is drawn as a `\ufffd` in the status bar and the manager's row.
  it('cuts on whole characters, not halves of one', () => {
    expect(paneName({ title: '🙂'.repeat(41) })).toBe(`${'🙂'.repeat(39)}…`);
  });
});

describe('paneName, with the name main gave the pane', () => {
  // Over the agent's own title, which says nothing about which card it works; under a name you typed.
  it('reads main\'s name over a title and a typed name over both', () => {
    expect(paneName({ taskName: 'Fix the login', title: '✳ Claude Code' })).toBe('Fix the login');
    expect(paneName({ typedName: 'mine', taskName: 'Fix the login' })).toBe('mine');
    expect(paneName({ taskName: '  ', title: 'npm test' })).toBe('npm test');
  });

  // A program's title is drawn at the front of the frame and the status bar, so a bidi override in it
  // would turn the pane's number around too.
  it('cleans a program\'s title the way it cleans main\'s name', () => {
    expect(paneName({ title: '\u202Ebuild\u0007' })).toBe('build');
  });
});

describe('paneTaskLabel', () => {
  it('is one line with no tabs, so it prints as a label and a pane list column', () => {
    expect(paneTaskLabel('Fix\tthe\nlogin\u0007  page ')).toBe('Fix the login page');
    expect(paneTaskLabel('fix \u202Enigol\u200B')).toBe('fix nigol');
  });

  // Deleted, not spaced, and the joiners kept: Persian writes a non-joiner inside a word.
  it('keeps a word whole across a joiner or a deleted format character', () => {
    expect(paneTaskLabel('می\u200Cخواهم')).toBe('می\u200Cخواهم');
    expect(paneTaskLabel('auto\u00ADmatic')).toBe('automatic');
  });

  it('is cut like any name', () => {
    expect(paneTaskLabel('a'.repeat(50))).toBe(`${'a'.repeat(39)}…`);
  });

  it('is nothing for nothing', () => {
    expect(paneTaskLabel(null)).toBeUndefined();
    expect(paneTaskLabel(' \n ')).toBeUndefined();
  });
});

describe('branchOfPane', () => {
  const entries = [{
    worktreePath: '/Users/sharp/workspace/personal/dashboard.worktrees/panes-name-themselves',
    branch: 'panes-name-themselves',
  }];

  it('finds the branch of the worktree the pane is sitting in', () => {
    expect(branchOfPane(entries, entries[0].worktreePath)).toBe('panes-name-themselves');
  });

  it('is undefined for a pane on the project checkout', () => {
    expect(branchOfPane(entries, '/Users/sharp/workspace/personal/dashboard')).toBeUndefined();
  });

  // A pane whose shell has no folder recorded yet. Matching it to the first worktree would label a
  // shell that is not in one.
  it('is undefined when the pane has no directory', () => {
    expect(branchOfPane(entries, '')).toBeUndefined();
  });
});

describe('paneFromId', () => {
  it('reads back what terminalId wrote', () => {
    expect(paneFromId(terminalId(3, 2))).toEqual({ slot: 3, index: 2 });
    expect(paneFromId(terminalId(12, 5))).toEqual({ slot: 12, index: 5 });
    expect(paneFromId(terminalId(4, EDITOR_INDEX))).toEqual({ slot: 4, index: EDITOR_INDEX });
  });
});

describe('workersOfSlot', () => {
  it("lists one slot's workers in number order, without main or the editor", () => {
    expect(workersOfSlot(['2:3', '2:0', '1:1', '2:-1', '2:1'], 2)).toEqual([1, 3]);
  });
});

describe('modeOfPane', () => {
  it('puts main and the workers on terminals and the editor on nvim', () => {
    expect(modeOfPane(MAIN_INDEX)).toBe('terminals');
    expect(modeOfPane(12)).toBe('terminals');
    expect(modeOfPane(EDITOR_INDEX)).toBe('nvim');
    expect(modeOfPane(PANEL_INDEX)).toBe('terminals');
  });

});

describe('startsWhenShown', () => {
  it('starts nvim the first time it is asked for', () => {
    expect(startsWhenShown({ started: false, exited: false })).toBe(true);
  });

  it('leaves a running nvim alone, so coming back to it does not throw away what is open', () => {
    expect(startsWhenShown({ started: true, exited: false })).toBe(false);
  });

  // Quit nvim, go and look at a test run, come back: the pane restarts rather than sitting on its
  // exit line. The scrollback key needs this — it has nothing to hand a file to otherwise.
  it('starts it again after it has been quit', () => {
    expect(startsWhenShown({ started: true, exited: true })).toBe(true);
  });
});

describe('sizeOfPane', () => {
  // A ship takes a pane that is already on screen and starts the agent in it. The pane was measured
  // long ago and nothing about it changes, so no new size is ever sent — spawn at the default and the
  // agent draws its prompt box at 80 columns inside a pane twice that wide, and stays there.
  it('gives a measured pane the size it reported', () => {
    const map = new Map([['0:2', { cols: 163, rows: 42 }]]);
    const sizes = { sizeOf: (id: string) => map.get(id) };
    expect(sizeOfPane(sizes, '0:2')).toEqual({ cols: 163, rows: 42 });
  });

  // Matches xterm's own starting size on purpose. A pane nobody has measured is 80x24 in the renderer
  // too, so both halves agree from the first byte and the first fit has nothing to correct.
  it('gives an unmeasured pane the size a fresh terminal already is', () => {
    expect(sizeOfPane({ sizeOf: () => undefined }, '0:2')).toBe(DEFAULT_PANE_SIZE);
    expect(DEFAULT_PANE_SIZE).toEqual({ cols: 80, rows: 24 });
  });
});

describe('closeQuestion', () => {
  it('asks before stopping what runs in a worker, and closes an exited one without asking', () => {
    expect(closeQuestion('terminal 3', false)).toBe('Close terminal 3? What runs in it stops.');
    expect(closeQuestion('terminal 3', true)).toBeNull();
  });
});

describe('isPaneId and isCommandPaneId', () => {
  it('reads the ids terminalId writes, and leaves the editor\'s and the terminal panel\'s out of the commands\' ones', () => {
    for (const id of [terminalId(2, 1), terminalId(-2, 0), terminalId(2, EDITOR_INDEX), terminalId(2, PANEL_INDEX)]) expect(isPaneId(id)).toBe(true);
    for (const id of ['', 'two', '2', '2:', ':1', '2:1:3', 3]) expect(isPaneId(id)).toBe(false);
    expect(isCommandPaneId(terminalId(-2, MAIN_INDEX))).toBe(true);
    expect(isCommandPaneId(terminalId(2, EDITOR_INDEX))).toBe(false);
    expect(isCommandPaneId(terminalId(2, PANEL_INDEX))).toBe(false);
  });
});

describe('workerAbout', () => {
  it('keeps the first words of the prompt', () => {
    expect(workerAbout('  fix the\nflaky test  ')).toBe('fix the flaky test');
    expect(workerAbout('one two three four five six seven eight nine')).toBe('one two three four five six seven eight…');
  });
});

describe('startName', () => {
  it('is the typed name, else the card\'s title, else the prompt\'s first line', () => {
    expect(startName('cache study', 'Fix login', 'go')).toBe('cache study');
    expect(startName(undefined, 'Fix login', 'go')).toBe('Fix login');
    // What the app adds after the prompt (a worktree's neighbours) is no part of its name.
    expect(startName(undefined, undefined, 'fix the test\n\nOther workers in worktrees')).toBe('fix the test');
  });
});

describe('cardPaneName', () => {
  it('says a review is one, beside the pane that worked the card', () => {
    expect(cardPaneName({ title: 'Fix login', reviewing: false })).toBe('Fix login');
    expect(cardPaneName({ title: 'Fix login', reviewing: true })).toBe('review: Fix login');
  });
});

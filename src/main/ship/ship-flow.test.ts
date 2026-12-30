import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addCard, setBranch } from '../../shared/board/board';
import { formerBoard } from '../../shared/board/test-board';
import type { ShipResult, WorktreeEntry } from '../../shared/app/bridge';
import { readBoard, writeBoard } from '../board/board-store';
import { shipFlow, type ShipPorts } from './ship-flow';
import { LONG_RUNS } from '../skills/background-runs';
import { worktreeHeldText } from '../workers/worktree-held';
import { CARD_COMMENTS, LOOK_BY_RECIPE, OPEN_PULL_REQUEST, REVIEW_LOOP, WAIT_ON_CI, workPrompt } from './work-prompt';
import { temporaryFolder } from '../testing/temporary-folder';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';

useGitTestEnvironment();

// Its remote is a folder, whose URL names no github: the project reads as GitLab.
function project(remote = 'origin'): string {
  const origin = temporaryFolder('ship-origin-');
  const projectPath = temporaryFolder('ship-project-');
  git(origin, 'init', '-q', '--bare', '-b', 'trunk');
  git(projectPath, 'init', '-q', '-b', 'trunk');
  writeBoard(projectPath, addCard(formerBoard(), { column: 1, card: 0 }, 'card', 'the card').board);
  git(projectPath, 'add', '-A');
  git(projectPath, 'commit', '-qm', 'first');
  git(projectPath, 'remote', 'add', remote, origin);
  git(projectPath, 'push', '-q', remote, 'trunk');
  git(projectPath, 'remote', 'set-head', remote, 'trunk');
  return projectPath;
}

function ports(projectPath: string, worktrees: WorktreeEntry[], autoLoop = () => true, worktreeHeld: ShipPorts['worktreeHeld'] = () => undefined) {
  const asked: string[] = [];
  const prompts: string[] = [];
  const logged: string[] = [];
  const flowPorts: ShipPorts = {
    worktrees: () => worktrees,
    recordWorktree: (recorded) => recorded,
    makeWorktree: () => Promise.resolve({ branch: 'trunk', worktreePath: projectPath }),
    attachPane: (entry, _, prompt): Promise<ShipResult> => { prompts.push(prompt); return Promise.resolve({ ok: true, entry, pane: '0:1' }); },
    worktreeHeld,
    workerAgent: () => null,
    startAgentOnCard: () => Promise.resolve({ refused: 'not asked for' }),
    dropDeadWorktrees: () => undefined,
    forgetReview: () => undefined,
    bumpsVersion: (path) => { asked.push(path); return true; },
    autoLoop,
    board: (path) => readBoard(path, false).board,
    queue: (_, run) => run(),
    log: (draft) => { logged.push(draft.message); },
  };
  // The app's part of each prompt, as long as the one expected, cut before the brief:
  // card-brief.test.ts holds what follows it.
  const commands = (expected: string) => prompts.map((prompt) => prompt.slice(0, expected.length));
  return { shipCard: shipFlow(flowPorts), flowPorts, asked, prompts, commands, logged };
}

const request = (projectPath: string) => ({ projectPath, cardId: 'card', title: 'the card', slot: 0 });

// The card's column is origin's main's. A card file committed on the branch rides the merge into main
// and puts a card the app had moved on back in Ship, which starts another agent (ship-decision-3).
function expectBranchUntouched(worktreePath: string): void {
  expect(git(worktreePath, 'rev-list', 'origin/trunk..HEAD')).toBe('');
  expect(git(worktreePath, 'status', '--porcelain')).toBe('');
}

// The prompt is the only thing carrying projects.yaml's bumpVersion to the agent, and the setting is
// read by the project's path: a worktree folder is never listed there, so asking about it would
// quietly turn every bump off.
describe('the prompt a ship starts its agent on', () => {
  it('asks about the project, not the worktree, names its base, and leaves the branch at origin\'s tip with a clean tree, on a first ship', async () => {
    const projectPath = project();
    const { shipCard, asked, commands } = ports(projectPath, []);
    await shipCard(request(projectPath));
    expect(asked).toEqual([projectPath]);
    const opening = workPrompt('card', true, { remote: 'origin', branch: 'trunk' }, 'gitlab', true);
    expect(commands(opening)).toEqual([opening]);
    expectBranchUntouched(projectPath);
  });

  // ledger-cli-ui's workers rebuilt a stack by hand in its worktrees, and 5 of 12 shipped a UI change
  // nobody saw (ship-decision-11).
  it("ends with the project's preview recipe, read from its checkout, when it has one", async () => {
    const projectPath = project();
    // Written after the project's commit, as a person's edit the ship reads before any commit of it.
    writeFileSync(join(projectPath, '.dashboard', 'preview.md'), 'cp "$DASHBOARD_PROJECT_PATH/.env" .\npnpm dev --port $PORT\n');
    const { shipCard, prompts } = ports(projectPath, []);
    await shipCard(request(projectPath));
    expect(prompts[0]).toContain(`\n\n${LOOK_BY_RECIPE}\n\nTo see the change running, `);
    expect(prompts[0]).toMatch(/In flight beside it: .*\n\nWhen your change .*\n\nTo see the change running, .* from \.dashboard\/preview\.md in .*:\ncp "\$DASHBOARD_PROJECT_PATH\/\.env" \.\npnpm dev --port \$PORT$/);
  });

  it('does the same, branch left at origin\'s tip with a clean tree, when it finishes a ship that stopped part way', async () => {
    const projectPath = project();
    const worktreePath = temporaryFolder('ship-worktree-');
    git(worktreePath, 'clone', '-q', git(projectPath, 'remote', 'get-url', 'origin'), '.');
    const existing: WorktreeEntry = {
      cardId: 'card', title: 'the card', projectPath, branch: 'work', worktreePath, pane: null,
      startedAt: new Date().toISOString(), reviewing: false,
    };
    const { shipCard, asked, commands } = ports(projectPath, [existing]);
    await shipCard(request(projectPath));
    expect(asked).toEqual([projectPath]);
    const opening = workPrompt('card', true, { remote: 'origin', branch: 'trunk' }, 'gitlab', true);
    expect(commands(opening)).toEqual([opening]);
    expectBranchUntouched(worktreePath);
  });

  // The record's pane has exited, and a worker `pane run --in` put there is on no record: a ship asking
  // only the recorded pane started a second agent beside it.
  it('refuses a shipped card whose worktree another pane has an agent at work in, and starts nothing', async () => {
    const projectPath = project();
    const existing: WorktreeEntry = {
      cardId: 'card', title: 'the card', projectPath, branch: 'work', worktreePath: '/work/crm.worktrees/work', pane: 3,
      startedAt: new Date().toISOString(), reviewing: false,
    };
    const heldBy = (state?: 'done') => (worktree: string) => (worktree === existing.worktreePath ? { holder: '0:2', refused: worktreeHeldText('0:2', worktree, state) } : undefined);
    const { shipCard, prompts } = ports(projectPath, [existing], () => true, heldBy());
    expect(await shipCard(request(projectPath)))
      .toEqual({ ok: false, message: '"the card" is already shipped on work, and 0:2 already has an agent at work in /work/crm.worktrees/work' });
    expect(prompts).toEqual([]);
    const idle = ports(projectPath, [existing], () => true, heldBy('done'));
    expect(await idle.shipCard(request(projectPath))).toEqual({
      ok: false,
      message: '"the card" is already shipped on work, and 0:2 is idle (done) and holds /work/crm.worktrees/work: pane send 0:2 to continue it, or pane release 0:2',
    });
  });

  // A GitLab project kept on a remote called gitlab, and no origin: once refused as having no base.
  it('cuts from the project\'s only remote when it is not origin', async () => {
    const projectPath = project('gitlab');
    const { shipCard, commands } = ports(projectPath, []);
    await shipCard(request(projectPath));
    const opening = workPrompt('card', true, { remote: 'gitlab', branch: 'trunk' }, 'gitlab', true);
    expect(commands(opening)).toEqual([opening]);
  });

  it('reads the forge off the project\'s remote', async () => {
    const projectPath = project();
    git(projectPath, 'remote', 'set-url', 'origin', 'git@github.com:acme/app.git');
    // A worktree already made, so the ship fetches nothing.
    const existing: WorktreeEntry = {
      cardId: 'card', title: 'the card', projectPath, branch: 'work', worktreePath: '/w/work', pane: null, startedAt: '', reviewing: false,
    };
    const { shipCard, commands } = ports(projectPath, [existing]);
    await shipCard(request(projectPath));
    const opening = workPrompt('card', true, { remote: 'origin', branch: 'trunk' }, 'github', true);
    expect(commands(opening)).toEqual([opening]);
  });

  // Off, nothing starts a review that waits on CI, so the worker has to: the setting is read at each
  // ship, not once when the flow is built, so turning the Review row off reaches the next card.
  it('reads the review setting at each ship', async () => {
    const projectPath = project();
    let loop = true;
    const { shipCard, commands } = ports(projectPath, [], () => loop);
    loop = false;
    await shipCard(request(projectPath));
    const opening = workPrompt('card', true, { remote: 'origin', branch: 'trunk' }, 'gitlab', false);
    expect(commands(opening)).toEqual([opening]);
  });

  it('promises no review on a board with no Review column, where none starts', async () => {
    const projectPath = project();
    const { shipCard, flowPorts, commands } = ports(projectPath, []);
    const { columns } = flowPorts.board(projectPath);
    flowPorts.board = () => ({ columns: columns.filter((column) => column.name !== 'Review') });
    await shipCard(request(projectPath));
    const opening = workPrompt('card', true, { remote: 'origin', branch: 'trunk' }, 'gitlab', false);
    expect(commands(opening)).toEqual([opening]);
  });

  // Read by git at dispatch, so the agent neither lists Doing and Review nor diffs each branch itself.
  it('carries the card and the files each in-flight branch changes off the base, local or only on the remote', async () => {
    const projectPath = project();
    git(projectPath, 'switch', '-qc', 'local-work');
    writeFileSync(join(projectPath, 'local.ts'), '');
    git(projectPath, 'add', 'local.ts');
    git(projectPath, 'commit', '-qm', 'local');
    git(projectPath, 'switch', '-qc', 'pushed-work', 'trunk');
    writeFileSync(join(projectPath, 'pushed.ts'), '');
    git(projectPath, 'add', 'pushed.ts');
    git(projectPath, 'commit', '-qm', 'pushed');
    git(projectPath, 'push', '-q', 'origin', 'pushed-work');
    git(projectPath, 'switch', '-q', 'trunk');
    git(projectPath, 'branch', '-qD', 'pushed-work');
    // Pushed, then one more commit on the local branch only: the local tip is the one read.
    git(projectPath, 'switch', '-qc', 'ahead-work');
    writeFileSync(join(projectPath, 'pushed-ahead.ts'), '');
    git(projectPath, 'add', 'pushed-ahead.ts');
    git(projectPath, 'commit', '-qm', 'pushed ahead');
    git(projectPath, 'push', '-q', 'origin', 'ahead-work');
    writeFileSync(join(projectPath, 'local-ahead.ts'), '');
    git(projectPath, 'add', 'local-ahead.ts');
    git(projectPath, 'commit', '-qm', 'local ahead');
    git(projectPath, 'switch', '-q', 'trunk');
    let board = readBoard(projectPath, false).board;
    for (const [at, id, branch] of [[0, 'local', 'local-work'], [1, 'pushed', 'pushed-work'], [2, 'gone', 'nowhere'], [3, 'ahead', 'ahead-work']] as const) {
      board = addCard(board, { column: 3, card: at }, id, `the ${id} card`).board;
      board = setBranch(board, { column: 3, card: at }, branch).board;
    }
    writeBoard(projectPath, board);
    const { shipCard, prompts } = ports(projectPath, []);
    await shipCard(request(projectPath));
    const brief = prompts[0];
    expect(brief).toContain('Todo  medium  card  the card');
    expect(brief).toContain('Doing  medium  local  the local card  (local-work)\n  local.ts');
    expect(brief).toContain('Doing  medium  pushed  the pushed card  (pushed-work)\n  pushed.ts');
    expect(brief).toContain('Doing  medium  gone  the gone card  (nowhere)\n  (its branch is not fetched here)');
    expect(brief).toContain('Doing  medium  ahead  the ahead card  (ahead-work)\n  local-ahead.ts\n  pushed-ahead.ts');
  });
});

// A failed fetch stops the ship before any worktree, with the line naming why, not git's whole stderr.
describe('a ship whose fetch fails', () => {
  it('stops before the worktree and says which fetch failed and why', async () => {
    const projectPath = project();
    git(projectPath, 'remote', 'set-url', 'origin', temporaryFolder('ship-gone-') + '/missing');
    const { shipCard, prompts } = ports(projectPath, []);
    const result = await shipCard(request(projectPath));
    expect(result).toEqual({ ok: false, message: expect.stringMatching(/^fetching origin trunk failed: fatal: [^\n]+$/) });
    expect(prompts).toEqual([]);
  });
});

// Every door that ships (the board's key, `board ship`, the MCP tool, the queue) reaches this flow
// through the card action, so its refusal is the one place a dirty checkout is answered (ship-decision-10).
describe('a ship from a checkout with changes in it', () => {
  it('goes ahead past untracked files, such as a research worker\'s report and screenshots', async () => {
    const projectPath = project();
    mkdirSync(join(projectPath, 'docs/research/shots'), { recursive: true });
    writeFileSync(join(projectPath, 'docs/research/round-2.md'), 'findings');
    writeFileSync(join(projectPath, 'docs/research/shots/one.png'), '');
    const { shipCard, prompts } = ports(projectPath, []);
    expect(await shipCard(request(projectPath))).toMatchObject({ ok: true });
    expect(prompts).toHaveLength(1);
  });

  // The one case git is left: the remote adds a path the checkout holds untracked. The ship goes on
  // from the remote, and the log names the file that kept the checkout behind.
  it('goes ahead when its fast-forward is refused over an untracked file, and logs the file', async () => {
    const projectPath = project();
    const other = temporaryFolder('ship-other-');
    git(other, 'clone', '-q', git(projectPath, 'remote', 'get-url', 'origin'), '.');
    writeFileSync(join(other, 'report.md'), 'committed');
    git(other, 'add', 'report.md');
    git(other, 'commit', '-qm', 'report');
    git(other, 'push', '-q', 'origin', 'trunk');
    writeFileSync(join(projectPath, 'report.md'), 'lying in the checkout');
    const { shipCard, prompts, logged } = ports(projectPath, []);
    expect(await shipCard(request(projectPath))).toMatchObject({ ok: true });
    expect(prompts).toHaveLength(1);
    expect(logged).toEqual([expect.stringMatching(/^trunk in .+ is not fast-forwarded: untracked files it would write over \(report\.md\): move or remove them first$/)]);
  });

  it('stops on a changed tracked file, and names it', async () => {
    const projectPath = project();
    writeFileSync(join(projectPath, 'notes.md'), 'one');
    git(projectPath, 'add', 'notes.md');
    git(projectPath, 'commit', '-qm', 'notes');
    writeFileSync(join(projectPath, 'notes.md'), 'two');
    const { shipCard, prompts } = ports(projectPath, []);
    expect(await shipCard(request(projectPath)))
      .toEqual({ ok: false, message: 'uncommitted changes in the checkout (notes.md) — commit or stash them first' });
    expect(prompts).toEqual([]);
  });
});

describe('a ship in a project whose workers run on an agent of the runner\'s', () => {
  const entry = (projectPath: string, pane: number | null = 3): WorktreeEntry =>
    ({ cardId: 'card', title: 'the card', projectPath, branch: 'the-card', worktreePath: '/w/the-card', pane, startedAt: '', reviewing: false, sandboxed: true });

  it('starts that agent on the card, on a text that names nothing it does not have', async () => {
    const projectPath = project();
    const worktrees: WorktreeEntry[] = [];
    const { shipCard, flowPorts, prompts } = ports(projectPath, worktrees);
    const started: string[][] = [];
    flowPorts.workerAgent = (path) => (path === projectPath ? 'other' : null);
    flowPorts.startAgentOnCard = async (...words) => { started.push(words); worktrees.push(entry(projectPath)); return { output: 'started' }; };
    expect(await shipCard(request(projectPath))).toEqual({ ok: true, entry: entry(projectPath), pane: '0:3' });
    expect(started).toEqual([[projectPath, 'card', expect.stringContaining('The base branch is trunk, on the remote origin.')]]);
    expect(started[0][2]).toContain('The card, as `board show` printed it');
    // What only a session in a pane has.
    for (const part of [OPEN_PULL_REQUEST, LONG_RUNS, REVIEW_LOOP, WAIT_ON_CI, CARD_COMMENTS]) expect(started[0][2]).not.toContain(part);
    expect(prompts).toEqual([]);
  });

  it('is held to a clean checkout and a fresh base as a Claude\'s is, and only when a worktree is still to be made', async () => {
    const projectPath = project();
    git(projectPath, 'remote', 'set-url', 'origin', temporaryFolder('ship-gone-') + '/missing');
    const worktrees: WorktreeEntry[] = [];
    const { shipCard, flowPorts } = ports(projectPath, worktrees);
    let starts = 0;
    flowPorts.workerAgent = () => 'other';
    flowPorts.startAgentOnCard = async () => { starts += 1; return { output: 'started' }; };
    expect(await shipCard(request(projectPath))).toEqual({ ok: false, message: expect.stringMatching(/^fetching origin trunk failed: fatal: /) as string });
    writeFileSync(join(projectPath, 'notes.md'), 'one');
    git(projectPath, 'add', 'notes.md');
    expect(await shipCard(request(projectPath))).toEqual({ ok: false, message: 'uncommitted changes in the checkout (notes.md) — commit or stash them first' });
    expect(starts).toBe(0);
    worktrees.push(entry(projectPath));
    expect(await shipCard(request(projectPath))).toMatchObject({ ok: true });
  });

  it('says why the agent did not start, and refuses the choices only a Claude takes', async () => {
    const projectPath = project();
    const { shipCard, flowPorts } = ports(projectPath, [entry(projectPath, null)]);
    flowPorts.workerAgent = () => 'other';
    expect(await shipCard(request(projectPath))).toEqual({ ok: false, message: 'not asked for' });
    expect(await shipCard({ ...request(projectPath), choice: { model: 'opus', effort: null, mode: null } })).toEqual({ ok: false, message: expect.stringContaining('takes no --model') as string });
    flowPorts.startAgentOnCard = () => Promise.resolve({ output: 'started' });
    expect(await shipCard(request(projectPath))).toMatchObject({ ok: false, message: expect.stringContaining('no pane any more') as string });
  });
});

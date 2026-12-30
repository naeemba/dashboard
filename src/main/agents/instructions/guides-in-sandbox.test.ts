import path from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { markCommonJs } from '../../app/replace-file';
import { git, useGitTestEnvironment } from '../../board/create-task-git-fixture';
import { agentShell, buildHelper, makeForgeWorld } from '../../door/door-fixture';
import { describeInSandbox, makeWorld, newWorld, ran, write, type World } from '../../sandbox/sandbox-fixture';
import type { SandboxRequest } from '../../sandbox/sandbox-request';
import { bundleForNode } from '../../testing/bundle-for-node';
import { GUIDE_READER_VARIABLE } from './guide-reader';
import { COMMAND, GUIDES_VARIABLE, guideText } from './guides';

useGitTestEnvironment();

let command = '';
let helper = '';
beforeAll(async () => {
  helper = await buildHelper();
  const outDir = newWorld();
  await bundleForNode(['vite.dashboard-cli.config.ts'], outDir);
  markCommonJs(outDir);
  command = path.join(outDir, 'dashboard-cli-entry.js');
}, 60_000);

// As an agent of the runner has it: nothing of the app but the command and its guides. This test may itself
// run in a pane.
function requestOf(world: World, role: 'main' | 'worker' | 'manager', guides: string): SandboxRequest {
  const request = world.request(role);
  const settings = path.join(world.home, '.config');
  const own = Object.fromEntries(Object.entries(request.environment).filter(([name]) => !name.startsWith('DASHBOARD_')));
  return {
    ...request, appFolders: [...request.appFolders, settings],
    environment: { ...own, XDG_CONFIG_HOME: settings, DASHBOARD_COMMAND: command, [GUIDES_VARIABLE]: guides, [GUIDE_READER_VARIABLE]: role },
  };
}
const BOARD = `${COMMAND} board`;

describeInSandbox('what an agent in the sandbox is told to run', () => {
  it('works for main: its guides, and the board to read and write', async () => {
    const world = makeWorld();
    const { output } = await ran(world, requestOf(world, 'main', 'board,sandbox'), `
      ${COMMAND} guide sandbox; echo "guide $?"
      ${COMMAND} guide browser; echo "closed $?"
      id=$(${BOARD} add "First card" --column 'To do' --priority high --notes "why" | cut -d' ' -f1); echo "add $?"
      ${BOARD} comment "$id" "found it" >/dev/null; echo "comment $?"
      ${BOARD} move "$id" Done >/dev/null; echo "move $?"
      ${BOARD} show "$id"`);
    expect(output).toContain(`${guideText('sandbox', { role: 'main', readOnly: false })}guide 0`);
    expect(output).toContain('something this session does not have');
    for (const line of ['closed 1', 'add 0', 'comment 0', 'move 0', 'First card', 'found it']) expect(output).toContain(line);
  });

  it('works for a worker: the board to read, which is all it is told of', async () => {
    const world = makeWorld();
    await ran(world, requestOf(world, 'main', 'board'), `${BOARD} add "First card"`);
    const { output } = await ran(world, requestOf(world, 'worker', 'board,sandbox'), `${BOARD} list; echo "list $?"; ${BOARD} add "Second"; echo "add $?"`);
    expect(output).toMatch(/First card[^]*list 0/);
    expect(output).toContain('add 1');
  });

  // It would be a commit on main, and a worker pushes only to its own branch (sandbox-decision-11).
  it('publishes a card of main on a board git tracks, and none of a worker', async () => {
    const world = makeForgeWorld();
    await ran(world, requestOf(world, 'main', 'board'), `${BOARD} add "First card"`);
    git(world.project, 'add', '-f', '.dashboard/board');
    git(world.project, 'commit', '--quiet', '-m', 'board');
    git(world.project, 'push', '--quiet', world.remote, 'main');
    git(world.worktree, 'merge', '--quiet', 'main');
    const add = async (role: 'main' | 'worker'): Promise<string> => {
      const { environment, appFolders } = requestOf(world, role, 'board');
      const { run } = await agentShell(world, helper, role, { more: { appFolders, environment } });
      return (await run(`${BOARD} add "By ${role}"; echo "add $?"; ${BOARD} list`)).output;
    };
    expect(await add('main')).toMatch(/add 0[^]*By main/);
    const refused = await add('worker');
    expect(refused).toMatch(/board not changed: [^]*a worker pushes only to the branch it was started on[^]*add 1/);
    expect(refused).not.toMatch(/By worker|may have landed/);
    expect(git(world.remote, 'log', '-1', '--format=%s', 'main')).toBe('board: update "By main"');
  });

  it('works for the manager: a page to check, and the boards to read, which is all it is told of', async () => {
    const world = makeWorld();
    write(path.join(world.home, '.dashboard/projects.yaml'), `- name: api\n  path: ${world.project}\n`);
    await ran(world, requestOf(world, 'main', 'board'), `${BOARD} add "First card"`);
    const { output } = await ran(world, requestOf(world, 'manager', 'board,sandbox,pages'), `
      ${BOARD} list --project api; echo "list $?"
      ${BOARD} add "Second" --project api; echo "add $?"
      ${COMMAND} guide board; ${COMMAND} guide sandbox;
      printf '# Plan\\n' > plan.md; ${COMMAND} page check ./plan.md; echo "check $?"`);
    expect(output).toMatch(/First card[^]*list 0[^]*add 1[^]*Do not change a board[^]*You are in no repository[^]*check 0/);
  });
});

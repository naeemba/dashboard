import path from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { useGitTestEnvironment } from '../../board/create-task-git-fixture';
import { describeInSandbox, makeWorld, newWorld, ran, write, type World } from '../../sandbox/sandbox-fixture';
import type { SandboxRequest } from '../../sandbox/sandbox-request';
import { bundleForNode } from '../../testing/bundle-for-node';
import { GUIDES } from './guides';

useGitTestEnvironment();

let command = '';
beforeAll(async () => {
  const outDir = newWorld();
  await bundleForNode(['vite.dashboard-cli.config.ts'], outDir);
  write(path.join(outDir, 'package.json'), '{"type":"commonjs"}');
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
    environment: { ...own, XDG_CONFIG_HOME: settings, DASHBOARD_COMMAND: command, DASHBOARD_GUIDES: guides },
  };
}
const BOARD = 'node "$DASHBOARD_COMMAND" board';

describeInSandbox('what an agent in the sandbox is told to run', () => {
  it('works for main: its guides, and the board to read and write', async () => {
    const world = makeWorld();
    const { output } = await ran(world, requestOf(world, 'main', 'board,sandbox'), `
      node "$DASHBOARD_COMMAND" guide sandbox; echo "guide $?"
      node "$DASHBOARD_COMMAND" guide browser; echo "closed $?"
      id=$(${BOARD} add "First card" --column Todo --priority high --notes "why" | cut -d' ' -f1); echo "add $?"
      ${BOARD} comment "$id" "found it" >/dev/null; echo "comment $?"
      ${BOARD} move "$id" Done >/dev/null; echo "move $?"
      ${BOARD} show "$id"`);
    expect(output).toContain(`${GUIDES.sandbox.text}guide 0`);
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

  it('works for the manager: a page to check, and the board of a project by its name', async () => {
    const world = makeWorld();
    write(path.join(world.home, '.dashboard/projects.yaml'), `- name: api\n  path: ${world.project}\n`);
    await ran(world, requestOf(world, 'main', 'board'), `${BOARD} add "First card"`);
    const { output } = await ran(world, requestOf(world, 'manager', 'board,sandbox,pages'), `
      ${BOARD} list --project api; echo "list $?"
      printf '# Plan\\n' > plan.md; node "$DASHBOARD_COMMAND" page check ./plan.md; echo "check $?"`);
    expect(output).toMatch(/First card[^]*list 0[^]*check 0/);
  });
});

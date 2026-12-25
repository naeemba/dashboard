import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { existingRealPath, hookAnswer, linkTargets } from './guard-program';
import { mkdirSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { NO_KNOWN_CHECKS } from '../jobs/known-checks';
import { temporaryFolder } from '../testing/temporary-folder';
import { runningProcess } from './running-app-guard';
import { JOB_RUN_TOOL } from './job-wait-guard';
import { off } from '../../shared/testing/features-off';

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));

describe('board guard', () => {
  const nothing = {
    listProcesses: () => null, appFolders: ['/home/me/.config/Dashboard'], exists: () => false, listWorktrees: () => null,
    tooling: { claude: path.join(os.homedir(), '.claude'), realPath: (file: string) => file, linkTargets: () => [] },
    cgroup: () => '', cgroupFile: async () => '', kills: async () => 0, now: () => 0, registerJob: async () => null, heldBy: async () => null, record: () => {},
  };
  const write = JSON.stringify({ tool_name: 'Write', tool_input: { file_path: '/p/.dashboard/board/cards/a.json' } });

  it('names $DASHBOARD_BOARD in a pane the app opened, and its own path outside one', async () => {
    expect(await hookAnswer(write, '/app/board.js', '/home/me/.claude/dashboard/board.js', nothing, undefined)).toContain('node \\"$DASHBOARD_BOARD\\"');
    expect(await hookAnswer(write, undefined, '/home/me/.claude/dashboard/board.js', nothing, undefined)).toContain('node \\"/home/me/.claude/dashboard/board.js\\"');
  });

  it('prints nothing for a call it lets through', async () => {
    expect(await hookAnswer(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'cat .dashboard/board/cards/a.json' } }), undefined, 'board.js', nothing, undefined)).toBe('');
  });

  it('refuses killing the running app, with its own reason', async () => {
    const kill = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'kill 4242' } });
    const app = () => [runningProcess(4242, 'Dashboard', ['/home/me/.local/opt/dashboard/Dashboard', '--type=renderer'])];
    expect(JSON.parse(await hookAnswer(kill, undefined, 'board.js', { ...nothing, listProcesses: app }, undefined)).hookSpecificOutput.permissionDecisionReason).toContain('rebuild');
    expect(await hookAnswer(kill, undefined, 'board.js', nothing, undefined)).toBe('');
  });

  it("refuses npm in the session folder's pnpm project, with its own reason", async () => {
    const install = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'npm install' }, cwd: '/p' });
    const pnpmProject = (path: string) => ['/p/.git', '/p/pnpm-lock.yaml'].includes(path.replaceAll('\\', '/'));
    expect(JSON.parse(await hookAnswer(install, undefined, 'board.js', { ...nothing, exists: pnpmProject }, undefined)).hookSpecificOutput.permissionDecisionReason).toContain('with pnpm');
    expect(await hookAnswer(install, undefined, 'board.js', nothing, undefined)).toBe('');
  });

  it('sends a heavy run to the job queue only as the entry of a session the app started', async () => {
    const build = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'pnpm build' } });
    expect(await hookAnswer(build, undefined, 'board.js', nothing, undefined)).toBe('');
    // The plain entry runs in sessions with no pane, so nothing there leaves a pane's scope.
    const unscoped = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'systemd-run --user --scope pnpm test' } });
    expect(await hookAnswer(unscoped, undefined, 'board.js', nothing, undefined)).toBe('');
    off.add('jobs');
    expect(await hookAnswer(unscoped, undefined, 'board.js', nothing, undefined)).toBe('');
    off.clear();
    expect(JSON.parse(await hookAnswer(build, '/app/board.js', 'board.js', nothing, undefined, true)).hookSpecificOutput.permissionDecisionReason).toContain('job run');
    // The board's own refusal first, whichever entry asks.
    const write = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'pnpm build > .dashboard/board/cards/a.json' } });
    expect(await hookAnswer(write, '/app/board.js', 'board.js', nothing, undefined, true)).toContain('board command');
  });

  // `job run` is refused then, so a refusal naming it would leave no way to run a check.
  it('lets a heavy run through with the job queue turned off, and still guards the board', async () => {
    off.add('jobs');
    const run = (command: string) => hookAnswer(JSON.stringify({ tool_name: 'Bash', tool_input: { command } }), '/app/board.js', 'board.js', nothing, undefined, true);
    expect(await run('pnpm build')).toBe('');
    // What takes a run past the pane's memory has no queue to do with it.
    expect(await run('systemd-run --user --scope pnpm test')).toMatch(/leaves this pane's scope.*is refused\."/);
    expect(await run('npx vitest run --root /tmp a.test.ts')).toContain('rooted at /');
    expect(await run('echo x > .dashboard/board/cards/a.json')).toContain('board command');
    expect(await hookAnswer(JSON.stringify({ hook_event_name: 'SubagentStart' }), undefined, 'board.js', nothing, '/p', true)).toBe('');
  });

  it("refuses an edit in another worktree, read from the hook's cwd", async () => {
    const edit = JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: '/p/src/a.ts' }, cwd: '/p.worktrees/card' });
    const reason = JSON.parse(await hookAnswer(edit, undefined, 'board.js', { ...nothing, listWorktrees: () => ['/p', '/p.worktrees/card'] }, undefined));
    expect(reason.hookSpecificOutput.permissionDecisionReason).toContain('another worktree');
    expect(reason.hookSpecificOutput.permissionDecisionReason).not.toContain('pane send');
    const held = { ...nothing, listWorktrees: () => ['/p', '/p.worktrees/card'], heldBy: async () => '4:2' };
    const named = JSON.parse(await hookAnswer(edit, undefined, 'board.js', held, undefined));
    expect(named.hookSpecificOutput.permissionDecisionReason).toContain('4:2 holds that worktree: hand it the change with pane send 4:2');
  });

  it('lets a session leave and remove the worktree it moved into, read from its start folder', async () => {
    const removal = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'cd /p && git worktree remove /p/.adopt-docs' }, cwd: '/p/.adopt-docs' });
    expect(await hookAnswer(removal, undefined, 'board.js', nothing, '/p')).toBe('');
  });

  it("refuses a worker's write under ~/.claude, and only a worker's", async () => {
    const edit = JSON.stringify({ tool_name: 'Write', tool_input: { file_path: path.join(os.homedir(), '.claude', 'workflows', 'pr-loop.js') }, cwd: '/p' });
    expect(JSON.parse(await hookAnswer(edit, '/app/board.js', 'board.js', nothing, '/p', true, true)).hookSpecificOutput.permissionDecisionReason).toContain('your main');
    expect(await hookAnswer(edit, '/app/board.js', 'board.js', nothing, '/p', true)).toBe('');
  });

  // Only the app's sessions register the `--jobs` entry for failures; the user's own entry never sees one.
  it('answers a failed call with the kill notice, as the jobs entry only', async () => {
    const killed = { ...nothing, cgroup: () => '0::/u/agents.slice/agent-shop-2-k4f2.scope', cgroupFile: async (_folder: string, file: string) => (file === 'memory.max' ? '4294967296' : 'oom 1\noom_kill 1'), kills: async () => 1 };
    const failure = JSON.stringify({ hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', tool_input: { command: 'pnpm build' }, error: 'Exit code 137' });
    expect(await hookAnswer(failure, '/app/board.js', 'board.js', killed, undefined, true, false)).toContain('at its 4G cap');
    expect(await hookAnswer(failure, '/app/board.js', 'board.js', killed, undefined, false, false)).toBe('');
    const build = JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'pnpm build' } });
    expect(await hookAnswer(build, '/app/board.js', 'board.js', killed, undefined, true, false)).toContain('job run');
    // A workflow subagent's call carries agent_id, and is told to wait on its job.
    const inSubagent = (input: string) => JSON.stringify({ ...JSON.parse(input) as object, agent_id: 'a21fe819' });
    expect(await hookAnswer(inSubagent(build), '/app/board.js', 'board.js', killed, undefined, true, false)).toContain('job run --wait');
    expect(await hookAnswer(inSubagent(failure), '/app/board.js', 'board.js', killed, undefined, true, false)).toContain('job run --wait');
    // The cap kills with the queue off too, and `job run` is refused then.
    off.add('jobs');
    const unqueued = await hookAnswer(failure, '/app/board.js', 'board.js', killed, undefined, true, false);
    expect(unqueued).toContain('at its 4G cap');
    expect(unqueued).not.toContain('job run');
  });

  it('tells a subagent the job queue as it starts, as the jobs entry only', async () => {
    const node = temporaryFolder('subagent-start-');
    writeFileSync(path.join(node, 'package.json'), '{}');
    // The hook's cwd is where the session last cd'd, a folder with no package.json: the root decides.
    const start = (root: string) => JSON.stringify({ hook_event_name: 'SubagentStart', agent_id: 'a21fe819', agent_type: 'general-purpose', cwd: path.join(root, 'src') });
    const context = async (root: string) => (JSON.parse(await hookAnswer(start(root), '/app/board.js', 'board.js', nothing, root, true)) as {
      hookSpecificOutput: { hookEventName: string; additionalContext: string } }).hookSpecificOutput;
    expect(await context(node)).toEqual({ hookEventName: 'SubagentStart', additionalContext: expect.stringContaining('job run --wait') });
    expect(await hookAnswer(start(node), '/app/board.js', 'board.js', nothing, node, false)).toBe('');
    // tech-news-channel's only check is `python3 tech_news.py --check`: 14 subagents sent it to job run (2026-12-06).
    const python = temporaryFolder('subagent-start-');
    writeFileSync(path.join(python, 'tech_news.py'), '');
    expect((await context(python)).additionalContext).toBe(NO_KNOWN_CHECKS);
  });

  it('registers a lone whole run itself, and leaves the rest to the plain refusal', async () => {
    const asked: string[][] = [];
    const reply = (ok: boolean) => async (command: string, folder: string): Promise<{ ok: boolean; output: string } | null> => {
      asked.push([command, folder]);
      return { ok, output: ok ? 'registered j7 `pnpm test`, queued 1st. End your turn now.' : 'job run starts in /p, where its cd finds no web' };
    };
    const machine = { ...nothing, registerJob: reply(true) };
    const call = (command: string, extra: object = {}) => JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command }, cwd: '/p', ...extra });
    const reason = async (command: string, extra: object = {}, guard = machine) => (JSON.parse(await hookAnswer(call(command, extra), '/app/board.js', 'board.js', guard, undefined, true, false)) as {
      hookSpecificOutput: { permissionDecisionReason: string };
    }).hookSpecificOutput.permissionDecisionReason;
    expect(await reason('NODE_OPTIONS=--max-old-space-size=8192 pnpm test')).toContain('registered j7');
    expect(asked).toEqual([['pnpm test', '/p']]);
    // An edit before the run and a subagent's call are never registered.
    expect(await reason("sed -i 's/a/b/' src/a.ts && pnpm test")).toContain('job run --');
    expect(await reason('pnpm test', { agent_id: 'a21fe819' })).toContain('job run --wait');
    expect(asked).toHaveLength(1);
    // Outside a pane the plain refusal stands; a refusal from the app is named.
    expect(await reason('pnpm test', {}, { ...machine, registerJob: async () => null })).toContain('job run --');
    const refused = await reason('cd web && pnpm test', {}, { ...machine, registerJob: reply(false) });
    expect(refused).toContain('cd finds no web. Once that is fixed');
    expect(refused).toContain("job run -- 'cd web && pnpm test', then end your turn");
  });

  it('records each refusal under its guard, worded as the agent read it, and nothing it lets through', async () => {
    const recorded: unknown[][] = [];
    const machine = { ...nothing, record: (...entry: unknown[]) => { recorded.push(entry); } };
    const build = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'pnpm build' }, cwd: '/p.worktrees/card', session_id: 's1' });
    const answer = JSON.parse(await hookAnswer(build, '/app/board.js', 'board.js', machine, undefined, true)) as { hookSpecificOutput: { permissionDecisionReason: string } };
    const edit = JSON.stringify({ tool_name: 'Write', tool_input: { file_path: '/p/.dashboard/board/cards/a.json' } });
    await hookAnswer(edit, undefined, 'board.js', machine, undefined);
    await hookAnswer(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'ls' } }), undefined, 'board.js', machine, undefined, true);
    expect(recorded).toEqual([
      [{ kind: 'heavy-run', text: answer.hookSpecificOutput.permissionDecisionReason, command: 'pnpm build' }, '/p.worktrees/card', 's1'],
      [expect.objectContaining({ kind: 'board', command: '/p/.dashboard/board/cards/a.json' }), undefined, undefined],
    ]);
  });

  it("refuses a subagent the job_run tool and records it as the job-wait guard's, registering nothing", async () => {
    const recorded: unknown[] = [];
    const asked: string[] = [];
    const machine = {
      ...nothing, record: (entry: unknown) => { recorded.push(entry); },
      registerJob: async (command: string) => { asked.push(command); return null; },
    };
    const call = JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: JOB_RUN_TOOL, tool_input: { command: 'pnpm check' }, cwd: '/p', agent_id: 'a1' });
    expect(await hookAnswer(call, '/app/board.js', 'board.js', machine, undefined, true)).toContain('job run --wait');
    expect(recorded).toEqual([expect.objectContaining({ kind: 'job-wait', command: 'pnpm check' })]);
    expect(asked).toEqual([]);
  });

  // jobs-decision-16
  it('allows a job run of a known check only as the entry of a session the app started', async () => {
    const call = (command: string) => JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: `node "$DASHBOARD_COMMAND" job run -- '${command}'` }, cwd: '/p' });
    expect(JSON.parse(await hookAnswer(call('pnpm check'), '/app/board.js', 'board.js', nothing, undefined, true)).hookSpecificOutput.permissionDecision).toBe('allow');
    expect(await hookAnswer(call('pnpm check'), '/app/board.js', 'board.js', nothing, undefined)).toBe('');
    expect(await hookAnswer(call('codegraph index .'), '/app/board.js', 'board.js', nothing, undefined, true)).toBe('');
  });

  it('records a refusal both entries make once, from the plain entry', async () => {
    const recorded: unknown[] = [];
    const machine = { ...nothing, record: (entry: unknown) => { recorded.push(entry); } };
    const edit = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'rm .dashboard/board/cards/a.json' }, cwd: '/p' });
    // A session the app started runs the plain entry and the `--jobs` one on the same call; both refuse.
    const plain = await hookAnswer(edit, '/app/board.js', 'board.js', machine, undefined);
    expect(await hookAnswer(edit, '/app/board.js', 'board.js', machine, undefined, true)).toBe(plain);
    expect(await hookAnswer(edit, '/app/board.js', 'board.js', machine, undefined, true, true)).toBe(plain);
    expect(recorded).toEqual([expect.objectContaining({ kind: 'board' })]);
  });

  it('leaves a registration the queue refused to main, which records it as job-refused', async () => {
    const recorded: unknown[] = [];
    const machine = {
      ...nothing, record: (entry: unknown) => { recorded.push(entry); },
      registerJob: async () => ({ ok: false, output: 'job run starts in /p, where its cd finds no web', recorded: true as const }),
    };
    const call = JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'cd web && pnpm test' }, cwd: '/p' });
    expect(await hookAnswer(call, '/app/board.js', 'board.js', machine, undefined, true)).toContain('cd finds no web');
    expect(recorded).toEqual([]);
    // An app not reached, or one that never took the request, recorded nothing: the guard does.
    const unreached = { ...machine, registerJob: async () => ({ ok: false, output: 'the app did not take the request' }) };
    await hookAnswer(call, '/app/board.js', 'board.js', unreached, undefined, true);
    expect(recorded).toEqual([expect.objectContaining({ kind: 'heavy-run' })]);
  });
});

describe('the shared-tooling disk', () => {
  it('follows a link to a file not there yet, and lists where the links in a folder point', () => {
    const root = realpathSync(temporaryFolder('tooling-disk-'));
    const tooling = path.join(root, 'claude');
    mkdirSync(tooling);
    symlinkSync(tooling, path.join(root, 'link'), 'junction');
    expect(existingRealPath(path.join(root, 'link', 'new', 'a.md'))).toBe(path.join(tooling, 'new', 'a.md'));
    expect(linkTargets(root)).toEqual([tooling]);
    expect(linkTargets(path.join(root, 'missing'))).toEqual([]);
  });
});

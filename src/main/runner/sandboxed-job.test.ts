import { spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { useGitTestEnvironment } from '../board/create-task-git-fixture';
import { realPath } from '../app/real-path';
import { FIRST_SWITCHES, type SandboxRequest } from '../sandbox/sandbox-request';
import { describeInSandbox, makeWorld, newWorld, write, type World } from '../sandbox/sandbox-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import type { AgentPlace } from './agent-place';
import type { StoredSession } from './agent-store';
import { sandboxedJob, type JobSandboxPorts } from './job-sandbox';
import { buildRunner } from './runner-fixture';
import type { SandboxedJob } from './sandboxed-job';

useGitTestEnvironment();

const PLACE: AgentPlace = { project: '/work/api', role: { role: 'worker', worktree: '/work/api.worktrees/fix' } };
const STORED = { role: 'worker', project: '/work/api', folder: '/work/api.worktrees/fix', switches: FIRST_SWITCHES, protection: null } as unknown as StoredSession;
const JOB = { session: 's1', folder: '/work/api.worktrees/fix', command: 'pnpm test' };

describe('what a job of an agent in the sandbox runs as', () => {
  const base = realPath(newWorld());
  const [worktree, system] = [path.join(base, 'worktree'), path.join(base, 'system')];
  for (const folder of [worktree, system]) {
    write(path.join(folder, 'node'), '');
    chmodSync(path.join(folder, 'node'), 0o755);
  }
  const REQUEST: SandboxRequest = {
    role: 'worker', worktree, gitFolder: null, agentFolders: [worktree], recipe: { folders: [], settings: [], projectSettings: [] }, switches: FIRST_SWITCHES,
    moreFolders: [], appFolders: [], cacheFolder: path.join(base, 'cache'), recordsFolder: path.join(base, 'records'), environment: { SECRET: 'the line' },
  };
  function ports(changes: Partial<JobSandboxPorts> = {}): JobSandboxPorts & { asked: unknown[] } {
    const asked: unknown[] = [];
    return {
      asked, entry: '/app/it\'s/runner-entry.mjs', session: (id) => (id === 's1' ? STORED : undefined), place: () => PLACE,
      sandboxOf: async (_session, setup) => { asked.push(setup.sandbox); return REQUEST; },
      environment: async () => ({ PATH: system, GONE: undefined }), ...changes,
    };
  }

  it('is the runner\'s own program, told in a file that only the person can read', async () => {
    const file = path.join(temporaryFolder('job-'), 'j1.start.json');
    const { command, environment } = await sandboxedJob(ports(), JOB, file);
    expect([command, environment]).toEqual([expect.stringMatching(/^exec .*node' .*runner-entry\.mjs.* --job .*j1\.start\.json/), { PATH: system }]);
    expect(command).not.toContain('pnpm test');
    expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({ sandbox: { environment: { SECRET: 'the line' } }, folder: JOB.folder, command: 'pnpm test' });
    if (process.platform !== 'win32') expect(statSync(file).mode & 0o777).toBe(0o600);
  });

  // A version manager's node reads the folder it runs in, and the agent writes in the job's.
  it('starts outside the agent\'s folder, with no node the agent could have put there', async () => {
    const file = path.join(temporaryFolder('job-'), 'j1.start.json');
    const { folder, command } = await sandboxedJob(ports({ environment: async () => ({ PATH: [worktree, system].join(path.delimiter) }) }), JOB, file);
    expect([folder, command]).toEqual([path.dirname(file), expect.stringContaining(path.join(system, 'node')) as string]);
    await expect(sandboxedJob(ports({ environment: async () => ({ PATH: worktree }) }), JOB, file)).rejects.toThrow('node is not installed');
  });

  it('goes without the sandbox only where the session itself has none', async () => {
    const file = path.join(temporaryFolder('job-'), 'j1.start.json');
    const without = ports({ session: () => ({ ...STORED, protection: { isProtected: false, reason: 'none here' } }) });
    await sandboxedJob(without, JOB, file);
    const within = ports();
    await sandboxedJob(within, JOB, file);
    expect([without.asked, within.asked]).toEqual([[{ ...FIRST_SWITCHES, sandbox: false }], [FIRST_SWITCHES]]);
  });

  it('does not start for a session that is gone, or whose folder is another\'s by now', async () => {
    const file = path.join(temporaryFolder('job-'), 'j1.start.json');
    for (const changes of [
      { session: () => undefined }, { place: () => ({ refused: 'no project' }) }, { place: () => ({ ...PLACE, project: '/work/web' }) },
      { place: () => ({ project: '/work/api', role: { role: 'main' as const, project: '/work/api' } }) }, { sandboxOf: async () => ({ refused: 'no such agent' }) },
    ]) await expect(sandboxedJob(ports(changes), JOB, file)).rejects.toThrow();
    expect(existsSync(file)).toBe(false);
  });
});

let entry = '';
beforeAll(async () => { entry = await buildRunner(); }, 60_000);

function run(world: World, command: string, changes: Partial<SandboxRequest> = {}) {
  const sandbox = world.request('worker', {}, changes);
  mkdirSync(sandbox.recordsFolder, { recursive: true });
  const file = path.join(world.base, 'j1.start.json');
  writeFileSync(file, JSON.stringify({ sandbox, folder: world.worktree, command } satisfies SandboxedJob));
  // As the queue gives each job one: longer than a socket's path can be.
  const longFolder = path.join(world.base, 'a-folder-with-a-long-name-of-its-own-for-one-job');
  mkdirSync(longFolder);
  const job = spawn(process.execPath, [entry, '--job', file], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, HOME: world.home, TMPDIR: longFolder, TMP: longFolder, TEMP: longFolder } });
  let output = '';
  for (const stream of [job.stdout, job.stderr]) stream.on('data', (chunk: Buffer) => { output += chunk.toString(); });
  const ended = new Promise<{ code: number | null; output: string }>((resolve) => { job.on('close', (code) => resolve({ code, output })); });
  return { job, file, ended, said: () => output, records: sandbox.recordsFolder };
}

describeInSandbox('a job of an agent in the sandbox', () => {
  it('runs in its folder and its sandbox, and answers its output and its exit code', async () => {
    const world = makeWorld();
    const { ended, file, records } = run(world, `pwd; echo mine > made.txt; echo out > ${world.otherProject}/README.md; cat ${world.home}/.ssh/id_test; echo "key $?"; seq 200000; exit 3`);
    const { code, output } = await ended;
    expect(code).toBe(3);
    expect(output.startsWith(world.worktree)).toBe(true);
    expect(output.trimEnd().endsWith('200000')).toBe(true);
    expect(output).not.toContain('the key');
    expect(output).toContain('key 1');
    expect([existsSync(path.join(world.worktree, 'made.txt')), readFileSync(path.join(world.otherProject, 'README.md'), 'utf8')]).toEqual([true, 'other\n']);
    // What it was started with has the agent's environment in it.
    expect(existsSync(file)).toBe(false);
    expect(readdirSync(records).filter((name) => name.startsWith('holds-'))).toEqual([]);
  });

  it('only reads for an agent that only reads', async () => {
    const world = makeWorld();
    const { output } = await run(world, 'echo mine > made.txt; echo "wrote $?"', { readOnly: true }).ended;
    expect(output).toContain('wrote 1');
  });

  it('ends with what it started when it is cancelled', async () => {
    const world = makeWorld();
    const { job, ended, said } = run(world, 'echo started; sleep 300');
    await new Promise<void>((resolve) => { job.stdout.on('data', () => { if (said().includes('started')) resolve(); }); });
    job.kill('SIGTERM');
    expect((await ended).code).not.toBe(0);
  });
});

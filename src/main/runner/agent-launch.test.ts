import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { plainProfile } from '../agents/profiles/profile';
import { claude } from '../agents/recipes/claude';
import { FIRST_SWITCHES } from '../sandbox/sandbox-request';
import { prepareLaunch, type LaunchPorts } from './agent-launch';
import type { AgentPlace } from './agent-place';

const WORKER: AgentPlace = { project: '/work/api', role: { role: 'worker', worktree: '/work/api.worktrees/fix' } };
const ports = (changes: Partial<LaunchPorts> = {}): LaunchPorts => ({
  recipes: [claude],
  machine: () => Promise.resolve({
    appFolders: ['/app'], agentFolders: ['/work/api'], packageStores: ['/store'], cacheFolder: '/cache', runnerFolder: '/app/runner',
    environment: { PATH: ['relative', '/bin', '/tools'].join(path.delimiter), HOME: '/home/ann', DASHBOARD_SOCKET: '/tmp/s', ELECTRON_RUN_AS_NODE: '1', GONE: undefined },
  }),
  gitFolder: (project) => Promise.resolve(path.join(project, '.git')),
  isExecutable: (file) => file === path.join('/tools', claude.program),
  scoped: ({ file, args }) => Promise.resolve({ file, args: [...args], unit: null }),
  ...changes,
});

describe('a launch', () => {
  it('turns a recipe and a place into a request for the sandbox', async () => {
    const launch = await prepareLaunch(plainProfile('claude'), WORKER, ports());
    expect(launch).toMatchObject({
      agent: 'claude', project: '/work/api', program: { program: path.join('/tools', claude.program) }, options: claude.options, meta: claude.innerFenceOff,
      sandbox: { role: 'worker', worktree: '/work/api.worktrees/fix', gitFolder: path.join('/work/api', '.git'), readOnly: false, moreFolders: ['/store'], recordsFolder: '/app/runner' },
    });
    if ('refused' in launch) throw new Error(launch.refused);
    const { recipe, environment, cacheFolder } = launch.sandbox;
    expect(recipe.settings.map((one) => one.path)).toContain('~/.claude/settings.json');
    expect(recipe.projectSettings.map((one) => one.path)).toEqual(['.mcp.json', '.claude']);
    expect(recipe.projectSettings[1]).toMatchObject({ reads: expect.arrayContaining(['settings.json', 'settings.local.json', 'AGENTS.md', 'skills', 'agent-memory']) as string[] });
    expect(environment).toMatchObject({ HOME: '/home/ann', ...claude.variables });
    expect(Object.keys(environment).filter((name) => /^(DASHBOARD|ELECTRON)_|GONE/.test(name))).toEqual([]);
    expect(path.basename(cacheFolder)).toMatch(/^api-[0-9a-f]{8}$/);
  });

  it('hands on nothing of a session the app was started from, and keeps the person\'s own', async () => {
    const facts = await ports().machine();
    const environmentWith = async (more: Record<string, string>): Promise<Record<string, string>> => {
      const launch = await prepareLaunch(plainProfile('claude'), WORKER, ports({ machine: () => Promise.resolve({ ...facts, environment: { ...facts.environment, ...more } }) }));
      return 'refused' in launch ? {} : launch.sandbox.environment;
    };
    const own = { CLAUDE_CODE_USE_BEDROCK: '1', CLAUDE_CONFIG_DIR: '/c' };
    expect(await environmentWith(own)).toMatchObject(own);
    const inside = await environmentWith({ ...own, CLAUDECODE: '1', CLAUDE_PID: '9', CLAUDE_CODE_SESSION_ID: 'x' });
    expect(Object.keys(inside).filter((name) => name.startsWith('CLAUDE'))).toEqual(['CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CONFIG_DIR']);
  });

  it('takes the model, the effort, the level and the switches of the profile', async () => {
    const profile = { ...plainProfile('claude'), model: 'haiku', effort: 'low', level: 'ask' as const, sandbox: { pushing: false } };
    expect(await prepareLaunch(profile, WORKER, ports())).toMatchObject({ model: 'haiku', effort: 'low', level: 'ask', sandbox: { switches: { ...FIRST_SWITCHES, pushing: false } } });
  });

  it('closes the project to a reader', async () => {
    expect(await prepareLaunch({ ...plainProfile('claude'), level: 'read-only' }, WORKER, ports())).toMatchObject({ sandbox: { readOnly: true } });
  });

  it('asks for no git folder for the manager', async () => {
    const place: AgentPlace = { project: '/home/ann/.dashboard', role: { role: 'manager', folder: '/home/ann/.dashboard' } };
    expect(await prepareLaunch(plainProfile('claude'), place, ports({ gitFolder: () => Promise.reject(new Error('asked')) }))).toMatchObject({ sandbox: { gitFolder: null } });
  });

  it('says how to install a program that is not there, and which agents it knows', async () => {
    expect(await prepareLaunch(plainProfile('claude'), WORKER, ports({ isExecutable: () => false }))).toEqual({ refused: expect.stringContaining(`npm install -g ${claude.package}`) as string });
    expect(await prepareLaunch(plainProfile('nobody'), WORKER, ports())).toEqual({ refused: 'There is no agent nobody. Known: claude' });
  });
});

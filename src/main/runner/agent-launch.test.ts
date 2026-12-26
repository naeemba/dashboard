import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { plainProfile, type PermissionLevel } from '../agents/profiles/profile';
import { claude } from '../agents/recipes/claude';
import { opencode } from '../agents/recipes/opencode';
import { featuresFor } from '../features/switches';
import { FIRST_SWITCHES, type SandboxSwitches } from '../sandbox/sandbox-request';
import { prepareAsk, prepareLaunch, type LaunchPorts } from './agent-launch';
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
  command: '/build/dashboard-cli-entry.js',
  scoped: ({ file, args }) => Promise.resolve({ file, args: [...args], unit: null }),
  ...changes,
});

describe('an agent asked what it has', () => {
  const asked = (sandbox: Partial<SandboxSwitches> = {}, changes: Partial<LaunchPorts> = {}) => prepareAsk(claude, { model: 'large', sandbox, folder: '/cache/empty' }, ports({ recipes: [claude, opencode], ...changes }));

  it('gets a sandbox in which it writes its own folders and nothing of a project\'s', async () => {
    const ask = await asked();
    expect(ask).toMatchObject({
      name: 'Claude', model: 'large', options: claude.options, meta: claude.innerFenceOff, program: { program: path.join('/tools', claude.program), programArguments: claude.arguments },
      sandbox: { role: 'manager', folder: '/cache/empty', gitFolder: null, readOnly: true, mayGoWithout: true, appFolders: ['/app'], recipe: { folders: claude.folders }, switches: { sandbox: true } },
    });
    if ('refused' in ask) throw new Error(ask.refused);
    expect(Object.keys(ask.sandbox.environment).filter((name) => /^(DASHBOARD|ELECTRON)_/.test(name))).toEqual([]);
  });

  it('may no more than a session of the profile, and stays in the sandbox when that is switched off', async () => {
    expect(await asked({ internet: ['example.com'], localServers: false, sandbox: false }))
      .toMatchObject({ sandbox: { switches: { sandbox: true, internet: ['example.com'], localServers: false } } });
  });

  it('is refused when it is not installed', async () => {
    expect(await asked({}, { isExecutable: () => false })).toEqual({ refused: expect.stringContaining(`Claude has no ${claude.program} on the PATH`) as string });
  });
});

describe('a launch', () => {
  it('turns a recipe and a place into a request for the sandbox', async () => {
    const launch = await prepareLaunch(plainProfile('claude'), WORKER, null, ports());
    expect(launch).toMatchObject({
      agent: 'claude', name: claude.name, signIn: claude.signIn, project: '/work/api', program: { program: path.join('/tools', claude.program) }, options: claude.options, meta: claude.innerFenceOff,
      sandbox: { role: 'worker', worktree: '/work/api.worktrees/fix', gitFolder: path.join('/work/api', '.git'), readOnly: false, moreFolders: ['/store'], recordsFolder: '/app/runner' },
    });
    if ('refused' in launch) throw new Error(launch.refused);
    const { recipe, environment, cacheFolder } = launch.sandbox;
    expect(recipe.settings.map((one) => one.path)).toContain('~/.claude/settings.json');
    expect(recipe.projectSettings.map((one) => one.path)).toEqual(['.mcp.json', '.claude']);
    expect(recipe.projectSettings[1]).toMatchObject({ reads: expect.arrayContaining(['settings.json', 'settings.local.json', 'AGENTS.md', 'skills', 'agent-memory']) as string[] });
    expect(environment).toMatchObject({ HOME: '/home/ann', ...claude.variables });
    // Of the app's own, only what the agent's `dashboard` command reads.
    expect(Object.entries(environment).filter(([name]) => /^(DASHBOARD|ELECTRON)_|GONE/.test(name)))
      .toEqual([['DASHBOARD_FEATURES', featuresFor('/work/api')], ['DASHBOARD_COMMAND', '/build/dashboard-cli-entry.js'], ['DASHBOARD_GUIDES', 'board,sandbox'], ['DASHBOARD_GUIDE_READER', 'worker']]);
    expect(launch.sandbox).toMatchObject({ commands: '/build' });
    expect(launch.sandbox.appAddress).toBeUndefined();
    expect(path.basename(cacheFolder)).toMatch(/^api-[0-9a-f]{8}$/);
  });

  it('closes the project\'s settings of every agent to each, and opens the folders of its own alone', async () => {
    for (const agent of [claude, opencode]) {
      const launch = await prepareLaunch(plainProfile(agent.id), WORKER, null, ports({ recipes: [claude, opencode], isExecutable: () => true }));
      if ('refused' in launch) throw new Error(launch.refused);
      const { folders, settings, projectSettings } = launch.sandbox.recipe;
      expect(projectSettings.map((one) => one.path)).toEqual(['.mcp.json', '.claude', 'opencode.json', 'opencode.jsonc', 'tui.json', 'tui.jsonc', '.opencode', '.opencode/.gitignore']);
      expect(projectSettings.filter((one) => one.kind === 'file' && one.needed).map((one) => one.path)).toEqual(agent === opencode ? ['.opencode/.gitignore'] : []);
      expect(folders).toEqual(agent.folders);
      expect(settings).toEqual(agent.closed.filter((one) => !projectSettings.includes(one)));
    }
  });

  it('gives a session its line to the app, and tells it of the commands that ask on it', async () => {
    const launch = await prepareLaunch(plainProfile('claude'), WORKER, { address: '127.0.0.1:4100', words: '4100 one abc' }, ports());
    if ('refused' in launch) throw new Error(launch.refused);
    expect(launch.sandbox).toMatchObject({ appAddress: '127.0.0.1:4100', environment: { DASHBOARD_LINE: '4100 one abc' } });
    expect(launch.sandbox.environment.DASHBOARD_GUIDES).toMatch(/jobs/);
  });

  it('hands on nothing of a session the app was started from, and keeps the person\'s own', async () => {
    const facts = await ports().machine();
    const environmentWith = async (more: Record<string, string>): Promise<Record<string, string>> => {
      const launch = await prepareLaunch(plainProfile('claude'), WORKER, null, ports({ recipes: [claude, opencode], machine: () => Promise.resolve({ ...facts, environment: { ...facts.environment, ...more } }) }));
      return 'refused' in launch ? {} : launch.sandbox.environment;
    };
    const own = { CLAUDE_CODE_USE_BEDROCK: '1', CLAUDE_CONFIG_DIR: '/c' };
    expect(await environmentWith(own)).toMatchObject(own);
    const inside = await environmentWith({ ...own, CLAUDECODE: '1', CLAUDE_PID: '9', CLAUDE_CODE_SESSION_ID: 'x' });
    expect(Object.keys(inside).filter((name) => name.startsWith('CLAUDE'))).toEqual(['CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CONFIG_DIR']);
    const insideAnother = await environmentWith({ ...own, OPENCODE: '1', OPENCODE_PERMISSION: '{}' });
    expect(Object.keys(insideAnother).filter((name) => name.startsWith('OPENCODE'))).toEqual([]);
  });

  it('takes the model, the effort, the level and the switches of the profile', async () => {
    const profile = { ...plainProfile('claude'), model: 'haiku', effort: 'low', level: 'ask' as const, sandbox: { pushing: false } };
    expect(await prepareLaunch(profile, WORKER, null, ports())).toMatchObject({ model: 'haiku', effort: 'low', level: 'ask', sandbox: { switches: { ...FIRST_SWITCHES, pushing: false } } });
  });

  it('tells the agent its place, and only of what it can do there', async () => {
    const told = async (level: PermissionLevel, pushing: boolean): Promise<string> => {
      const launch = await prepareLaunch({ ...plainProfile('claude'), level, sandbox: { pushing } }, WORKER, null, ports());
      return 'refused' in launch ? launch.refused : launch.instructions.map(({ text }) => text).join('\n');
    };
    expect(await told('go-ahead', true)).toMatch(/You are a worker.*project api\..*\/work\/api\.worktrees\/fix/);
    expect(await told('go-ahead', true)).toContain('`git push` works');
    expect(await told('go-ahead', false)).toContain('Pushing is turned off');
    expect(await told('read-only', true)).toContain('This session only reads');
    expect(await told('read-only', true)).not.toContain('`git push` works');
  });

  it('closes the project to a reader', async () => {
    expect(await prepareLaunch({ ...plainProfile('claude'), level: 'read-only' }, WORKER, null, ports())).toMatchObject({ sandbox: { readOnly: true } });
  });

  it('asks for no git folder for the manager', async () => {
    const place: AgentPlace = { project: '/home/ann/.dashboard', role: { role: 'manager', folder: '/home/ann/.dashboard' } };
    expect(await prepareLaunch(plainProfile('claude'), place, null, ports({ gitFolder: () => Promise.reject(new Error('asked')) }))).toMatchObject({ sandbox: { gitFolder: null } });
  });

  it('says how to install a program that is not there, and which agents it knows', async () => {
    expect(await prepareLaunch(plainProfile('claude'), WORKER, null, ports({ isExecutable: () => false }))).toEqual({ refused: expect.stringContaining(claude.install) as string });
    expect(await prepareLaunch(plainProfile('nobody'), WORKER, null, ports())).toEqual({ refused: 'There is no agent nobody. Known: claude' });
  });
});

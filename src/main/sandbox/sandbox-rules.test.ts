import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIRST_SWITCHES, type SandboxRequest, type SandboxSwitches } from './sandbox-request';
import { DOCKER_OVER_NETWORK, linkNote, LOCAL_SERVERS_THROUGH_PROXY, openedFileNote, sandboxRules, type GitFacts, type SandboxRules } from './sandbox-rules';

const inMain: GitFacts = { top: '/code/project', shared: '/code/project/.git', own: '/code/project/.git', isPointerLink: false, remotes: ['origin'], submodules: [], unseenHooksFolders: [] };
const inWorktree: GitFacts = { ...inMain, top: '/code/one', own: '/code/project/.git/worktrees/one' };

function rulesFor(switches: Partial<SandboxSwitches> = {}, { git = inWorktree, ...more }: Partial<SandboxRequest> & { git?: GitFacts | null } = {}): SandboxRules {
  const request = {
    role: 'worker', worktree: '/code/one',
    recipe: { folders: ['/home/me/.agent'], settings: [{ path: '/home/me/.agent/settings.json', kind: 'file', text: '{}' }], projectSettings: [{ path: '.agent', kind: 'folder' }] },
    switches: { ...FIRST_SWITCHES, ...switches },
    moreFolders: ['/home/me/store'], appFolders: ['/home/me/app'], cacheFolder: '/home/me/cache', recordsFolder: '/home/me/records',
    environment: { PATH: '/bin' }, ...more,
  } as SandboxRequest;
  return sandboxRules(request, { home: '/home/me', userId: 1000, git });
}
// The rules are for a POSIX system; on Windows the same names come out with its separators.
const names = (paths: string[]): string[] => paths.map((name) => name.split(path.sep).join('/'));
const closed = (rules: SandboxRules): string[] => names(rules.closed.map((one) => one.path));
const main = { role: 'main', project: '/code/project', git: inMain } as const;

describe('the paths of a start', () => {
  it('gives a worker the parts of .git a worktree needs', () => {
    const rules = rulesFor();
    expect(names(rules.mayWrite)).toEqual([
      '/code/one', ...['objects', 'refs', 'logs', 'reftable', 'lfs', 'worktrees/one'].map((name) => `/code/project/.git/${name}`),
      '/home/me/store', '/home/me/.agent', '/home/me/cache', '/tmp', '/tmp', '/var/tmp',
    ]);
    expect(closed(rules)).toEqual([
      ...['config.worktree', 'commondir', 'gitdir'].map((name) => `/code/project/.git/worktrees/one/${name}`), '/code/one/.git',
      '/home/me/.agent/settings.json', '/code/one/.agent',
    ]);
  });

  it('leaves a read-only start the agent\'s own folders and nothing of the project', () => {
    const rules = rulesFor({ sharedTemporaryFolder: false }, { readOnly: true });
    expect(names(rules.mayWrite)).toEqual(['/home/me/.agent', '/home/me/cache', '/home/me/cache/tmp']);
  });

  it('shows the conversation the chat goes on from, never to be written', () => {
    const rules = rulesFor({}, { carried: '/home/me/records/carried/one' });
    expect(names(rules.shown)).toContain('/home/me/records/carried/one');
    expect(names(rules.mayWrite)).not.toContain('/home/me/records/carried/one');
  });

  it('shows the app\'s own programs for the agent, first on its path and never to be written', () => {
    const rules = rulesFor({}, { helpers: '/home/me/records/door-1' });
    expect(names(rules.shown)).toContain('/home/me/records/door-1');
    expect(rules.environment.PATH).toBe(['/home/me/records/door-1', '/bin'].join(path.delimiter));
    expect(names(rules.mayWrite)).not.toContain('/home/me/records/door-1');
    expect(rulesFor().environment.PATH).toBe('/bin');
  });

  it('adds the git settings those programs need', () => {
    const { environment } = rulesFor({}, { helperSettings: [['lfs.https://forge.test.standalonetransferagent', 'dashboard']] });
    expect(Object.values(environment)).toEqual(expect.arrayContaining(['lfs.https://forge.test.standalonetransferagent', 'dashboard', 'branch.autoSetupMerge']));
  });

  it('gives main the whole .git but its hooks and settings', () => {
    const rules = rulesFor({}, main);
    expect(names(rules.mayWrite).slice(0, 2)).toEqual(['/code/project', '/code/project/.git']);
    expect(closed(rules).slice(0, -2)).toEqual(['hooks', 'config', 'config.worktree', 'commondir', 'info', 'worktrees'].map((name) => `/code/project/.git/${name}`));
    expect(rules.closed.find((one) => one.path.endsWith('commondir'))?.made).toEqual({ kind: 'file', text: '.' });
  });

  it('closes the file that says where a main checkout\'s git folder is', () => {
    expect(closed(rulesFor({}, { ...main, git: { ...inMain, shared: '/code/git', own: '/code/git' } }))).toContain('/code/project/.git');
    expect(closed(rulesFor({}, main))).not.toContain('/code/project/.git');
  });

  it('leaves a link to the git folder open and says so, as closing it would close the folder', () => {
    const linked = { ...inMain, shared: '/code/git', own: '/code/git', isPointerLink: true };
    const rules = rulesFor({}, { ...main, git: linked });
    expect(closed(rules)).not.toContain('/code/project/.git');
    expect(rules.notes).toEqual([linkNote(path.join('/code/project', '.git'))]);
    expect(rulesFor({ gitSettings: true }, { ...main, git: linked }).notes).toEqual([]);
  });

  it('gives the manager its folder and no repository', () => {
    const rules = rulesFor({}, { role: 'manager', folder: '/home/me/manager', git: null } as Partial<SandboxRequest> & { git: null });
    expect(names(rules.mayWrite)).toEqual(['/home/me/manager', '/home/me/store', '/home/me/.agent', '/home/me/cache', '/tmp', '/tmp', '/var/tmp']);
    expect(closed(rules)).toEqual(['/home/me/.agent/settings.json', '/home/me/manager/.agent']);
  });

  it('hands on what the agent reads in a folder of settings', () => {
    const recipe = { folders: [], settings: [], projectSettings: [{ path: '.agent', kind: 'folder' as const, reads: ['settings.json'] }] };
    expect(rulesFor({}, { recipe }).closed.map((one) => one.made)).toContainEqual(expect.objectContaining({ kind: 'folder', reads: ['settings.json'] }));
  });

  it('names the file an agent writes itself in each folder up to the repository\'s top that it only reads', () => {
    const recipe = { folders: [], settings: [], projectSettings: [{ path: '.agent/.gitignore', kind: 'file' as const, text: '', needed: 'in-folder' as const }, { path: '.agent.json', kind: 'file' as const, text: '' }] };
    const needed = (more: Parameters<typeof rulesFor>[1]): string[] => names(rulesFor({}, { recipe, ...more }).needed.map((one) => one.path));
    const nested = { ...main, project: '/code/project/packages/x' };
    const above = ['/code/project/packages/.agent/.gitignore', '/code/project/.agent/.gitignore'];
    expect(needed(main)).toEqual([]);
    expect(needed(nested)).toEqual(above);
    expect(needed({ ...nested, readOnly: true })).toEqual(['/code/project/packages/x/.agent/.gitignore', ...above]);
    // OpenCode goes on to the root where there is no repository.
    expect(needed({ ...main, git: null })).toEqual(['/code/.agent/.gitignore', '/.agent/.gitignore']);
    // The home folder is only read by every start.
    const settings = [{ path: '/home/me/.config/agent/.gitignore', kind: 'file' as const, text: '', needed: 'always' as const }, { path: '/home/me/.agent.json', kind: 'file' as const, text: '' }];
    expect(names(rulesFor({}, { ...main, recipe: { ...recipe, settings } }).needed.map((one) => one.path))).toEqual(['/home/me/.config/agent/.gitignore']);
  });

  it('names the closed folders of settings, and none where the switch opens them', () => {
    expect(names(rulesFor().settingsFolders.map((one) => one.path))).toEqual(['/code/one/.agent']);
    expect(rulesFor({ agentSettings: true }).settingsFolders).toEqual([]);
  });

  it('names the settings to look for below the project\'s folder, and none where the agent may write them all or nothing', () => {
    const settings = [{ path: '.agent', kind: 'folder' as const }, { path: '.agent.json', kind: 'file' as const, text: '' }];
    const recipe = { folders: [], settings: [], projectSettings: [...settings, { path: '.agent/.gitignore', kind: 'file' as const, text: '' }] };
    expect(rulesFor({}, { ...main, recipe }).settingsBelow).toEqual({ folder: main.project, settings });
    expect(rulesFor({ agentSettings: true }, { ...main, recipe }).settingsBelow).toBeNull();
    expect(rulesFor({}, { ...main, recipe, readOnly: true }).settingsBelow).toBeNull();
  });

  it('closes the hooks folder git does not show', () => {
    expect(closed(rulesFor({}, { git: { ...inWorktree, unseenHooksFolders: ['/code/one/.husky/_'] } }))).toContain('/code/one/.husky/_');
    expect(closed(rulesFor({ gitSettings: true }, { git: { ...inWorktree, unseenHooksFolders: ['/code/one/.husky/_'] } }))).not.toContain('/code/one/.husky/_');
  });

  it('closes submodules by the file that says where their settings are, or their empty folder', () => {
    const submodules = [{ path: '/code/one/in', checkedOut: true }, { path: '/code/one/out', checkedOut: false }];
    const files = ['/code/project/.git/worktrees/one/modules', '/code/one/in/.git', '/code/one/out'];
    expect(closed(rulesFor({ submoduleCommits: false }, { git: { ...inWorktree, submodules } }))).toEqual(expect.arrayContaining(files));
    expect(closed(rulesFor({ submoduleCommits: false, gitSettings: true }, { git: { ...inWorktree, submodules } }))).toEqual(expect.arrayContaining(['/code/project/.git/modules', ...files]));
    expect(closed(rulesFor({}, { git: { ...inWorktree, submodules } }))).not.toEqual(expect.arrayContaining(['/code/one/in/.git']));
  });

  it('opens an agent\'s settings by name only outside its folder, and says what that does not give', () => {
    const settings = ['/home/me/.agent/settings.json', '/home/me/.agent.json'].map((name) => ({ path: name, kind: 'file' as const, text: '{}' }));
    const recipe = { folders: ['/home/me/.agent'], settings, projectSettings: [] };
    const rules = rulesFor({ agentSettings: true }, { recipe });
    expect(names(rules.mayWrite)).toContain('/home/me/.agent.json');
    // Opened by itself, a file cannot be replaced.
    expect(names(rules.mayWrite)).not.toContain('/home/me/.agent/settings.json');
    expect(rules.opened).toMatchObject([{ path: '/home/me/.agent.json', made: { kind: 'file', text: '{}' } }]);
    expect(rules.notes).toEqual([openedFileNote('/home/me/.agent.json')]);
    expect(closed(rules)).not.toContain('/home/me/.agent/settings.json');
    expect(rulesFor({}, { recipe })).toMatchObject({ opened: [], notes: [] });
  });
});

describe('what a start hides', () => {
  const environment = { PATH: '/bin', SSH_AUTH_SOCK: '/tmp/ssh/agent', GH_TOKEN: 'a', AWS_SECRET_ACCESS_KEY: 'b', DOCKER_HOST: 'unix:///home/me/docker.sock' };

  it('hides the app, the session bus, the keys and Docker at first', () => {
    const rules = rulesFor({}, { environment });
    expect(names(rules.hidden)).toEqual(expect.arrayContaining(['/home/me/app', '/home/me/records', '/run/user/1000', '/home/me/.ssh', '/home/me/.aws', '/tmp/ssh/agent', '/run/docker.sock', '/home/me/docker.sock']));
    expect(rules.hidden).not.toContain('/tmp');
    expect(Object.keys(rules.environment)).not.toEqual(expect.arrayContaining([expect.stringMatching(/^(SSH_AUTH_SOCK|GH_TOKEN|AWS_SECRET_ACCESS_KEY|DOCKER_HOST)$/)]));
  });

  it('shows what a switch opens, inside a hidden folder too', () => {
    const rules = rulesFor({ docker: true, readableKeys: true }, { environment });
    expect(names(rules.shown)).toEqual(expect.arrayContaining(['/run/user/1000/docker.sock', '/home/me/docker.sock', '/tmp/ssh/agent', '/run/user/1000/gnupg']));
    expect(names(rules.hidden)).toEqual(['/home/me/app', '/home/me/records', '/run/user/1000']);
    expect(rules.environment).toMatchObject(environment);
  });

  it('keeps what a push signs in with hidden while pushing is off', () => {
    const rules = rulesFor({ pushing: false, readableKeys: true }, { environment });
    expect(names(rules.hidden)).toEqual(expect.arrayContaining(['/home/me/.ssh', '/home/me/.netrc', '/tmp/ssh/agent']));
    expect(names(rules.hidden)).not.toContain('/home/me/.aws');
    expect(names(rules.shown)).not.toContain('/run/user/1000/gnupg');
    expect(rules.environment).toMatchObject({ AWS_SECRET_ACCESS_KEY: 'b' });
    expect(rules.environment).not.toHaveProperty('GH_TOKEN');
  });

  it('says that Docker over the network stays in reach', () => {
    const overNetwork = { environment: { DOCKER_HOST: 'tcp://127.0.0.1:2375' } };
    expect(rulesFor({}, overNetwork).notes).toEqual([DOCKER_OVER_NETWORK]);
    expect(rulesFor({ docker: true }, overNetwork).notes).toEqual([]);
    expect(rulesFor({}, { environment }).notes).toEqual([]);
  });

  it('finds the keys where the person moved their config folder', () => {
    expect(names(rulesFor({}, { environment: { XDG_CONFIG_HOME: '/home/me/elsewhere' } }).hidden)).toEqual(expect.arrayContaining(['/home/me/elsewhere/gh', '/home/me/elsewhere/glab-cli', '/home/me/elsewhere/gcloud']));
  });

  it('finds the sign-ins that stay in ~/.config when the person moved their config folder, and glab\'s on a Mac', () => {
    expect(names(rulesFor({}, { environment: { XDG_CONFIG_HOME: '/home/me/elsewhere' } }).hidden))
      .toEqual(expect.arrayContaining(['/home/me/.config/glab-cli', '/home/me/.config/gcloud', '/home/me/Library/Application Support/glab-cli']));
  });

  it('finds the sign-in of gh and glab in the folder the person named for it, beside the usual one', () => {
    const usual = ['/home/me/.config/gh', '/home/me/.config/glab-cli'];
    const named = { environment: { GH_CONFIG_DIR: '/home/me/.gh-work', GLAB_CONFIG_DIR: '/home/me/.glab' } };
    expect(names(rulesFor({}, named).hidden)).toEqual(expect.arrayContaining([...usual, '/home/me/.gh-work', '/home/me/.glab']));
    expect(names(rulesFor({ pushing: false, readableKeys: true }, named).hidden)).toEqual(expect.arrayContaining(['/home/me/.gh-work', '/home/me/.glab']));
    expect(names(rulesFor({ readableKeys: true }, named).hidden)).not.toContain('/home/me/.glab');
    // Both programs take an empty one for none.
    expect(rulesFor({}, { environment: { GH_CONFIG_DIR: '', GLAB_CONFIG_DIR: '' } }).hidden).toEqual(rulesFor().hidden);
    expect(rulesFor({}, { environment: { GH_CONFIG_DIR: '.', GLAB_CONFIG_DIR: '.glab' } }).hidden).toEqual(rulesFor().hidden);
  });

  it('finds the cloud, cluster and GPG keys where a variable names them, beside the usual places', () => {
    const named = { environment: {
      AWS_SHARED_CREDENTIALS_FILE: '~/work/aws-keys', AWS_CONFIG_FILE: '/home/me/work/aws', AZURE_CONFIG_DIR: '/home/me/work/azure',
      KUBECONFIG: ['/home/me/work/one.yaml', '', 'here.yaml', '/home/me/work/two.yaml'].join(path.delimiter),
      DOCKER_CONFIG: '/home/me/work/docker', GNUPGHOME: '/home/me/work/gpg', PASSWORD_STORE_DIR: '/home/me/work/passwords', CLOUDSDK_CONFIG: '/home/me/work/gcloud',
      GOOGLE_APPLICATION_CREDENTIALS: '/home/me/work/google.json',
    } };
    const places = ['aws-keys', 'aws', 'azure', 'one.yaml', 'two.yaml', 'docker/config.json', 'gpg', 'passwords', 'gcloud', 'google.json'].map((name) => `/home/me/work/${name}`);
    const usual = names(rulesFor().hidden);
    expect(names(rulesFor({}, named).hidden).sort()).toEqual([...usual, ...places].sort());
    expect(rulesFor({ readableKeys: true }, named).hidden).toEqual(rulesFor({ readableKeys: true }).hidden);
    const empty = Object.fromEntries(Object.keys(named.environment).map((name) => [name, '']));
    expect(rulesFor({}, { environment: empty }).hidden).toEqual(rulesFor().hidden);
  });

  it('gives a program temporary files of its own with /tmp closed', () => {
    const rules = rulesFor({ sharedTemporaryFolder: false });
    expect(names([rules.environment.TMPDIR, rules.environment.TMP, rules.environment.TEMP])).toEqual(Array(3).fill('/home/me/cache/tmp'));
    expect(rules.hidden).toEqual(expect.arrayContaining(['/tmp', '/var/tmp']));
    expect(rules.mayWrite).not.toContain('/tmp');
    expect(rulesFor({}, { environment: { TMPDIR: '/elsewhere' } }).mayWrite).toContain('/elsewhere');
  });
});

describe('the hosts of a start', () => {
  it('uses the machine\'s network only while both it and the internet are open', () => {
    expect(rulesFor().network).toEqual({ kind: 'machine' });
    expect(rulesFor({ localServers: false }, { appAddress: '127.0.0.1:4000' }).network).toEqual({ kind: 'proxy', hosts: 'any', localServers: false, appAddress: '127.0.0.1:4000' });
    expect(rulesFor({ localServers: false, internet: ['example.com'] }).network).toEqual({ kind: 'proxy', hosts: ['example.com'], localServers: false });
    expect(rulesFor({ internet: ['example.com'] })).toMatchObject({
      network: { kind: 'proxy', hosts: ['example.com'], localServers: true },
      notes: [LOCAL_SERVERS_THROUGH_PROXY],
    });
  });

  it('makes Node\'s fetch use the proxy where there is one', () => {
    expect(rulesFor({ localServers: false }).environment.NODE_USE_ENV_PROXY).toBe('1');
    expect(rulesFor().environment).not.toHaveProperty('NODE_USE_ENV_PROXY');
  });
});

describe('the git settings of a start', () => {
  const settings = ({ environment }: SandboxRules): string[] =>
    Array.from({ length: Number(environment.GIT_CONFIG_COUNT ?? 0) }, (_, index) => `${environment[`GIT_CONFIG_KEY_${index}`]}=${environment[`GIT_CONFIG_VALUE_${index}`]}`);

  it('turns off what fails with the settings closed or the keys hidden', () => {
    expect(settings(rulesFor())).toEqual(['branch.autoSetupMerge=false', 'fetch.prune=false', 'remote.origin.prune=false', 'commit.gpgSign=false', 'tag.gpgSign=false', 'push.followTags=false', 'push.gpgSign=false', 'push.default=current']);
    expect(settings(rulesFor({}, main))).toEqual(['branch.autoSetupMerge=false', 'commit.gpgSign=false', 'tag.gpgSign=false']);
    expect(settings(rulesFor({ gitSettings: true, readableKeys: true }))).toEqual(['push.followTags=false', 'push.gpgSign=false', 'push.default=current']);
    expect(settings(rulesFor({ gitSettings: true, readableKeys: true }, main))).toEqual([]);
    expect(settings(rulesFor({ gitSettings: true, readableKeys: true, pushing: false }))).toEqual([
      'commit.gpgSign=false', 'tag.gpgSign=false', 'url.pushing-is-off::.pushInsteadOf=', 'remote.origin.pushurl=', 'remote.origin.pushurl=pushing-is-off::',
    ]);
  });

  it('adds them after the ones the caller passes', () => {
    const environment = { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'user.name', GIT_CONFIG_VALUE_0: 'Me' };
    expect(settings(rulesFor({ gitSettings: true }, { environment }))).toEqual(['user.name=Me', 'commit.gpgSign=false', 'tag.gpgSign=false', 'push.followTags=false', 'push.gpgSign=false', 'push.default=current']);
  });
});

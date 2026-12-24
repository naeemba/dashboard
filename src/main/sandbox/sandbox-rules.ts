import path from 'node:path';
import { cacheHome, cacheHomeAt, configHome } from '../app/config-home';
import { wholePath } from '../app/whole-path';
import { workingFolder, type SandboxRequest, type SettingsPath } from './sandbox-request';

// The lists of paths and hosts for one start, worked out from the request and what is on the disk, and
// nothing else: no read, no write. Why each path is on its list is in docs/sandbox/README.md.

// What git keeps where, read by git-facts.ts.
export type GitFacts = {
  // The working tree's top folder.
  top: string;
  // The repository's `.git`, shared by every worktree.
  shared: string;
  // This worktree's folder in `<shared>/worktrees`, or `shared` itself in the main checkout.
  own: string;
  remotes: string[];
  submodules: { path: string; checkedOut: boolean }[];
  // The folder core.hooksPath names, when git would not show a hook changed there.
  // Two when it is reached through a link: as it is named, and where it really is.
  unseenHooksFolders: string[];
};

export type MachineFacts = {
  home: string;
  userId: number;
  git: GitFacts | null;
};

// A path the program may read and not write. A missing one is made first: the library's stand-in for a
// missing path is a device file, which an agent refuses to read and a killed app leaves behind. One
// with no `made` is known to be there.
export type ClosedPath = { path: string; made?: { kind: 'folder' } | { kind: 'file'; text: string } };

export type NetworkRules =
  // The machine's own network: no list of hosts can be held, and every program works.
  | { kind: 'machine' }
  // A network of its own whose only way out is a proxy that asks these rules. `localServers` is about
  // this machine and its containers, under whatever name.
  | { kind: 'proxy'; hosts: 'any' | string[]; localServers: boolean; appAddress?: string };

export type SandboxRules = {
  mayWrite: string[];
  // Those of them a first start does not find yet: a path that is not there cannot be opened.
  foldersToMake: string[];
  closed: ClosedPath[];
  hidden: string[];
  // Sockets inside a hidden folder that a switch opens again.
  shown: string[];
  network: NetworkRules;
  environment: Record<string, string>;
  temporaryFolder: string;
  // What the switches ask for and this start does not hold, in sentences for the person.
  notes: string[];
};

// What a push signs in with. Hidden with pushing off even when the person's keys are readable: a git
// setting alone is one flag away from being ignored.
function pushKeys(home: string, environment: Record<string, string>): string[] {
  return [
    ...['.ssh', '.git-credentials', '.netrc', '.git-credential-cache', '.local/share/keyrings', '.local/share/kwalletd', 'Library/Keychains'].map((name) => path.join(home, name)),
    ...['gh', 'glab-cli', 'git/credentials'].map((name) => path.join(configHome(environment, home), name)),
    // git's own credential cache answers with the password over a socket.
    path.join(cacheHome(environment, home), 'git/credential'),
  ];
}
function otherKeys(home: string, environment: Record<string, string>): string[] {
  return [
    ...['.gnupg', '.aws', '.azure', '.kube', '.docker/config.json', '.password-store'].map((name) => path.join(home, name)),
    path.join(configHome(environment, home), 'gcloud'),
  ];
}
const PUSH_VARIABLES = ['SSH_AUTH_SOCK', 'SSH_AGENT_PID', 'GH_TOKEN', 'GITHUB_TOKEN', 'GH_ENTERPRISE_TOKEN', 'GITHUB_ENTERPRISE_TOKEN', 'GITLAB_TOKEN'];
const OTHER_VARIABLES = ['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN', 'NPM_TOKEN', 'NODE_AUTH_TOKEN'];

const TEMPORARY_FOLDERS = ['/tmp', '/var/tmp'];

export const LOCAL_SERVERS_THROUGH_PROXY =
  'The internet is limited to a list of sites, so servers on this machine are reached only by programs that use the sandbox\'s proxy for them, and your browser does not reach a server the agent starts.';

function gitRules(git: GitFacts, { gitSettings, submoduleCommits }: SandboxRequest['switches']): Pick<SandboxRules, 'mayWrite' | 'closed'> {
  const { shared, own, top } = git;
  const isWorktree = own !== shared;
  const folder = (...parts: string[]): ClosedPath => ({ path: path.join(...parts), made: { kind: 'folder' } });
  const file = (text: string, ...parts: string[]): ClosedPath => ({ path: path.join(...parts), made: { kind: 'file', text } });
  const submodules = submoduleCommits ? [] : [
    folder(own, 'modules'),
    // A checked out one's `.git` says where its settings are. In one that is not, an empty `.git` stops
    // every git command, so its empty folder is closed instead.
    ...git.submodules.map((module) => ({ path: module.checkedOut ? path.join(module.path, '.git') : module.path })),
  ];
  if (gitSettings) return { mayWrite: [shared], closed: submoduleCommits ? [] : [folder(shared, 'modules'), ...submodules] };
  if (isWorktree) {
    // Only the parts a worktree needs, so what is added to `.git` later is closed without being named.
    return {
      mayWrite: [...['objects', 'refs', 'logs', 'reftable', 'lfs'].map((name) => path.join(shared, name)), own],
      closed: [file('', own, 'config.worktree'), { path: path.join(own, 'commondir') }, { path: path.join(own, 'gitdir') }, { path: path.join(top, '.git') }, ...submodules],
    };
  }
  return {
    mayWrite: [shared],
    closed: [
      folder(shared, 'hooks'), file('', shared, 'config'), file('', shared, 'config.worktree'),
      // `.` is what git takes a missing one to mean; an empty one stops it.
      file('.', shared, 'commondir'),
      folder(shared, 'info'), folder(shared, 'worktrees'), ...submodules,
    ],
  };
}

// The settings git reads from the environment, which wins over every file. Added to any the caller
// already passes that way.
function gitEnvironment(git: GitFacts | null, { switches, environment }: SandboxRequest): Record<string, string> {
  const settings: [string, string][] = [];
  if (git !== null && !switches.gitSettings) {
    // It writes the closed config, and `git switch -c <name> origin/<base>` then stays on the old branch.
    settings.push(['branch.autoSetupMerge', 'false']);
    // Pruning rewrites packed-refs, which a worktree may not, and `git fetch` then fails.
    if (git.own !== git.shared) settings.push(['fetch.prune', 'false'], ...git.remotes.map((name): [string, string] => [`remote.${name}.prune`, 'false']));
  }
  // The key a signature needs is hidden, and every commit would fail for it.
  if (!switches.readableKeys) settings.push(['commit.gpgSign', 'false'], ['tag.gpgSign', 'false']);
  // Every push address gets a protocol git does not have, so the refusal names the reason.
  if (!switches.pushing) settings.push(['url.pushing-is-off::.pushInsteadOf', '']);
  if (settings.length === 0) return {};
  const before = Number(environment.GIT_CONFIG_COUNT ?? 0) || 0;
  return Object.fromEntries([
    ['GIT_CONFIG_COUNT', String(before + settings.length)],
    ...settings.flatMap(([key, value], index) => [[`GIT_CONFIG_KEY_${before + index}`, key], [`GIT_CONFIG_VALUE_${before + index}`, value]]),
  ]) as Record<string, string>;
}

function networkRules({ switches, appAddress }: SandboxRequest): NetworkRules {
  if (switches.internet === 'open' && switches.localServers) return { kind: 'machine' };
  return {
    kind: 'proxy',
    hosts: switches.internet === 'open' ? 'any' : switches.internet,
    localServers: switches.localServers,
    ...(appAddress === undefined ? {} : { appAddress }),
  };
}

// The path of a `unix://` address.
function socketPath(address: string | undefined): string[] {
  return address?.startsWith('unix://') ? [address.slice('unix://'.length)] : [];
}

function dockerSockets(home: string, runtimeFolder: string, environment: Record<string, string>): string[] {
  return [
    '/run/docker.sock', '/var/run/docker.sock', path.join(home, '.docker/run/docker.sock'), path.join(home, '.docker/desktop/docker.sock'),
    path.join(runtimeFolder, 'docker.sock'), path.join(runtimeFolder, 'podman/podman.sock'), ...socketPath(environment.DOCKER_HOST),
  ];
}

export function sandboxRules(request: SandboxRequest, { home, userId, git }: MachineFacts): SandboxRules {
  const { recipe, switches, environment, cacheFolder } = request;
  const folder = workingFolder(request);
  const whole = (name: string): string => wholePath(name, home) ?? name;
  const closedSettings = (settings: SettingsPath[], place: (name: string) => string): ClosedPath[] =>
    settings.map((one) => ({ path: place(one.path), made: one }));
  const ofGit = git === null ? { mayWrite: [], closed: [] } : gitRules(git, switches);
  const runtimeFolder = `/run/user/${userId}`;
  const docker = dockerSockets(home, runtimeFolder, environment);
  const network = networkRules(request);

  const hidesPushKeys = !switches.readableKeys || !switches.pushing;
  const keyAgent = environment.SSH_AUTH_SOCK === undefined ? [] : [environment.SSH_AUTH_SOCK];
  const droppedVariables = new Set([
    ...(hidesPushKeys ? PUSH_VARIABLES : []),
    ...(switches.readableKeys ? [] : OTHER_VARIABLES),
    ...(switches.docker ? [] : ['DOCKER_HOST']),
  ]);
  const temporaryFolder = switches.sharedTemporaryFolder ? environment.TMPDIR ?? '/tmp' : path.join(cacheFolder, 'tmp');
  const foldersToMake = [...recipe.folders.map(whole), cacheFolder, temporaryFolder];

  const mayWrite = [
    folder, ...ofGit.mayWrite, ...request.moreFolders, ...foldersToMake,
    ...(switches.sharedTemporaryFolder ? TEMPORARY_FOLDERS : []),
    ...(switches.agentSettings ? recipe.settings.map((one) => whole(one.path)) : []),
  ];

  return {
    mayWrite,
    foldersToMake,
    closed: [
      ...ofGit.closed,
      ...(switches.gitSettings ? [] : (git?.unseenHooksFolders ?? []).map((name): ClosedPath => ({ path: name, made: { kind: 'folder' } }))),
      ...(switches.agentSettings ? [] : [
        ...closedSettings(recipe.settings, whole),
        ...closedSettings(recipe.projectSettings, (name) => path.join(folder, name)),
      ]),
    ],
    hidden: [
      ...request.appFolders, request.recordsFolder,
      // The desktop's session bus is here, and through it the service manager starts a program outside.
      runtimeFolder,
      ...(hidesPushKeys ? [...pushKeys(home, environment), ...keyAgent] : []),
      ...(switches.readableKeys ? [] : otherKeys(home, environment)),
      ...(switches.docker ? [] : docker),
      ...(switches.sharedTemporaryFolder ? [] : TEMPORARY_FOLDERS),
    ],
    shown: [...(switches.docker ? docker : []), ...(hidesPushKeys ? [] : keyAgent)],
    network,
    environment: {
      ...Object.fromEntries(Object.entries(environment).filter(([name]) => !droppedVariables.has(name))),
      ...gitEnvironment(git, request),
      TMPDIR: temporaryFolder,
      ...cacheHomeAt(cacheFolder),
      // corepack keeps the package managers it fetched in the cache folder, which just moved.
      COREPACK_HOME: environment.COREPACK_HOME ?? path.join(cacheHome(environment, home), 'node/corepack'),
      // Node's own fetch ignores a proxy without it (Node 22.21, 24.0).
      ...(network.kind === 'proxy' ? { NODE_USE_ENV_PROXY: '1' } : {}),
    },
    temporaryFolder,
    notes: network.kind === 'proxy' && switches.localServers ? [LOCAL_SERVERS_THROUGH_PROXY] : [],
  };
}

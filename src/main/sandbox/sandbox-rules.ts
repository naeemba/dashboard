import path from 'node:path';
import { cacheHome, cacheHomeAt, configHome } from '../app/config-home';
import { wholePath } from '../app/whole-path';
import { temporaryEnvironment } from '../command/pane-temporary';
import { isInside } from '../panes/shell-directory';
import { workingFolder, type SandboxRequest, type SettingsKind, type SettingsPath } from './sandbox-request';

// The lists of paths and hosts for one start, worked out from the request (its folders already named by
// where they really are, real-request.ts) and what is on the disk, and nothing else: no read, no write.
// Why each path is on its list is in docs/sandbox/README.md.

// What git keeps where, read by git-facts.ts.
export type GitFacts = {
  // The working tree's top folder.
  top: string;
  // The repository's `.git`, shared by every worktree.
  shared: string;
  // This worktree's folder in `<shared>/worktrees`, or `shared` itself in the main checkout.
  own: string;
  // The working tree's `.git` is a link, which no mount holds in place.
  isPointerLink: boolean;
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
// with no `made` is known to be there. `reads` is the recipe's (SettingsPath).
export type ClosedPath = { path: string; made?: SettingsKind };
// Settings by their names, which count in every folder below this one.
export type SettingsBelow = { folder: string; settings: SettingsPath[] };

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
  // Links the switches close too, but that no mount can: closing one would close where it leads. The look
  // after a turn puts them back.
  closedLinks: ClosedPath[];
  // The closed folders an agent reads settings in: a link in one can lead to what the program may write.
  settingsFolders: ClosedPath[];
  // The project's settings by name, for the folders below its own. Null where the agent may write them all, or
  // nothing there.
  settingsBelow: SettingsBelow | null;
  // Settings a switch opens where no open folder holds them. A missing one is made first: it could not be
  // opened otherwise.
  opened: ClosedPath[];
  // Files the agent would write by itself where it only reads: in a project that is only read, in the folders
  // above any project, and in the home folder. Made whatever the switches say.
  needed: ClosedPath[];
  hidden: string[];
  // Sockets inside a hidden folder that a switch opens again.
  shown: string[];
  network: NetworkRules;
  environment: Record<string, string>;
  temporaryFolder: string;
  // What the switches ask for and this start does not hold, in sentences for the person.
  notes: string[];
};

const hidesPushKeys = (switches: SandboxRequest['switches']): boolean => !switches.readableKeys || !switches.pushing;

// The places variables name for keys. Hidden beside the usual ones, not in their stead: an older sign-in can
// still be there. `~` counts, as the AWS programs read it themselves. A relative one is another place for each
// command, so no one place could be hidden for it.
const named = (home: string, ...places: (string | undefined)[]): string[] => places.flatMap((place) => wholePath(place ?? '', home) ?? []);

// What a push signs in with. Hidden with pushing off even when the person's keys are readable: a git
// setting alone is one flag away from being ignored.
function pushKeys(home: string, environment: Record<string, string>): string[] {
  return [
    ...['.ssh', '.git-credentials', '.netrc', '.git-credential-cache', '.local/share/keyrings', '.local/share/kwalletd', 'Library/Keychains'].map((name) => path.join(home, name)),
    ...['gh', 'glab-cli', 'git/credentials'].map((name) => path.join(configHome(environment, home), name)),
    // glab looks in ~/.config before XDG_CONFIG_HOME, and on a Mac its own default is the second.
    path.join(configHome({}, home), 'glab-cli'), path.join(home, 'Library/Application Support/glab-cli'),
    ...named(home, environment.GH_CONFIG_DIR, environment.GLAB_CONFIG_DIR),
    // git's own credential cache answers with the password over a socket.
    path.join(cacheHome(environment, home), 'git/credential'),
  ];
}
function otherKeys(home: string, environment: Record<string, string>): string[] {
  return [
    ...['.gnupg', '.aws', '.azure', '.kube', '.docker/config.json', '.password-store'].map((name) => path.join(home, name)),
    // gcloud does not read XDG_CONFIG_HOME, but a person who moved their config folder may point CLOUDSDK_CONFIG into it,
    // in a shell this environment is not from.
    path.join(configHome({}, home), 'gcloud'), path.join(configHome(environment, home), 'gcloud'),
    ...named(
      home, environment.AWS_SHARED_CREDENTIALS_FILE, environment.AWS_CONFIG_FILE, environment.AZURE_CONFIG_DIR, environment.GNUPGHOME,
      environment.PASSWORD_STORE_DIR, environment.CLOUDSDK_CONFIG, environment.GOOGLE_APPLICATION_CREDENTIALS, ...(environment.KUBECONFIG ?? '').split(path.delimiter),
      // Only the file with the sign-ins, as in ~/.docker: docker's own plugins are beside it.
      environment.DOCKER_CONFIG && path.join(environment.DOCKER_CONFIG, 'config.json'),
    ),
  ];
}
// Every place of the person's keys, whatever the switches say.
export const keyPlaces = (home: string, environment: Record<string, string>): string[] => [...pushKeys(home, environment), ...otherKeys(home, environment)];
export const GITLAB_SIGN_IN = ['GITLAB_TOKEN', 'GITLAB_ACCESS_TOKEN', 'OAUTH_TOKEN'];
const PUSH_VARIABLES = ['SSH_AUTH_SOCK', 'SSH_AGENT_PID', 'GH_TOKEN', 'GITHUB_TOKEN', 'GH_ENTERPRISE_TOKEN', 'GITHUB_ENTERPRISE_TOKEN', ...GITLAB_SIGN_IN];
const OTHER_VARIABLES = ['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN', 'NPM_TOKEN', 'NODE_AUTH_TOKEN'];
// The ones the program gets of those it would start with unprotected.
export function agentVariables(environment: Record<string, string>, switches: SandboxRequest['switches']): Record<string, string> {
  const dropped = new Set([
    ...(hidesPushKeys(switches) ? PUSH_VARIABLES : []),
    ...(switches.readableKeys ? [] : OTHER_VARIABLES),
    ...(switches.docker ? [] : ['DOCKER_HOST']),
  ]);
  return Object.fromEntries(Object.entries(environment).filter(([name]) => !dropped.has(name)));
}

export const TEMPORARY_FOLDERS = ['/tmp', '/var/tmp'];

export const LOCAL_SERVERS_THROUGH_PROXY =
  'The internet is limited to a list of sites, so servers on this machine are reached only by programs that use the sandbox\'s proxy for them, and your browser does not reach a server the agent starts.';

export const DOCKER_OVER_NETWORK =
  'Docker is reached over the network here (DOCKER_HOST), which the Docker switch does not close: an agent that the other switches let reach it can start a container.';
export const linkNote = (link: string): string => `${link} is a link, which the sandbox cannot hold in place: the agent can put a file of its own there.`;
export const openedFileNote = (file: string): string =>
  `${file} is outside the agent's folder: the agent can write in it, and cannot replace it with a new file, which is how many programs save.`;

function gitRules(git: GitFacts, { gitSettings, submoduleCommits }: SandboxRequest['switches']): Pick<SandboxRules, 'mayWrite' | 'closed'> {
  const { shared, own, top } = git;
  const pointer = path.join(top, '.git');
  const isWorktree = own !== shared;
  // Closing a link closes where it leads, which is the git folder itself.
  const closedPointer = git.isPointerLink || pointer === path.normalize(shared) ? [] : [{ path: pointer }];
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
      closed: [file('', own, 'config.worktree'), { path: path.join(own, 'commondir') }, { path: path.join(own, 'gitdir') }, ...closedPointer, ...submodules],
    };
  }
  return {
    mayWrite: [shared],
    closed: [
      folder(shared, 'hooks'), file('', shared, 'config'), file('', shared, 'config.worktree'),
      // `.` is what git takes a missing one to mean; an empty one stops it.
      file('.', shared, 'commondir'),
      folder(shared, 'info'), folder(shared, 'worktrees'),
      // A file where the git folder is elsewhere: it could name a copy with hooks of the agent's own.
      ...closedPointer, ...submodules,
    ],
  };
}

// The settings git reads from the environment, which wins over every file. Added to any the caller
// already passes that way.
function gitEnvironment(git: GitFacts | null, { role, switches, environment, helperSettings = [] }: SandboxRequest): Record<string, string> {
  const settings: [string, string][] = [...helperSettings];
  if (git !== null && !switches.gitSettings) {
    // It writes the closed config, and `git switch -c <name> origin/<base>` then stays on the old branch.
    settings.push(['branch.autoSetupMerge', 'false']);
    // Pruning rewrites packed-refs, which a worktree may not, and `git fetch` then fails.
    if (git.own !== git.shared) settings.push(['fetch.prune', 'false'], ...git.remotes.map((name): [string, string] => [`remote.${name}.prune`, 'false']));
  }
  // The key a signature needs is hidden, and every commit would fail for it.
  if (hidesPushKeys(switches)) settings.push(['commit.gpgSign', 'false'], ['tag.gpgSign', 'false']);
  // A worker's push with a tag, a signature or another branch is refused as a whole (sandbox-decision-11), and each
  // can come from the person's own settings: `push.default=matching` sends every branch the remote has too.
  if (role === 'worker' && switches.pushing) settings.push(['push.followTags', 'false'], ['push.gpgSign', 'false'], ['push.default', 'current']);
  // Every push address gets a protocol git does not have, so the refusal names the reason. A remote's own
  // push address wins over the first setting, so each gets another: the empty value drops the ones before.
  if (!switches.pushing) {
    settings.push(['url.pushing-is-off::.pushInsteadOf', '']);
    for (const name of git?.remotes ?? []) settings.push([`remote.${name}.pushurl`, ''], [`remote.${name}.pushurl`, 'pushing-is-off::']);
  }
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

function socketPath(address: string | undefined): string[] {
  return address?.startsWith('unix://') ? [address.slice('unix://'.length)] : [];
}

function dockerSockets(home: string, runtimeFolder: string, environment: Record<string, string>): string[] {
  return [
    '/run/docker.sock', '/var/run/docker.sock', path.join(home, '.docker/run/docker.sock'), path.join(home, '.docker/desktop/docker.sock'),
    path.join(runtimeFolder, 'docker.sock'), path.join(runtimeFolder, 'podman/podman.sock'), ...socketPath(environment.DOCKER_HOST),
  ];
}

// `folder` and those above it, up to `top` or, without one, to the root.
function upTo(top: string | undefined, folder: string): string[] {
  const parent = path.dirname(folder);
  return folder === top || parent === folder ? [folder] : [folder, ...upTo(top, parent)];
}

export function sandboxRules(request: SandboxRequest, { home, userId, git }: MachineFacts): SandboxRules {
  const { recipe, switches, environment, cacheFolder } = request;
  const folder = workingFolder(request);
  const made = (settings: SettingsPath[]): ClosedPath[] => settings.map((one) => ({ path: one.path, made: one }));
  const ofGit = git === null ? { mayWrite: [], closed: [] } : gitRules(git, switches);
  const runtimeFolder = `/run/user/${userId}`;
  const docker = dockerSockets(home, runtimeFolder, environment);
  const network = networkRules(request);

  const keysAreHidden = hidesPushKeys(switches);
  const sshAgent = environment.SSH_AUTH_SOCK === undefined ? [] : [environment.SSH_AUTH_SOCK];
  const temporaryFolder = switches.sharedTemporaryFolder ? environment.TMPDIR ?? '/tmp' : path.join(cacheFolder, 'tmp');
  const foldersToMake = [...recipe.folders, cacheFolder, temporaryFolder];

  const openFolders = [
    ...(request.readOnly ? [] : [folder, ...ofGit.mayWrite, ...request.moreFolders]), ...foldersToMake,
    ...(switches.sharedTemporaryFolder ? TEMPORARY_FOLDERS : []),
  ];
  // One inside an open folder is open already, and opened by itself it could not be replaced.
  const opened = switches.agentSettings ? made(recipe.settings).filter((one) => !openFolders.some((open) => isInside(one.path, open))) : [];

  const projectSettings = recipe.projectSettings.map((one) => ({ ...one, path: path.join(folder, one.path) }));
  const closedSettings = switches.agentSettings ? [] : [
    ...made(recipe.settings),
    ...made(projectSettings),
  ];
  const neededOf = (settings: SettingsPath[]): SettingsPath[] => settings.filter((one) => one.kind === 'file' && one.needed !== undefined);
  const onlyRead = upTo(git?.top, folder).slice(request.readOnly ? 0 : 1);
  const closedLinks = git?.isPointerLink && !switches.gitSettings ? [{ path: path.join(git.top, '.git') }] : [];
  return {
    closedLinks,
    settingsFolders: closedSettings.filter((one) => one.made?.kind === 'folder'),
    // One named with a folder is in a folder of settings that is named itself.
    settingsBelow: switches.agentSettings || request.readOnly ? null : { folder, settings: recipe.projectSettings.filter((one) => path.basename(one.path) === one.path) },
    mayWrite: [...openFolders, ...opened.map((one) => one.path)],
    foldersToMake,
    opened,
    needed: made([...neededOf(recipe.settings), ...onlyRead.flatMap((place) => neededOf(recipe.projectSettings).map((one) => ({ ...one, path: path.join(place, one.path) })))]),
    closed: [
      ...ofGit.closed,
      ...(switches.gitSettings ? [] : (git?.unseenHooksFolders ?? []).map((name): ClosedPath => ({ path: name, made: { kind: 'folder' } }))),
      ...closedSettings,
      // Held whatever the settings switch says: an agent's own data store, inside an open folder, that could
      // run a command at the person's own next start of it (agents-decision-15).
      ...made(recipe.held ?? []),
    ],
    hidden: [
      ...request.appFolders, request.recordsFolder,
      // The desktop's session bus is here, and through it the service manager starts a program outside.
      runtimeFolder,
      ...(keysAreHidden ? [...pushKeys(home, environment), ...sshAgent] : []),
      ...(switches.readableKeys ? [] : otherKeys(home, environment)),
      ...(switches.docker ? [] : docker),
      ...(switches.sharedTemporaryFolder ? [] : TEMPORARY_FOLDERS),
    ],
    shown: [
      ...[request.helpers, request.commands, request.carried].filter((name) => name !== undefined),
      ...(switches.docker ? docker : []),
      // GPG signs through its agent, which answers for SSH keys too: a push could sign in with it.
      ...(keysAreHidden ? [] : [...sshAgent, path.join(runtimeFolder, 'gnupg')]),
    ],
    network,
    environment: {
      ...agentVariables(environment, switches),
      ...gitEnvironment(git, request),
      ...(request.helpers === undefined ? {} : { PATH: [request.helpers, environment.PATH].filter(Boolean).join(path.delimiter) }),
      ...temporaryEnvironment(temporaryFolder),
      ...cacheHomeAt(cacheFolder),
      // corepack keeps the package managers it fetched in the cache folder, which just moved.
      COREPACK_HOME: environment.COREPACK_HOME ?? path.join(cacheHome(environment, home), 'node/corepack'),
      // Node's own fetch ignores a proxy without it (Node 22.21, 24.0).
      ...(network.kind === 'proxy' ? { NODE_USE_ENV_PROXY: '1' } : {}),
    },
    temporaryFolder,
    notes: [
      ...closedLinks.map((one) => linkNote(one.path)),
      ...(network.kind === 'proxy' && switches.localServers ? [LOCAL_SERVERS_THROUGH_PROXY] : []),
      ...(!switches.docker && environment.DOCKER_HOST?.startsWith('tcp://') ? [DOCKER_OVER_NETWORK] : []),
      ...opened.filter((one) => one.made?.kind === 'file').map((one) => openedFileNote(one.path)),
    ],
  };
}

// What a caller says about a program it wants started in the sandbox: who runs it, where, what its
// recipe needs, and which limits are on. Nothing here names an agent: that is the recipe's business.

// Every limit is a switch, and `true` means open for all but `sandbox`, the whole of it, and `hookNotice`
// (looser-switches.ts compares two sets). What the app has to ask the person first (an
// agent's settings, Docker) is `false` here until they said yes.
export type SandboxSwitches = {
  // The whole sandbox. Off, the program starts as any other and the answer says it is not protected.
  sandbox: boolean;
  // Servers on this machine, both ways: the agent reaches the person's, and the person's browser the agent's.
  localServers: boolean;
  // The person's own /tmp and /var/tmp. Closed, the program has empty ones.
  sharedTemporaryFolder: boolean;
  submoduleCommits: boolean;
  pushing: boolean;
  // A worker merges the pull request of its own branch. Main merges with or without it.
  workerMerging: boolean;
  // Every site, or only these: `example.com`, `*.example.com`, `example.com:443`.
  internet: 'open' | string[];
  agentSettings: boolean;
  // Git's own hooks and settings, which run at the person's next commit with their full rights.
  gitSettings: boolean;
  // The person is told when a hook of the project's own changed: an agent may write those.
  hookNotice: boolean;
  docker: boolean;
  readableKeys: boolean;
};

// A site `internet` takes: a name with a dot in it, `*.` before two parts or more, or an address, and a
// port or none. Checked here, as the library takes `*` for every site and says nothing; a scheme, a path
// or a port past the last one never matches.
const SITE = /^(localhost|(\*\.)?[^\s/:*.[\]]+(\.[^\s/:*.[\]]+)+|\[[\da-f:.]+\])(:(?<port>[1-9]\d{0,4}))?$/i;
const LAST_PORT = 65_535;
export function isSite(text: string): boolean {
  const site = SITE.exec(text);
  return site !== null && Number(site.groups?.port ?? 0) <= LAST_PORT;
}

// What a new user starts with: the table under Protection in docs/research/v3-plan.md.
export const FIRST_SWITCHES: SandboxSwitches = {
  sandbox: true,
  localServers: true,
  sharedTemporaryFolder: true,
  submoduleCommits: true,
  pushing: true,
  workerMerging: false,
  internet: 'open',
  agentSettings: false,
  gitSettings: false,
  hookNotice: true,
  docker: false,
  readableKeys: false,
};

// A file or folder of settings. One that is missing is made before the start: a file with this text,
// which the agent must be able to read as settings that say nothing. `reads`: the files and folders the agent
// reads in a folder, by their names in it, for the look after a turn. Without it, all that is there.
// `needed`: the agent writes this one itself, and ends when it cannot: where its folder is there, or always, with
// the folder. One of the project's it looks for in every folder above it too, up to the repository's top or,
// outside one, to the root.
export type SettingsKind = { kind: 'folder'; reads?: string[] } | { kind: 'file'; text: string; needed?: 'in-folder' | 'always' };
export type SettingsPath = { path: string } & SettingsKind;

// What the sandbox has to know of an agent. A path may start with `~/`.
export type SandboxRecipe = {
  // Where it keeps its sessions and its sign-in. Folders, never single files: an agent saves a file by
  // moving a new one over it, which a file opened by itself refuses.
  folders: string[];
  settings: SettingsPath[];
  // The same inside the project, relative to its folder.
  projectSettings: SettingsPath[];
  // Files inside `folders` closed read-only whatever the switches say: the agent's data store that could
  // run a command at the person's next start, which it writes elsewhere instead (agents-decision-15).
  held?: SettingsPath[];
};

export type SandboxRole =
  | { role: 'worker'; worktree: string }
  | { role: 'main'; project: string }
  | { role: 'manager'; folder: string };

export type SandboxRequest = SandboxRole & {
  // The project's own git folder, by where it really is, or null when it has none: the one it had before
  // an agent could change what its `.git` names. A folder that leads to any other is refused.
  gitFolder: string | null;
  // Every folder an agent of this app may write, of any project: a link in one is not followed.
  agentFolders: string[];
  // The project, its git folder and `moreFolders` can be read and not written, and the switches that
  // would let it write anyway are closed. Refused with the sandbox switched off, unless `mayGoWithout`: an agent
  // that gets no message, which a machine with no sandbox starts all the same.
  readOnly?: boolean;
  mayGoWithout?: boolean;
  recipe: SandboxRecipe;
  switches: SandboxSwitches;
  // More folders it may write: the person's package store, folders they added, the manager's pages.
  moreFolders: string[];
  // The app's own folders, which no agent sees.
  appFolders: string[];
  // The agent's own cache. With /tmp closed its temporary files go here too.
  cacheFolder: string;
  // Where the app notes which closed files it made, so a crash leaves none behind. Hidden like appFolders.
  recordsFolder: string;
  // A folder of the app's own programs for this one agent, first on its path: shown though it is in a hidden
  // folder, and read only.
  helpers?: string;
  // Git settings those programs need, beside the sandbox's own.
  helperSettings?: [string, string][];
  // The folder of the commands the app keeps for every agent: shown and read only too.
  commands?: string;
  // The folder with the conversation this one goes on from, shown and read only like them.
  carried?: string;
  // Where the app itself listens, `127.0.0.1:<port>`: reachable with every other local server refused.
  appAddress?: string;
  // What the program would start with unprotected.
  environment: Record<string, string>;
};

export function workingFolder(role: SandboxRole): string {
  if (role.role === 'worker') return role.worktree;
  return role.role === 'main' ? role.project : role.folder;
}

export const NO_SANDBOX_ON_WINDOWS = 'The sandbox cannot start: there is none on Windows.';

// Each is a way to write past a project that is only read: a push, a project under /tmp, a container.
const CLOSED_TO_READ_ONLY = { pushing: false, sharedTemporaryFolder: false, docker: false };
export const heldSwitches = ({ readOnly, switches }: Pick<SandboxRequest, 'readOnly' | 'switches'>): SandboxSwitches =>
  (readOnly ? { ...switches, ...CLOSED_TO_READ_ONLY } : switches);

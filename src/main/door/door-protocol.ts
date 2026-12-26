import path from 'node:path';
import type { GitPlace, SshPlace } from './address';

// What an agent in the sandbox can ask the app to do outside it (docs/sandbox/README.md#the-door). The
// helpers on the agent's path send these. The agent can send them without the helpers, so everything in one
// is only its word, and is checked outside.

export type DoorRequest =
  // Whether the app makes the connection there: 0 when it does, 1 when git goes by itself.
  | { type: 'place'; at: GitPlace }
  // `version`: what git asks the server for in `GIT_PROTOCOL`.
  | { type: 'ssh'; at: SshPlace; service: GitService; version: string | null }
  // `gitFolder`: of the repository git runs in, whose objects a push sends.
  | { type: 'http'; address: string; gitFolder: string | null }
  // One file of Git LFS, whose bytes come or go beside this. `at`: the repository it belongs to, or with `isServer` the
  // server that a setting of git-lfs names.
  | { type: 'lfs'; operation: 'upload' | 'download'; at: GitPlace; isServer: boolean; oid: string; size: number }
  // `files`: the text of every file the words name, read in the sandbox. `-` is what came on its input.
  // `branch`: the one the agent is on.
  | { type: 'gh' | 'glab'; words: string[]; files: Record<string, string>; branch: string | null }
  | { type: 'upstream'; branch: string; remote: string; onRemote: string }
  | { type: 'update'; update: Update };

export type ForgeRequest = Extract<DoorRequest, { type: 'gh' | 'glab' }>;

export type GitService = 'git-upload-pack' | 'git-receive-pack';

// A git command that writes files closed to the agent, in the words the app builds its own from. Every
// `commit` is a whole hash.
export type Update =
  | { verb: 'merge'; commit: string; message: string; fastForward: 'only' | 'never' | null }
  | { verb: 'rebase'; commit: string }
  | { verb: 'reset'; commit: string }
  // To the branch, made there when it is `isNew`; to the commit alone without one.
  | { verb: 'switch'; commit: string; branch: string | null; isNew: boolean }
  | { verb: 'cherry-pick' | 'revert'; commits: string[] };

// A whole hash of a commit.
export const HASH = /^([0-9a-f]{40}|[0-9a-f]{64})$/;

export type DoorReply = { code: number } | { refused: string };

// What the helpers have to know, in a file beside them that the agent cannot write.
export type DoorFacts = {
  git: string;
  gh: string | null;
  glab: string | null;
  // The project or worktree the agent works in, and the project's git folder.
  folder: string;
  gitFolder: string;
  // Where git's own programs are.
  gitPrograms: string;
  pushing: boolean;
  isGitOpen: boolean;
  // The files and folders in the working folder that are closed to the agent, as paths in it.
  closed: string[];
};

export const socketIn = (door: string): string => path.join(door, 's');
export const factsIn = (door: string): string => path.join(door, 'facts.json');

// The command the agent had for ssh before the helper took its place.
export const OTHER_SSH = 'DASHBOARD_OTHER_SSH';

export const PUSHING_OFF = 'Pushing is switched off for this agent, so nothing left this machine.';

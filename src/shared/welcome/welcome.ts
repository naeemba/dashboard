import type { Project, Refused } from '../app/bridge';

// What main and the welcome screen say to each other (docs/welcome).

// Each is about this machine, so none ever goes to a joined host (remote-protocol.ts).
export const WELCOME_CHANNELS = {
  due: 'welcome:due', read: 'welcome:read', repositories: 'welcome:repositories', folder: 'welcome:folder', profile: 'settings:profile',
} as const;

export type WelcomeModel = { id: string; goesTo: string };

export type WelcomeAgent = {
  id: string;
  name: string;
  // `ready`: it answered, and did not say that the person is signed out.
  state: 'looking' | 'ready' | 'signed-out' | 'cannot-start' | 'missing';
  // It said the person is signed in, which not every agent does.
  isSignedIn: boolean;
  // Of `cannot-start`.
  reason: string | null;
  // The agent's own commands, for the person to run.
  signIn: string;
  install: string;
  installNote: string | null;
  // It cannot be left without a model.
  needsModel: boolean;
  // Empty until it answered.
  models: WelcomeModel[];
};

export type SwitchName = 'pushing' | 'localServers' | 'docker' | 'workerMerging';
export type Permissions = { level: 'ask' | 'go-ahead' | 'read-only'; sandbox: Record<string, unknown> };

// The profile a start with no other rule uses, as settings.json has it.
export type WelcomeProfile = { agent: string; model: string | null } & Permissions;

export type WelcomeRead = {
  agents: WelcomeAgent[];
  // Why nothing holds an agent back on this machine, or null where the sandbox does.
  unprotected: string | null;
  profile: WelcomeProfile | null;
  // The purposes with a rule of their own, which the choices here do not reach.
  ruled: string[];
};

export type Repository = { name: string; path: string; changedAt: number };

export type ProfileChange = { agent?: string; model?: string | null; permissions?: Permissions };

export type FolderPick = Project | Refused | null;

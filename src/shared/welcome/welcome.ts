import type { Refused } from '../app/bridge';

// What main and the welcome screen say to each other (docs/welcome).

// Each is about this machine, so none ever goes to a joined host (remote-protocol.ts).
export const WELCOME_CHANNELS = {
  due: 'welcome:due', read: 'welcome:read', everyday: 'everyday-profile:read', repositories: 'welcome:repositories', folder: 'welcome:folder', profile: 'settings:profile',
} as const;

// The same list of agents for an agent's screen, whose pane can be on a joined host: so this one does go there.
export const AGENTS_CHANNEL = 'agents:read';

export type WelcomeModel = { id: string; goesTo: string };

export type WelcomeAgent = {
  id: string;
  name: string;
  // `ready`: it answered, and did not say that the person is signed out.
  state: 'looking' | 'ready' | 'signed-out' | 'cannot-start' | 'missing';
  // It said the person is signed in, which not every agent does.
  isSignedIn: boolean;
  // Nobody has run it through this app yet: said on its row, and never chosen for the person.
  isUntried: boolean;
  // Of `cannot-start`.
  reason: string | null;
  // The agent's own commands, for the person to run.
  signIn: string;
  signInNote: string | null;
  install: string;
  installNote: string | null;
  // It cannot be left without a model.
  needsModel: boolean;
  // Empty until it answered.
  models: WelcomeModel[];
};

// The switches of the sandbox the screen has a row for, as a new user has them (FIRST_SWITCHES in main).
export const SHOWN_SWITCHES = { pushing: true, localServers: true, docker: false, workerMerging: false };
export type SwitchName = keyof typeof SHOWN_SWITCHES;
// With one of these on, "stays inside the project and never sees your keys" is not true.
export const LOOSER_SWITCHES = ['readableKeys', 'agentSettings', 'gitSettings'];
export type Permissions = { level: 'ask' | 'go-ahead' | 'read-only'; sandbox: Record<string, unknown> };

// The profile a start with no other rule uses, as settings.json has it.
// `isLevelLeftOut`: the file names no level, and `level` is what a start then has.
export type WelcomeProfile = { agent: string; model: string | null; isLevelLeftOut?: true } & Permissions;

export type WelcomeRead = {
  agents: WelcomeAgent[];
  // Why nothing holds an agent back on this machine, or null where the sandbox does.
  unprotected: string | null;
  profile: WelcomeProfile | null;
  // The purposes with a rule of their own, which the choices here do not reach.
  ruled: string[];
};

// What the settings say alone, with no agent asked: a question can start one. `agentName` is of the profile's.
export type EverydayRead = Pick<WelcomeRead, 'profile' | 'ruled'> & { agentName: string | null };

// `place` is the path as a person writes it, from `~/`.
export type Repository = { name: string; path: string; place: string; changedAt: number };

export type ProfileChange = { agent?: string; model?: string; permissions?: Permissions };

// Null for a dialog closed with nothing chosen.
export type FolderPick = Omit<Repository, 'changedAt'> | Refused | null;

export type WelcomeBridge = {
  // Whether it opens by itself. True once, for a new user's first launch.
  isWelcomeDue(): Promise<boolean>;
  // Answers with what is known, waiting for no agent, and asks them again meanwhile.
  readWelcome(): Promise<WelcomeRead>;
  readEveryday(): Promise<EverydayRead>;
  // The ones changed last, but for those open already.
  recentRepositories(): Promise<Repository[]>;
  // The folder dialog. Nothing is opened.
  pickProjectFolder(): Promise<FolderPick>;
  saveProfile(change: ProfileChange): Promise<{ output: string } | Refused>;
};

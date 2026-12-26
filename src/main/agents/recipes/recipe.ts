import type { SettingsPath } from '../../sandbox/sandbox-request';

// How to run one agent, as data: what the runner, the sandbox and the sign-in have to know of it. An
// agent's name belongs here and nowhere else in the core, which asks the connection's abilities
// (agents-rule-1). A recipe is written once its agent has been run, never from documentation alone; one whose
// makers let nobody here sign in says so in `untried` (agents-decision-16).
export type AgentRecipe = {
  // What a profile and the records keep. Never changed once released.
  id: string;
  name: string;
  // The program to find on the path, and the command that brings it when it is not there.
  program: string;
  arguments: string[];
  install: string;
  // For the person, where they can have the agent and still lack that program.
  installNote?: string;
  // Its version when it was last run, and the version of ACP it then answered with.
  tested: { version: string; protocol: 1 | 2 };
  // Nobody signed in has run it through this app yet. Told wherever the agent is listed, and no start takes it
  // unless a profile names it.
  untried?: true;
  // The command that signs in: for the person to run, outside the sandbox, since it needs their web browser.
  // Told with the refusal of an agent that is not signed in, after `note`: why it has to be run, where being
  // signed in to the agent elsewhere is not enough.
  signIn: { command: string; note?: string };
  // Folders it keeps its sessions and its sign-in in, open in the sandbox. Always whole folders: an agent
  // saves its sign-in by moving a new file into place, which a single open file does not allow.
  // `~/` is the person's home; a path without it is in the project.
  folders: string[];
  // Its settings and whatever else of its own runs as code, named the same way. Read-only, inside `folders`
  // as well. A missing one is made for the run, so a file says what an empty one of its kind holds.
  closed: SettingsPath[];
  // Files inside `folders` the agent may never write, whatever the settings switch says: data the agent
  // keeps that could run a command at the person's own next start of it (agents-decision-15). Given a
  // database of its own in `variables`, the agent needs none of these, so they stay read-only always.
  held?: SettingsPath[];
  variables: Record<string, string>;
  // What a session of it sets for the programs it starts, and the one that is there in all of them. An agent
  // that gets them looks started inside that session, and its own is not saved.
  sessionVariables: { marker: string; names: RegExp };
  // Whether it asks before it acts, with `options` set. ACP has no word for it, so it is what the run showed.
  asks: boolean;
  // Whether a start has to name the model: with none, the agent sends the project's text to a service the person
  // did not choose.
  needsModel: boolean;
  // Who gets the project's text with a model, by what its name has before the first slash.
  modelHosts?: Record<string, string>;
  // Options each session has to start with, by the agent's own ids.
  options: Record<string, string | boolean>;
  // Sent with each session, to turn off the agent's own sandbox: it can fail inside ours.
  innerFenceOff: Record<string, unknown>;
  // The app has a screen of its own for it, on which a main, its workers and the manager run (agents-decision-18).
  hasOwnScreen?: true;
};

// An agent by its id, in a list the person reads.
export type ListedAgent = Pick<AgentRecipe, 'id' | 'untried'>;
export const listedAgent = ({ id, untried }: ListedAgent): string => (untried ? `${id} (not tried yet)` : id);
export const listedAgents = (agents: readonly ListedAgent[]): string => agents.map(listedAgent).join(', ');

// `text` is what a missing one is made with.
export const file = (path: string, text = '{}\n'): SettingsPath => ({ path, kind: 'file', text });
export const folder = (path: string, reads?: string[]): SettingsPath => ({ path, kind: 'folder', reads });

// The environment without what a session of any of the agents set in it. Without an agent's mark all of it is
// the person's own: a sign-in or a provider can be named the same way.
export function outsideSession(environment: NodeJS.ProcessEnv, recipes: readonly Pick<AgentRecipe, 'sessionVariables'>[]): NodeJS.ProcessEnv {
  const around = recipes.map(({ sessionVariables }) => sessionVariables).filter(({ marker }) => environment[marker] !== undefined);
  return Object.fromEntries(Object.entries(environment).filter(([name]) => !around.some(({ names }) => names.test(name))));
}

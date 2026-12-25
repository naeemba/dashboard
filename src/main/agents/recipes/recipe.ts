// How to run one agent, as data: what the runner, the sandbox and the sign-in have to know of it. An
// agent's name belongs here and nowhere else in the core, which asks the connection's abilities
// (agents-rule-1). A recipe is written once its agent has been run, never from documentation alone.
export type AgentRecipe = {
  // What a profile and the records keep. Never changed once released.
  id: string;
  name: string;
  // The program to find on the path, and the npm package that brings it when it is not there.
  program: string;
  arguments: string[];
  package: string;
  // The version of that package it was last run with, and the version of ACP it then answered with.
  tested: { version: string; protocol: 1 | 2 };
  // The program's arguments for a sign-in: run outside the sandbox with the person there, since it
  // opens their web browser.
  signIn: { arguments: string[] };
  // Folders it keeps its sessions and its sign-in in, open in the sandbox. Always whole folders: an agent
  // saves its sign-in by moving a new file into place, which a single open file does not allow.
  // `~/` is the person's home; a path without it is in the project.
  writes: string[];
  // Its settings and whatever else of its own runs as code. Read-only, inside `writes` as well.
  closed: string[];
  variables: Record<string, string>;
  // Whether it asks before it acts, with `options` set. ACP has no word for it, so it is what the run showed.
  asks: boolean;
  // Options each session has to start with, by the agent's own ids.
  options: Record<string, string | boolean>;
  // Sent with each session, to turn off the agent's own sandbox: it can fail inside ours.
  innerFenceOff: Record<string, unknown>;
};

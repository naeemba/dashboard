import path from 'node:path';
import type { Refused } from '../../shared/app/bridge';
import { slug } from '../../shared/app/slug';
import type { Profile } from '../agents/profiles/profile';
import { agentInstructions } from '../agents/instructions/agent-instructions';
import { GUIDE_READER_VARIABLE, readerWords } from '../agents/instructions/guide-reader';
import { GUIDES_VARIABLE } from '../agents/instructions/guides';
import type { InstructionPart } from '../agents/instructions/instruction-parts';
import { listedAgents, type AgentRecipe } from '../agents/recipes/recipe';
import { isRefused } from '../actions/action';
import { hashed } from '../app/hashed';
import { programOnPath } from '../app/node-on-path';
import { FEATURES_VARIABLE, featuresFor } from '../features/switches';
import { mayBrowse } from '../line/agent-rights';
import { LINE_VARIABLE } from '../line/line-words';
import { UNSCOPED, type ScopeRequest, type ScopedCommand } from '../processes/scope';
import { workingFolder, type SandboxRequest, type SandboxSwitches } from '../sandbox/sandbox-request';
import type { AgentPlace } from './agent-place';
import { agentRequest, type MachineFacts } from './agent-request';
import type { AgentAsk, AgentStart } from './runner-protocol';

// Everything a start of an agent needs but the session it is for.

export type LaunchPorts = {
  recipes: readonly AgentRecipe[];
  machine(): Promise<MachineFacts>;
  gitFolder(project: string): Promise<string | null>;
  isExecutable(file: string): boolean;
  // The file of the `dashboard` command: the copy that a rebuild leaves alone.
  command: string;
  scoped(request: ScopeRequest): Promise<ScopedCommand>;
};
// What a profile says of a start, or what the records keep of an earlier one.
export type AgentSetup = Pick<Profile, 'agent' | 'model' | 'effort' | 'level' | 'sandbox'>;
export type Launch = Omit<AgentStart, 'session' | 'after' | 'resume'>;

// The session's line to the app (agent-line.ts), or null for one that has none. An agent without it is told of no
// command that asks the app: they would only fail.
export type Line = { address: string; words: string } | null;
type SessionSandbox = { recipe: AgentRecipe; program: string; sandbox: SandboxRequest; instructions: InstructionPart[] };

const notInstalled = ({ name, program, install }: AgentRecipe): string =>
  `${name} has no ${program} on the PATH of your login shell. Install it: ${install}`;

// Where the agent's program is on the login shell's PATH, or why it cannot be started.
function programOf(recipe: AgentRecipe, { environment }: MachineFacts, isExecutable: (file: string) => boolean): string | Refused {
  return programOnPath(environment.PATH ?? '', recipe.program, isExecutable) ?? { refused: notInstalled(recipe) };
}

// Asks an agent what it has, in `folder`: an empty one, the same each time, as an agent can keep something of its
// own for every folder it was in. It can run a program that another session of the agent left in its folders, so it
// may no more than a session of the profile, and write nothing of a project's (agents-decision-14).
export async function prepareAsk(recipe: AgentRecipe, { model, sandbox, folder }: { model: string | null; sandbox: Partial<SandboxSwitches>; folder: string }, ports: Pick<LaunchPorts, 'recipes' | 'machine' | 'isExecutable'>): Promise<AgentAsk | Refused> {
  const machine = await ports.machine();
  const program = programOf(recipe, machine, ports.isExecutable);
  if (typeof program !== 'string') return program;
  const switches = { ...sandbox, sandbox: true };
  const request = agentRequest({ recipe, recipes: ports.recipes, role: { role: 'manager', folder }, level: 'read-only', switches, gitFolder: null, cacheName: 'agent-offer' }, machine);
  return {
    name: recipe.name, signIn: recipe.signIn, model, options: recipe.options, meta: recipe.innerFenceOff,
    program: { program, programArguments: recipe.arguments }, sandbox: { ...request, mayGoWithout: true },
    // It ends within half a minute.
    scope: UNSCOPED,
  };
}

// The sandbox of the session, which a job it asks for gets as well (job-sandbox.ts).
export async function sessionSandbox({ agent, level, sandbox: switches }: AgentSetup, { project, role }: AgentPlace, line: Line, ports: Omit<LaunchPorts, 'scoped'>): Promise<SessionSandbox | Refused> {
  const recipe = ports.recipes.find((each) => each.id === agent);
  if (recipe === undefined) return { refused: `There is no agent ${agent}. Known: ${listedAgents(ports.recipes)}` };
  const machine = await ports.machine();
  const program = programOf(recipe, machine, ports.isExecutable);
  if (typeof program !== 'string') return program;
  const gitFolder = role.role === 'manager' ? null : await ports.gitFolder(project);
  const cacheName = `${slug(path.basename(project))}-${hashed(project, 8)}`;
  const request = agentRequest({ recipe, recipes: ports.recipes, role, level, switches, gitFolder, cacheName }, machine);
  const { parts, guides } = agentInstructions({ role, project, level, pushing: request.switches.pushing, browses: mayBrowse(request.switches), reachesApp: line !== null });
  const ofCommand = {
    ...(line !== null && { [LINE_VARIABLE]: line.words }), [FEATURES_VARIABLE]: featuresFor(project),
    DASHBOARD_COMMAND: ports.command, [GUIDES_VARIABLE]: guides.join(','), [GUIDE_READER_VARIABLE]: readerWords({ role: role.role, readOnly: level === 'read-only' }),
  };
  const sandbox = { ...request, commands: path.dirname(ports.command), ...(line !== null && { appAddress: line.address }), environment: { ...request.environment, ...ofCommand } };
  return { recipe, program, sandbox, instructions: parts };
}

export async function prepareLaunch(setup: AgentSetup, place: AgentPlace, line: Line, ports: LaunchPorts): Promise<Launch | Refused> {
  const prepared = await sessionSandbox(setup, place, line, ports);
  if (isRefused(prepared)) return prepared;
  const { recipe, program, sandbox, instructions } = prepared;
  const { agent, model, effort, level } = setup;
  const { project, role } = place;
  const scope = await ports.scoped({
    kind: 'agent', id: `${path.basename(workingFolder(role))}-${agent}`, projectPath: project, file: program, args: recipe.arguments, environment: sandbox.environment,
  });
  return { agent, name: recipe.name, signIn: recipe.signIn, project, level, model, effort, program: { program, programArguments: recipe.arguments }, sandbox, scope, options: recipe.options, meta: recipe.innerFenceOff, instructions };
}

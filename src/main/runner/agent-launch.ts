import path from 'node:path';
import type { Refused } from '../../shared/app/bridge';
import { slug } from '../../shared/app/slug';
import type { Profile } from '../agents/profiles/profile';
import { agentInstructions } from '../agents/instructions/agent-instructions';
import { GUIDE_READER_VARIABLE, readerWords } from '../agents/instructions/guide-reader';
import { GUIDES_VARIABLE } from '../agents/instructions/guides';
import type { InstructionPart } from '../agents/instructions/instruction-parts';
import type { AgentRecipe } from '../agents/recipes/recipe';
import { isRefused } from '../actions/action';
import { hashed } from '../app/hashed';
import { FEATURES_VARIABLE, featuresFor } from '../features/switches';
import { mayBrowse } from '../line/agent-rights';
import { LINE_VARIABLE } from '../line/line-words';
import type { ScopeRequest, ScopedCommand } from '../processes/scope';
import { workingFolder, type SandboxRequest } from '../sandbox/sandbox-request';
import type { AgentPlace } from './agent-place';
import { agentRequest, type MachineFacts } from './agent-request';
import type { AgentStart } from './runner-protocol';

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

const notInstalled = ({ name, program, package: packageName }: AgentRecipe): string =>
  `${name} has no ${program} on the PATH of your login shell. Install it: npm install -g ${packageName}`;

// The sandbox of the session, which a job it asks for gets as well (job-sandbox.ts).
export async function sessionSandbox({ agent, level, sandbox: switches }: AgentSetup, { project, role }: AgentPlace, line: Line, ports: Omit<LaunchPorts, 'scoped'>): Promise<SessionSandbox | Refused> {
  const recipe = ports.recipes.find((each) => each.id === agent);
  if (recipe === undefined) return { refused: `There is no agent ${agent}. Known: ${ports.recipes.map(({ id }) => id).join(', ')}` };
  const machine = await ports.machine();
  const program = (machine.environment.PATH ?? '').split(path.delimiter).filter((folder) => path.isAbsolute(folder))
    .map((folder) => path.join(folder, recipe.program)).find(ports.isExecutable);
  if (program === undefined) return { refused: notInstalled(recipe) };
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
  return { agent, project, level, model, effort, program: { program, programArguments: recipe.arguments }, sandbox, scope, options: recipe.options, meta: recipe.innerFenceOff, instructions };
}

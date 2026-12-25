import path from 'node:path';
import type { Refused } from '../../shared/app/bridge';
import { slug } from '../../shared/app/slug';
import type { AgentRecipe } from '../agents/recipes/recipe';
import { hashed } from '../command/pane-temporary';
import type { ScopeRequest, ScopedCommand } from '../processes/scope';
import { workingFolder } from '../sandbox/sandbox-request';
import type { AgentPlace } from './agent-place';
import { agentRequest, type MachineFacts } from './agent-request';
import type { AgentStart, PermissionLevel } from './runner-protocol';

// Everything a start of an agent needs but the session it is for.

export type LaunchPorts = {
  recipes: readonly AgentRecipe[];
  machine(): Promise<MachineFacts>;
  gitFolder(project: string): Promise<string | null>;
  isExecutable(file: string): boolean;
  scoped(request: ScopeRequest): Promise<ScopedCommand>;
};
export type Launch = Pick<AgentStart, 'agent' | 'project' | 'level' | 'program' | 'sandbox' | 'scope' | 'options' | 'meta'>;

const notInstalled = ({ name, program, package: packageName }: AgentRecipe): string =>
  `${name} has no ${program} on the PATH of your login shell. Install it: npm install -g ${packageName}`;

export async function prepareLaunch(agent: string, { project, role }: AgentPlace, level: PermissionLevel, ports: LaunchPorts): Promise<Launch | Refused> {
  const recipe = ports.recipes.find((each) => each.id === agent);
  if (recipe === undefined) return { refused: `There is no agent ${agent}. Known: ${ports.recipes.map(({ id }) => id).join(', ')}` };
  const machine = await ports.machine();
  const program = (machine.environment.PATH ?? '').split(path.delimiter).filter((folder) => path.isAbsolute(folder))
    .map((folder) => path.join(folder, recipe.program)).find(ports.isExecutable);
  if (program === undefined) return { refused: notInstalled(recipe) };
  const gitFolder = role.role === 'manager' ? null : await ports.gitFolder(project);
  const cacheName = `${slug(path.basename(project))}-${hashed(project, 8)}`;
  const sandbox = agentRequest({ recipe, role, level, gitFolder, cacheName }, machine);
  const scope = await ports.scoped({
    kind: 'agent', id: `${path.basename(workingFolder(role))}-${agent}`, projectPath: project, file: program, args: recipe.arguments, environment: sandbox.environment,
  });
  return { agent, project, level, program: { program, programArguments: recipe.arguments }, sandbox, scope, options: recipe.options, meta: recipe.innerFenceOff };
}

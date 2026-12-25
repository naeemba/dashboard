import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import type { SessionOption } from '../../../shared/agents/agent-record';
import type { Refused } from '../../../shared/app/bridge';
import { failureText } from '../../../shared/errors/failure';
import { programOnPath } from '../../app/node-on-path';
import { appEnvironment } from '../../command/start-app';
import { connectAgent } from '../acp/agent-connection';
import { AgentRefusal, SIGN_IN_NEEDED } from '../acp/message-line';
import type { AgentRecipe } from '../recipes/recipe';

// What an agent says it has, asked before a start: whether the person is signed in, its models, its
// efforts and its account's limits. It is started, opened in an empty folder with no message, and
// stopped (agents-decision-8). Outside the sandbox, as nobody tells it to do anything.

// Null: the agent has no such choice.
export type AgentOffer = {
  models: string[] | null;
  // For the model asked about.
  efforts: string[] | null;
  // The limit of its account that is used up, by its name, or null.
  usedUp: string | null;
};

type OfferPlace = {
  // Where programs are looked up: the login shell's PATH.
  searchPath: string;
  // An empty one, the same each time: an agent can keep something of its own for every folder it was in.
  folder: string;
  patienceMs?: number;
  platform?: NodeJS.Platform;
};

const PATIENCE_MS = 30_000;
const STOP_MS = 2000;

async function stop(child: ChildProcessWithoutNullStreams): Promise<void> {
  if (child.pid !== undefined && child.exitCode === null && child.signalCode === null) {
    const gone = once(child, 'exit');
    child.kill();
    const timer = setTimeout(() => child.kill('SIGKILL'), STOP_MS);
    await gone;
    clearTimeout(timer);
  }
  // A program the agent left running can hold the other ends, and this command would then not end.
  for (const pipe of [child.stdin, child.stdout, child.stderr]) pipe.destroy();
}

type Choice = Extract<SessionOption, { type: 'choice' }>;
const choiceOf = (options: SessionOption[], category: string): Choice | undefined =>
  options.find((option): option is Choice => option.type === 'choice' && option.category === category);
const valuesOf = (choice: Choice | undefined): string[] | null => choice?.choices.map(({ value }) => value) ?? null;

async function ask(child: ChildProcessWithoutNullStreams, recipe: AgentRecipe, folder: string, model: string | null): Promise<AgentOffer | Refused> {
  let options: SessionOption[] = [];
  const agent = await connectAgent(child, {
    app: { name: 'dashboard', version: '3' },
    listen: ({ record }) => { if (record.kind === 'details' && record.options !== undefined) ({ options } = record); },
  });
  if (await agent.signedIn() === false) return notSignedIn(recipe);
  const open = (more: Record<string, string>): Promise<string> => agent.open({ folder, options: { ...recipe.options, ...more }, meta: recipe.innerFenceOff });
  const first = await open({});
  const models = choiceOf(options, 'model');
  // The efforts are those of the model the session is on.
  if (models !== undefined && model !== null && model !== models.value && valuesOf(models)?.includes(model)) {
    await agent.close(first);
    await open({ [models.id]: model });
  }
  const efforts = choiceOf(options, 'thought_level');
  // ponytail: a limit of one model alone counts for every model, as nothing in the protocol says which
  // it is about. The second choice then comes in early; read it by model once the protocol tells.
  const usedUp = (await agent.limits()).find(({ state }) => state === 'exhausted');
  return { models: valuesOf(models), efforts: valuesOf(efforts), usedUp: usedUp === undefined ? null : usedUp.label ?? usedUp.id };
}

const notSignedIn = ({ name }: AgentRecipe): Refused => ({ refused: `${name} is not signed in` });

export async function agentOffer(recipe: AgentRecipe, model: string | null, { searchPath, folder, patienceMs = PATIENCE_MS, platform = process.platform }: OfferPlace): Promise<AgentOffer | Refused> {
  const program = programOnPath(searchPath, recipe.program);
  if (program === undefined) return { refused: `${recipe.name} is not installed: there is no ${recipe.program} on the PATH of your login shell (npm install -g ${recipe.package})` };
  // npm puts a shell script and a .cmd there, and `spawn` runs neither on Windows.
  if (platform === 'win32' && !/\.exe$/i.test(program)) return { refused: `${recipe.name} cannot start: agents installed with npm are not supported on Windows yet` };
  mkdirSync(folder, { recursive: true });
  const own = Object.fromEntries(Object.entries(appEnvironment(process.env)).filter(([name]) => !name.startsWith('ELECTRON_')));
  const child = spawn(program, recipe.arguments, { cwd: folder, env: { ...own, PATH: searchPath, ...recipe.variables }, stdio: 'pipe' });
  let timer: NodeJS.Timeout | undefined;
  const tooLate = new Promise<Refused>((resolve) => {
    timer = setTimeout(() => resolve({ refused: `${recipe.name} did not say what it has in ${patienceMs / 1000} s` }), patienceMs);
  });
  try {
    return await Promise.race([ask(child, recipe, folder, model), tooLate]);
  } catch (error: unknown) {
    if (error instanceof AgentRefusal && error.code === SIGN_IN_NEEDED) return notSignedIn(recipe);
    return { refused: `${recipe.name} cannot start: ${failureText(error)}` };
  } finally {
    clearTimeout(timer);
    await stop(child);
  }
}

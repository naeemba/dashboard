import { homedir } from 'node:os';
import path from 'node:path';
import type { Refused } from '../../../shared/app/bridge';
import { cacheHome } from '../../app/config-home';
import { realPath } from '../../app/real-path';
import { loginShellSearchPath } from '../../app/shell-path';
import { projectRoot } from '../../board/board-store';
import { worktreeCheckoutOf } from '../../board/linked-worktree';
import { failureLine } from '../../command/failure-line';
import { projectNamedInFile } from '../../projects/project-named';
import { readProjectsFile } from '../../projects/projects-file';
import { missingSandbox } from '../../sandbox/missing-sandbox';
import { readSettings, settingsFilePath } from '../../settings/settings-store';
import { RECIPES } from '../recipes/recipes';
import { agentOffer, type AgentOffer } from './agent-offer';
import { readChoices } from './profile';
import { choiceLines, listLines, parseProfileCommand, projectChoices, purposesOf } from './profile-cli';
import { startChoice, type StartPorts } from './start-choice';

// The project of the pane the command runs in, else of the folder: a worktree is its checkout's.
function projectHere(): string | null {
  const root = process.env.DASHBOARD_PANE_PROJECT || projectRoot(process.cwd());
  return root === null ? null : worktreeCheckoutOf(root) ?? root;
}

// The ports of a command of its own: each agent is asked about a model once.
function startPorts(): StartPorts {
  const folder = path.join(cacheHome(process.env, homedir()), 'dashboard', 'agent-offer');
  return {
    agents: RECIPES.map((recipe) => {
      const offers = new Map<string | null, Promise<AgentOffer | Refused>>();
      return {
        ...recipe,
        offer(model) {
          const offer = offers.get(model) ?? loginShellSearchPath().then((searchPath) => agentOffer(recipe, model, { searchPath, folder }));
          offers.set(model, offer);
          return offer;
        },
      };
    }),
    noSandbox: missingSandbox(process.platform, process.env.PATH ?? ''),
  };
}

export async function runProfileProgram(words: readonly string[]): Promise<number> {
  const command = parseProfileCommand(words);
  const fail = (message: string): number => {
    process.stderr.write(`${message}\n`);
    return 1;
  };
  if ('message' in command) return fail(command.message);
  try {
    const named = command.project === undefined ? null : projectNamedInFile(command.project);
    if (named !== null && !named.ok) return fail(named.message);
    const folder = named === null ? projectHere() : named.path;
    const choices = {
      project: folder === null ? null : projectChoices(readProjectsFile(), folder, homedir(), realPath),
      person: readChoices('settings.json', readSettings(settingsFilePath(process.env, homedir()), process.platform === 'darwin')),
    };
    const ports = startPorts();
    if (command.verb === 'which') {
      const choice = await startChoice(command.asked, choices, ports);
      if ('refused' in choice) return fail(choiceLines(choice));
      process.stdout.write(`${choiceLines(choice)}\n`);
      return 0;
    }
    const starts = [];
    for (const purpose of purposesOf(choices)) starts.push({ purpose, choice: await startChoice({ purpose }, choices, ports) });
    process.stdout.write(`${listLines(choices, starts)}\n`);
    return 0;
  } catch (error: unknown) {
    return fail(failureLine(error));
  }
}

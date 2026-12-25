import { homedir } from 'node:os';
import path from 'node:path';
import { cacheHome } from '../../app/config-home';
import { readText } from '../../app/missing-file';
import { realPath } from '../../app/real-path';
import { readProjectsFile } from '../../projects/projects-file';
import { missingSandbox } from '../../sandbox/missing-sandbox';
import { settingsFilePath } from '../../settings/settings-store';
import { RECIPES } from '../recipes/recipes';
import { agentOffer } from './agent-offer';
import { askedOnce, personChoices, projectChoices } from './profile-cli';
import type { Choices, StartPorts } from './start-choice';

// The choice of a profile with this machine's files and agents, for the `profile` command and for a start.

// `sandboxPath` is the PATH the sandbox's own programs are looked up in.
export function startPorts(searchPath: () => Promise<string>, sandboxPath: string): StartPorts {
  const folder = path.join(cacheHome(process.env, homedir()), 'dashboard', 'agent-offer');
  return {
    agents: RECIPES.map((recipe) => ({
      ...recipe,
      offer: askedOnce(async (model) => agentOffer(recipe, model, { searchPath: await searchPath(), folder })),
    })),
    noSandbox: missingSandbox(process.platform, sandboxPath),
  };
}

// `folder` is the project's checkout, never a worktree of it. Null is no project.
export function writtenChoices(folder: string | null): Choices {
  const filePath = settingsFilePath(process.env, homedir());
  return {
    project: folder === null ? null : projectChoices(readProjectsFile(), folder, homedir(), realPath),
    ...personChoices({ text: readText(filePath), filePath }, folder, homedir(), realPath),
  };
}

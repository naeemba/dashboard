import { homedir } from 'node:os';
import path from 'node:path';
import { cacheHome } from '../../app/config-home';
import { readText } from '../../app/missing-file';
import { realPath } from '../../app/real-path';
import { recordedCheckoutOf } from '../../board/linked-worktree';
import { readProjectsFile } from '../../projects/projects-file';
import { missingSandbox } from '../../sandbox/missing-sandbox';
import { settingsFilePath } from '../../settings/settings-store';
import { RECIPES } from '../recipes/recipes';
import { agentOffer } from './agent-offer';
import { askedOnce, personChoices, projectChoices } from './profile-cli';
import type { Choices, StartPorts } from './start-choice';

// The choice of a profile with this machine's files and agents, for the `profile` command and for a start.

// `searchPath` is the login shell's PATH, which both an agent and the sandbox's programs are started from.
export function startPorts(searchPath: string): StartPorts {
  const folder = path.join(cacheHome(process.env, homedir()), 'dashboard', 'agent-offer');
  return {
    agents: RECIPES.map((recipe) => ({
      ...recipe,
      offer: askedOnce((model) => agentOffer(recipe, model, { searchPath, folder })),
    })),
    noSandbox: missingSandbox(process.platform, searchPath),
  };
}

// For the project in the folder, null for none. A worktree opened or listed as a project of its own is still
// held to what the person says for its checkout.
export function writtenChoices(projectFolder: string | null): Choices {
  const folder = projectFolder === null ? null : recordedCheckoutOf(projectFolder) ?? projectFolder;
  const filePath = settingsFilePath(process.env, homedir());
  return {
    project: folder === null ? null : projectChoices(readProjectsFile(), folder, homedir(), realPath),
    ...personChoices({ text: readText(filePath), filePath }, folder, homedir(), realPath),
  };
}

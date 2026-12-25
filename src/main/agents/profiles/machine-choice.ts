import { homedir } from 'node:os';
import type { Refused } from '../../../shared/app/bridge';
import { readText } from '../../app/missing-file';
import { realPath } from '../../app/real-path';
import { recordedCheckoutOf } from '../../board/linked-worktree';
import { readProjectsFile } from '../../projects/projects-file';
import { missingSandbox } from '../../sandbox/missing-sandbox';
import { settingsFilePath } from '../../settings/settings-store';
import type { AgentRecipe } from '../recipes/recipe';
import { RECIPES } from '../recipes/recipes';
import type { AgentOffer } from './agent-offer';
import type { Profile } from './profile';
import { askedOnce, personChoices, projectChoices } from './profile-cli';
import type { Choices, StartPorts } from './start-choice';

// The choice of a profile with this machine's files and agents, for the `profile` command and for a start.

export type AskAgent = (recipe: AgentRecipe, model: string | null, sandbox: Profile['sandbox']) => Promise<AgentOffer | Refused>;

// `searchPath` is the login shell's PATH, which the sandbox's programs are started from.
export function startPorts(searchPath: string, ask: AskAgent): StartPorts {
  return {
    agents: RECIPES.map((recipe) => ({ ...recipe, offer: askedOnce((model: string | null, sandbox: Profile['sandbox']) => ask(recipe, model, sandbox)) })),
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

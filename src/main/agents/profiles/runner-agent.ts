import type { AgentRecipe } from '../recipes/recipe';
import { ruledAgent, type Choices } from './start-choice';

// The agent the runner starts for the purpose in place of the app's own screen, null where that screen stays:
// the rules name the agent it is for, or no agent the app knows, or the runner does not run here
// (agents-decision-18).
export function runnerAgent(purpose: string, choices: Choices, recipes: readonly Pick<AgentRecipe, 'id' | 'hasOwnScreen'>[], platform: NodeJS.Platform): string | null {
  const ruled = ruledAgent(purpose, choices);
  const recipe = recipes.find(({ id }) => id === ruled);
  return platform === 'win32' || recipe === undefined || recipe.hasOwnScreen === true ? null : recipe.id;
}

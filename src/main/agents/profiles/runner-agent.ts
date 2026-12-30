import type { AgentPick } from '../../../shared/agents/agent-pick';
import type { Refused } from '../../../shared/app/bridge';
import { MANAGER_SLOT } from '../../../shared/manager/manager';
import { isRefused } from '../../actions/action';
import type { AgentRecipe } from '../recipes/recipe';
import { isUnheld, mistakeRefusal, noAgent, ruledFor, type Choices } from './start-choice';

// What the main of the page in the slot is started for.
export const mainPurpose = (slot: number): 'main' | 'manager' => (slot === MANAGER_SLOT ? 'manager' : 'main');

// The agent, and its model, the runner starts for the purpose in place of the app's own screen. Null where that
// screen stays: the rules name the agent it is for, or nothing at all, or the runner does not run here
// (agents-decision-18). Refused where a mistake in the rules would open that screen, or start an agent without a
// sandbox, for a person who may have meant to hold it (agents-decision-19).
export function runnerAgent(purpose: string, choices: Choices, recipes: readonly Pick<AgentRecipe, 'id' | 'hasOwnScreen' | 'untried'>[], platform: NodeJS.Platform): AgentPick | Refused | null {
  if (platform === 'win32') return null;
  const { profile, passedOver } = ruledFor(purpose, choices);
  const recipe = recipes.find(({ id }) => id === profile?.agent);
  const isUnknown = profile !== null && recipe === undefined;
  // The runner's start goes on to it.
  const hasWayOn = isUnknown && profile.second !== null;
  const mistakes = isUnknown && !hasWayOn ? [...passedOver, `profile ${profile.name}: ${noAgent(profile.agent, recipes)}`] : passedOver;
  const isRunners = hasWayOn || (profile !== null && recipe !== undefined && recipe.hasOwnScreen !== true && !isUnheld(profile));
  if (mistakes.length > 0 && !isRunners) return mistakeRefusal(purpose, mistakes);
  return profile === null || recipe?.hasOwnScreen === true ? null : { agent: profile.agent, model: profile.model };
}

// Who runs a worker that a column of the board names the agent of (board-decision-30), as runnerAgent answers it,
// where `ruled` is whom the rules name. Null for the app's own screen only where the rules leave workers to it:
// that screen has no sandbox, and a board that came from git must not take a worker out of the person's.
export function namedAgent(named: string, ruled: string | Refused | null, recipes: readonly Pick<AgentRecipe, 'id' | 'name' | 'hasOwnScreen' | 'untried'>[], platform: NodeJS.Platform): string | Refused | null {
  const recipe = recipes.find(({ id }) => id === named);
  if (recipe === undefined) return { refused: noAgent(named, recipes) ?? named };
  if (isRefused(ruled)) return ruled;
  if (ruled === null && recipe.hasOwnScreen === true) return null;
  return platform === 'win32' ? { refused: `${recipe.name} runs in the sandbox alone, and there is none on Windows` } : named;
}

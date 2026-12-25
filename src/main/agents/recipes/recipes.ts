import { antigravity } from './antigravity';
import { claude } from './claude';
import { opencode } from './opencode';
import type { AgentRecipe } from './recipe';

// Every agent the app knows, in the order they are tried when the person named none.
export const RECIPES: readonly AgentRecipe[] = [claude, opencode, antigravity];

import type { HookCallbackMatcher, Options } from '@anthropic-ai/claude-agent-sdk';
import { hookTold, type HookTold } from '../workers/session-cli';
import { CLOCK_HOOKS } from '../workers/stall';

// A page's main session's own hooks, run in this process: each one a sign of life on its clock, with
// the tool call it starts or ends, as a worker's hooks are (stall.ts). The watchdog reads the clock for
// a model request with no answer (watchdog.ts). Every tool's start counts, so a question to you or a
// permission ask is a call running, never a request unanswered.
export function signingHooks(sign: (told: HookTold) => void): NonNullable<Options['hooks']> {
  const signing: HookCallbackMatcher[] = [{ hooks: [async (input) => {
    sign(hookTold(input));
    return {};
  }] }];
  return Object.fromEntries(CLOCK_HOOKS.map((event) => [event, signing]));
}

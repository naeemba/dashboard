import { describe, expect, it } from 'vitest';
import type { HookInput } from '@anthropic-ai/claude-agent-sdk';
import { signingHooks } from './main-hooks';
import { CLOCK_HOOKS } from '../workers/stall';
import type { HookTold } from '../workers/session-cli';

describe('signingHooks', () => {
  // The watchdog tells a request unanswered from a call running by these (stall.ts).
  it('signs main\'s clock with the call each tool hook starts or ends', async () => {
    const signed: HookTold[] = [];
    const waits: unknown[] = [];
    const hooks = signingHooks((told, waiting) => { signed.push(told); waits.push(waiting); });
    const run = (event: keyof typeof hooks, input: Record<string, unknown>) => hooks[event]?.[0].hooks[0](
      { hook_event_name: event, ...input } as unknown as HookInput, undefined, { signal: new AbortController().signal },
    );
    await run('UserPromptSubmit', { prompt: 'hi' });
    await run('PreToolUse', { tool_use_id: 'c1', tool_name: 'Bash', tool_input: { command: 'pnpm check' } });
    await run('PostToolUse', { tool_use_id: 'c1' });
    expect(signed).toEqual([{}, { toolStarted: { id: 'c1', name: 'Bash', about: 'pnpm check' } }, { toolEnded: 'c1' }]);
    await run('Stop', { background_tasks: [{ id: 'b1', type: 'shell', command: 'pnpm check' }], session_crons: [] });
    expect(waits).toEqual([undefined, undefined, undefined, { background: 1, scheduled: 0, tasks: ['pnpm check'], shells: 1 }]);
    expect(Object.keys(hooks)).toEqual([...CLOCK_HOOKS]);
  });
});

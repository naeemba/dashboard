import type { HookCallbackMatcher, Options } from '@anthropic-ai/claude-agent-sdk';
import { isRecord } from '../../shared/app/is-record';
import { isTyped } from '../workers/prompt-source';

// How a session hears a worker's report (workers-decision-1): from UserPromptSubmit, which Claude
// Code runs for a report that starts a turn and for one folded into the turn under way. The stream
// carries only the first, so every report main read mid-turn went unheard.

// The opening tag Claude Code wraps a message from another session in, first in the prompt.
const ENVELOPE = /^[^<]*<cross-session-message\b[^>]*\bfrom-name="([^"]+)"/;

// The session that sent the prompt, when it is a message from another session, or undefined. A prompt
// a person typed or the app sent is theirs even when it holds the envelope, pasted from elsewhere.
export function reportSender(input: unknown): string | undefined {
  if (!isRecord(input) || typeof input.prompt !== 'string') return undefined;
  if (isTyped(typeof input.source === 'string' ? input.source : undefined)) return undefined;
  return ENVELOPE.exec(input.prompt)?.[1];
}

// The session's hooks, a worker screen's own kept, with the one that hears each report it reads.
export function withReportsHeard(hooks: Options['hooks'], heard: (sender: string) => void): NonNullable<Options['hooks']> {
  const hearing: HookCallbackMatcher = { hooks: [async (input) => {
    const sender = reportSender(input);
    if (sender !== undefined) heard(sender);
    return {};
  }] };
  return { ...hooks, UserPromptSubmit: [...(hooks?.UserPromptSubmit ?? []), hearing] };
}

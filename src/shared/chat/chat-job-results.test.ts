import { describe, expect, it } from 'vitest';
import { registeredLead, resultText, jobResult } from '../jobs/job-result';
import { registeredBy, screenEntries, withJobResult } from './chat-job-results';
import { applyEvent, EMPTY_TRANSCRIPT, type ChatEntry } from './chat-transcript';

type ToolEntry = Extract<ChatEntry, { kind: 'tool' }>;
const call = (id: string, name: string, output: string, isError = false): ToolEntry => (
  { kind: 'tool', id, name, input: {}, result: { text: output, images: [], isError } }
);
const registered = (job: string, name = 'Bash') => call(`call-${job}`, name, `${registeredLead(job, false)}running now. End your turn now`);
const typed = (job: string) => resultText({ id: job, command: 'pnpm test', folder: '/work/app', log: `/l/${job}`, startedAt: '2026-12-01T10:00:00.000Z', endedAt: '2026-12-01T10:00:58.000Z', exitCode: 0 }, ['ok']);
const result = (job: string) => {
  const read = jobResult(typed(job));
  if (read === null) throw new Error('not a result');
  return read;
};
const prompted = (text: string) => ({ kind: 'prompt' as const, content: [{ type: 'text' as const, text }], id: text });

describe('registeredBy', () => {
  it('reads the job a command or the job_run tool registered, and nothing else', () => {
    expect(registeredBy(registered('j7'))).toBe('j7');
    expect(registeredBy(registered('j7', 'mcp__dashboard__job_run'))).toBe('j7');
    expect(registeredBy(registered('j7', 'Read'))).toBeNull();
    expect(registeredBy(call('c', 'Bash', `${registeredLead('j7', false)}x`, true))).toBeNull();
  });
});

describe('withJobResult', () => {
  it('gives the result to the call that registered its job, the latest when it was asked twice', () => {
    const entries: ChatEntry[] = [registered('j7'), { kind: 'text', text: 'waiting' }, registered('j7'), registered('j8')];
    const after = withJobResult(entries, result('j7'));
    expect(after?.[2]).toEqual({ ...entries[2], job: result('j7') });
    expect(after?.filter((entry) => entry.kind === 'tool' && entry.job !== undefined)).toHaveLength(1);
  });

  it('leaves a result whose registration is not in the conversation to a card of its own', () => {
    expect(withJobResult([registered('j8')], result('j7'))).toBeNull();
  });
});

describe('a job in the conversation', () => {
  it('is one card: the registration takes the result, which keeps only its turn start and is not drawn', () => {
    const { entries } = applyEvent({ ...EMPTY_TRANSCRIPT, entries: [registered('j7')] }, prompted(typed('j7')));
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ kind: 'tool', job: { id: 'j7', ended: 'exit 0 after 58s' } });
    expect(entries[1]).toMatchObject({ kind: 'event', startsTurn: true, drawnOnCall: true });
    expect(screenEntries(entries)).toEqual([entries[0]]);
  });

  it('is the result\'s own card when its registration is not in the conversation', () => {
    const alone = applyEvent(EMPTY_TRANSCRIPT, prompted(typed('j7'))).entries;
    expect(screenEntries(alone)).toBe(alone);
    expect(alone[0]).toMatchObject({ kind: 'event', job: { id: 'j7' } });
    expect(alone[0]).not.toHaveProperty('drawnOnCall');
  });
});

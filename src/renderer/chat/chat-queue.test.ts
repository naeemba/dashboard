import { describe, expect, it } from 'vitest';
import { promptParts, queuedText, withdrawable } from './chat-queue';
import { doneReport } from '../../shared/workers/done-report';
import { resultText } from '../../shared/jobs/job-result';
import { MAYBE_REPEATED, sessionMessageText } from '../../shared/chat/session-message';
import { heldNoticesText } from '../../shared/chat/held-notices';

// A worker's `pane status` line, as a notice carries it.
const ROW = '2:1\tterminal 2\tdone\t/work/api';

const queued = [{ id: 'a', content: [{ type: 'text' as const, text: 'first' }] }, { id: 'b', content: [{ type: 'text' as const, text: 'second' }] }];

describe('promptParts', () => {
  it('splits a prompt into its text and its images', () => {
    expect(promptParts([
      { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAA' } },
      { type: 'text', text: 'look' },
    ])).toEqual({ text: 'look', images: [{ mediaType: 'image/png', data: 'AAA' }] });
  });
});

describe('withdrawable', () => {
  it('takes back the last queued prompt from an empty box', () => expect(withdrawable(queued, '', 0)?.id).toBe('b'));
  it('leaves a draft alone', () => expect(withdrawable(queued, 'half typed', 0)).toBeNull());
  it('leaves attached images alone', () => expect(withdrawable(queued, '', 1)).toBeNull());
  it('has nothing to take with nothing queued', () => expect(withdrawable([], '', 0)).toBeNull());
  it('skips the app\'s notice that a worker stopped', () => {
    const notice = { id: 'c', content: [{ type: 'text' as const, text: doneReport('api-terminal-2', '2:1', ROW) }] };
    expect(withdrawable([...queued, notice], '', 0)?.id).toBe('b');
    expect(withdrawable([notice], '', 0)).toBeNull();
  });
  it('skips a worker\'s notice carrying the app\'s held notices, and never puts them in the box', () => {
    const held = { type: 'text' as const, text: heldNoticesText(['The review of "A" started on pull request #12 in pane 0:3.']) };
    const notice = { id: 'c', content: [held, { type: 'text' as const, text: doneReport('api-terminal-2', '2:1', ROW) }] };
    expect(withdrawable([...queued, notice], '', 0)?.id).toBe('b');
    expect(promptParts([held, { type: 'text', text: 'hi' }]).text).toBe('hi');
  });
  it('skips another session\'s message, and never puts the app\'s mark of a repeat in the box', () => {
    const message = { id: 'e', content: [{ type: 'text' as const, text: sessionMessageText('main-api', 'and you?') }, { type: 'text' as const, text: MAYBE_REPEATED }] };
    expect(withdrawable([...queued, message], '', 0)?.id).toBe('b');
    expect(queuedText(promptParts(message.content).text)).toBe('Message from main-api: and you?');
  });
  it('skips a job\'s result', () => {
    const result = { id: 'd', content: [{ type: 'text' as const, text: resultText({ id: 'j7', command: 'pnpm test', folder: '/w', log: '/l' }, []) }] };
    expect(withdrawable([...queued, result], '', 0)?.id).toBe('b');
  });
});

describe('queuedText', () => {
  it('draws a job\'s result as its title, anything else as it is', () => {
    const job = { id: 'j7', command: 'pnpm test', folder: '/w', log: '/l', startedAt: '2026-11-30T10:00:00.000Z', endedAt: '2026-11-30T10:00:58.000Z', exitCode: 1 };
    expect(queuedText(resultText(job, ['FAIL a.test.ts']))).toBe('job j7 pnpm test: exit 1 after 58s');
    expect(queuedText('first')).toBe('first');
  });
});

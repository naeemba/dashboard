import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CodeReply } from '../../shared/app/bridge';
import { off } from '../../shared/testing/features-off';
import { createCodeDoor } from './code-door';

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));
beforeEach(() => off.clear());

const PROJECT = '/work/api';

function door({ chosen = true, reply = async () => 'opened', hasCode = async () => true }: {
  chosen?: boolean; reply?: () => Promise<CodeReply>; hasCode?: () => Promise<boolean>;
} = {}) {
  const calls: unknown[][] = [];
  const code = createCodeDoor({
    openFileInCode: (...asked) => { calls.push(['code', ...asked]); return reply(); }, hasCode,
  }, () => chosen, { onNotice: (message) => calls.push(['notice', message]), onError: (message) => calls.push(['error', message]) });
  return { code, calls };
}

describe('createCodeDoor', () => {
  it('wants a file for VS Code when it is chosen, or nvim is off', () => {
    expect(door().code.wants(PROJECT)).toBe(true);
    expect(door({ chosen: false }).code.wants(PROJECT)).toBe(false);
    off.add('editor');
    expect(door({ chosen: false }).code.wants(PROJECT)).toBe(true);
  });

  it('opens a file at its line, and leaves one that is gone to the caller, unsaid', async () => {
    const { code, calls } = door();
    expect(await code.open(PROJECT, `${PROJECT}/a.ts`, 4)).toBe(true);
    expect(calls).toEqual([['code', PROJECT, `${PROJECT}/a.ts`, 4]]);
    const gone = door({ reply: async () => 'missing' });
    expect(await gone.code.open(PROJECT, `${PROJECT}/a.ts`)).toBe(false);
    expect(gone.calls).toEqual([['code', PROJECT, `${PROJECT}/a.ts`, null]]);
  });

  it('says once why VS Code did not take it, and nothing when it was never chosen', async () => {
    const refused = { reply: async () => ({ refused: 'no code here' }) };
    const { code, calls } = door(refused);
    expect(await code.open(PROJECT, `${PROJECT}/a.ts`)).toBe(false);
    expect(await code.open(PROJECT, `${PROJECT}/a.ts`)).toBe(false);
    expect(calls.filter(([kind]) => kind === 'notice')).toEqual([['notice', 'Not opened in VS Code, as Settings asks. no code here']]);
    off.add('editor');
    const unchosen = door({ ...refused, chosen: false });
    expect(await unchosen.code.open(PROJECT, `${PROJECT}/a.ts`)).toBe(false);
    expect(unchosen.calls.filter(([kind]) => kind === 'notice')).toEqual([]);
  });

  it('reports a VS Code that failed, and opens the file nowhere else', async () => {
    const { code, calls } = door({ reply: () => Promise.reject(new Error('gone')) });
    expect(await code.open(PROJECT, `${PROJECT}/a.ts`)).toBe(true);
    expect(calls[1][1]).toMatch(/^Could not open VS Code: /);
  });

  it('has an editor with nvim on, or VS Code here', async () => {
    const none = { hasCode: async () => false };
    expect(await door(none).code.hasEditor(PROJECT)).toBe(true);
    off.add('editor');
    expect(await door(none).code.hasEditor(PROJECT)).toBe(false);
    expect(await door().code.hasEditor(PROJECT)).toBe(true);
    expect(await door({ hasCode: () => Promise.reject(new Error('gone')) }).code.hasEditor(PROJECT)).toBe(false);
  });
});

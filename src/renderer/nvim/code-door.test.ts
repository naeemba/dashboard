import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Refused } from '../../shared/app/bridge';
import type { ExplorerPlace } from '../../shared/drawer/changes';
import { off } from '../../shared/testing/features-off';
import { codeRoot, createCodeDoor } from './code-door';

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));
beforeEach(() => off.clear());

const PROJECT = '/work/api';
const WORKTREE = `${PROJECT}/.worktrees/fix`;

describe('codeRoot', () => {
  it('is the innermost folder holding the file, or the project', () => {
    const folders = [PROJECT, WORKTREE, '/work/api-other'];
    expect(codeRoot(PROJECT, folders, `${WORKTREE}/src/a.ts`)).toBe(WORKTREE);
    expect(codeRoot(PROJECT, folders, WORKTREE)).toBe(WORKTREE);
    expect(codeRoot(PROJECT, folders, `${PROJECT}/src/a.ts`)).toBe(PROJECT);
    expect(codeRoot(PROJECT, folders, '/etc/hosts')).toBe(PROJECT);
  });
});

function door({ chosen = true, reply = async () => null, hasCode = async () => true, places = async () => [] }: {
  chosen?: boolean; reply?: () => Promise<Refused | null>; hasCode?: () => Promise<boolean>; places?: () => Promise<ExplorerPlace[]>;
} = {}) {
  const calls: unknown[][] = [];
  const code = createCodeDoor({
    openCode: (...asked) => { calls.push(['code', ...asked]); return reply(); }, hasCode, explorerPlaces: places,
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

  it('opens a file at its line in its worktree\'s window, and the project\'s own folder alone', async () => {
    const { code, calls } = door({ places: async () => [{ path: WORKTREE, branch: 'fix', panes: [] }] });
    expect(await code.open(PROJECT, `${WORKTREE}/a.ts`, 4)).toBe(true);
    expect(await code.open(PROJECT, PROJECT)).toBe(true);
    expect(calls).toEqual([['code', WORKTREE, 'a.ts', 4], ['code', PROJECT, null, null]]);
  });

  it('opens in the project when its worktrees cannot be listed', async () => {
    const { code, calls } = door({ places: () => Promise.reject(new Error('no git')) });
    await code.open(PROJECT, `${PROJECT}/a.ts`);
    expect(calls).toEqual([['code', PROJECT, 'a.ts', null]]);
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

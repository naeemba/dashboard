import { readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { leaveHook, takeHooksLeft } from './hooks-left';
import { askRunningApp } from './session-socket';

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

const words = (userData: string, projectPath: string) => new Map([...takeHooksLeft(userData, projectPath)].map(([index, { args }]) => [index, args]));

describe('the hooks a terminal worker ran while no app was there', () => {
  it('are the last of each pane, taken once, with its project', () => {
    const userData = temporaryFolder('hooks-');
    leaveHook(userData, ['notify', '3:1', 'running'], '/work/api');
    leaveHook(userData, ['notify', '3:1', 'done', '--background', '0'], '/work/api');
    leaveHook(userData, ['failed', '3:2', '--project', '/work/api'], '/work/api');
    leaveHook(userData, ['notify', '4:1', 'done'], '/work/web');
    expect(words(userData, '/work/api')).toEqual(new Map([[1, ['notify', '3:1', 'done', '--background', '0']], [2, ['failed', '3:2', '--project', '/work/api']]]));
    expect(takeHooksLeft(userData, '/work/api').size).toBe(0);
    expect(takeHooksLeft(userData, '/work/web').size).toBe(1);
  });

  it('are no command but a hook\'s, and none from outside a pane', () => {
    const userData = temporaryFolder('hooks-');
    leaveHook(userData, ['release', '3:1'], '/work/api');
    leaveHook(userData, ['notify', '3:1', 'done'], undefined);
    expect(readdirSync(userData)).toEqual([]);
  });

  it('passes over a file that is not one it wrote', () => {
    const userData = temporaryFolder('hooks-');
    leaveHook(userData, ['notify', '3:1', 'done'], '/work/api');
    for (const [name, text] of [['a', '{'], ['b', '[]'], ['c', '{"projectPath":"/work/api","index":2,"args":[1],"at":1}']]) writeFileSync(path.join(userData, 'hooks-left', `${name}.json`), text);
    expect([...takeHooksLeft(userData, '/work/api').keys()]).toEqual([1]);
  });

  it('are left by the command itself when no app answers', async () => {
    const userData = temporaryFolder('hooks-');
    for (const [name, value] of Object.entries({ DASHBOARD_USER_DATA: userData, DASHBOARD_PANE_PROJECT: '/work/api', DASHBOARD_SOCKET: path.join(userData, 'gone.sock') })) vi.stubEnv(name, value);
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(await askRunningApp(['notify', '3:1', 'done'])).toBe(1);
    expect(words(userData, '/work/api')).toEqual(new Map([[1, ['notify', '3:1', 'done']]]));
  });
});

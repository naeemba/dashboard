import { describe, expect, it } from 'vitest';
import type { WorktreeRemoval } from '../../../shared/app/bridge';
import { worktreeActions } from './worktree-actions';

// How each door takes a refusal. Every input here is one the actions refuse before touching git.
function actions(removal: WorktreeRemoval = { ok: true, message: '', dirty: [] }) {
  return worktreeActions({
    remove: async () => removal,
    queue: async (_projectPath, run) => run(),
    log: () => {},
  });
}

describe('worktreeActions', () => {
  it('throws a refused make rather than answering a worktree that was never made', async () => {
    await expect(actions().makeThrowaway('/code/api', '')).rejects.toThrow('the worktree to make was not one the app could read');
  });

  it('answers a refused removal of a finished worktree as a plain failure with no files', async () => {
    expect(await actions().removeFinished('')).toEqual({
      ok: false, message: 'the worktree to remove was not one the app could read', dirty: [],
    });
  });

  it('throws a failed throwaway removal, naming the folder when git said nothing', async () => {
    await expect(actions({ ok: false, message: '', dirty: ['a.ts'] }).throwawayPorts.removeWorktree('/w/fix', '/code/api'))
      .rejects.toThrow('/w/fix has changes');
  });
});

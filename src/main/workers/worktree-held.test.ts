import { describe, expect, it } from 'vitest';
import { worktreeHeldText } from './worktree-held';

describe('worktreeHeldText', () => {
  it('names the next command for an idle holder, and says a working one is at work', () => {
    expect(worktreeHeldText('6:1', '/w/x', 'done')).toBe('6:1 is idle (done) and holds /w/x: pane send 6:1 to continue it, or pane release 6:1');
    expect(worktreeHeldText('6:1', '/w/x', 'running')).toBe('6:1 already has an agent at work in /w/x');
    expect(worktreeHeldText('6:1', '/w/x', undefined)).toBe('6:1 already has an agent at work in /w/x');
  });
});

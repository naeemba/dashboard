import { describe, expect, it } from 'vitest';
import { shortCommand } from './short-command';

describe('shortCommand', () => {
  it('names the command a wait loop leads into, not the loop or the trim on its output', () => {
    const line = 'while pgrep -f \'pr land 15(89|91|94|96|87)\' >/dev/null; do sleep 60; done; node "$DASHBOARD_COMMAND" pr land 1598 2>&1 | tail -3';
    expect(shortCommand(line)).toBe('pr land 1598');
  });

  it('names a script by its file and leaves out flags, a cd before it and variables set for it', () => {
    expect(shortCommand('cd /tmp/x && CI=1 node scripts/performance/screenshot.mjs shots/a.png --settle 20')).toBe('screenshot.mjs shots/a.png 20');
    expect(shortCommand('gh pr checks 12 --watch')).toBe('gh pr checks 12');
    expect(shortCommand('pnpm dev')).toBe('pnpm dev');
  });

  it('keeps at most four words', () => {
    expect(shortCommand('pnpm vitest run src/a.test.ts src/b.test.ts')).toBe('pnpm vitest run src/a.test.ts');
  });

  it('falls back to the line cut short when no command in it names anything', () => {
    expect(shortCommand('sleep 600')).toBe('sleep 600');
    expect(shortCommand(`sleep ${'9'.repeat(80)}`)).toHaveLength(60);
  });
});

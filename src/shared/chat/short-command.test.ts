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

  it('reads quotes and escapes as bash does, and names what a loop or test leads into', () => {
    expect(shortCommand("grep -q 'don'\\''t' build.log || pnpm build")).toBe('pnpm build');
    expect(shortCommand('for f in a b; do pnpm test $f; done')).toBe('pnpm test $f');
    expect(shortCommand('[[ -f out.log ]] && pnpm build')).toBe('pnpm build');
    expect(shortCommand('case $1 in a) make;; esac')).toBe('make');
    expect(shortCommand('sleep 5 2>&1')).toBe('sleep 5 2>&1');
    expect(shortCommand('pnpm test > test.log 2>&1')).toBe('pnpm test');
  });

  it('keeps at most four words', () => {
    expect(shortCommand('pnpm vitest run src/a.test.ts src/b.test.ts')).toBe('pnpm vitest run src/a.test.ts');
  });

  it('falls back to the line cut short when no command in it names anything', () => {
    expect(shortCommand('sleep 600')).toBe('sleep 600');
    expect(shortCommand(`sleep ${'9'.repeat(80)}`)).toHaveLength(60);
  });
});

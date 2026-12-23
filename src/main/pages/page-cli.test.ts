import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runPageCommand } from './page-cli';

// As this platform spells it: a backslash path on Windows.
const GENERAL = join('/home/me', '.dashboard/pages/general.md');
const files: Record<string, string> = {
  [GENERAL]: '# General\n\n- [ ] one {% ask="How?" %}\n',
  '/tmp/broken.md': '# Plan\n\n{% chart /%}\n',
};
const read = (file: string) => files[file] ?? null;

describe('dashboard page check', () => {
  it('looks a bare name up in the pages folder and says it is ok', () => {
    expect(runPageCommand(['check', 'general.md'], '/home/me/.dashboard/pages', '/home/me', read))
      .toEqual({ code: 0, out: `${GENERAL}: ok`, error: '' });
  });

  it('reads ~/ as the home folder, as the tool goes through no shell', () => {
    expect(runPageCommand(['check', '~/.dashboard/pages/general.md'], '/p', '/home/me', read).out)
      .toBe(`${GENERAL}: ok`);
  });

  it('prints each error on its line and exits 1', () => {
    expect(runPageCommand(['check', '/tmp/broken.md'], '/home/me/.dashboard/pages', '/home/me', read))
      .toEqual({ code: 1, out: "/tmp/broken.md:3: Undefined tag: 'chart'", error: '' });
  });

  it('refuses a missing file and a wrong verb', () => {
    expect(runPageCommand(['check', 'gone.md'], '/p', '/home/me', read).code).toBe(2);
    expect(runPageCommand(['list'], '/p', '/home/me', read).code).toBe(2);
  });
});

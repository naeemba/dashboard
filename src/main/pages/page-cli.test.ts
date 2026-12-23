import { describe, expect, it } from 'vitest';
import { runPageCommand } from './page-cli';

const files: Record<string, string> = {
  '/home/me/.dashboard/pages/general.md': '# General\n\n- [ ] one {% ask="How?" %}\n',
  '/tmp/broken.md': '# Plan\n\n{% chart /%}\n',
};
const read = (file: string) => files[file] ?? null;

describe('dashboard page check', () => {
  it('looks a bare name up in the pages folder and says it is ok', () => {
    expect(runPageCommand(['check', 'general.md'], '/home/me/.dashboard/pages', read))
      .toEqual({ code: 0, out: '/home/me/.dashboard/pages/general.md: ok', error: '' });
  });

  it('prints each error on its line and exits 1', () => {
    expect(runPageCommand(['check', '/tmp/broken.md'], '/home/me/.dashboard/pages', read))
      .toEqual({ code: 1, out: "/tmp/broken.md:3: Undefined tag: 'chart'", error: '' });
  });

  it('refuses a missing file and a wrong verb', () => {
    expect(runPageCommand(['check', 'gone.md'], '/p', read).code).toBe(2);
    expect(runPageCommand(['list'], '/p', read).code).toBe(2);
  });
});

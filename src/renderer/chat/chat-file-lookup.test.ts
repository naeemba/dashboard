import { describe, expect, it } from 'vitest';
import type { ChatFile } from '../../shared/app/bridge';
import { fileLookup, MISSING_FOR, type Known } from './chat-file-lookup';

describe('fileLookup', () => {
  const file: ChatFile = { file: '/p/src/a.ts', folder: '/p' };

  function lookup(exists: Set<string>) {
    const asked: string[][] = [];
    let time = 0;
    const find = (paths: string[]) => {
      asked.push(paths);
      return Promise.resolve(paths.map((each) => (exists.has(each) ? { ...file, file: `/p/${each}` } : null)));
    };
    const look = fileLookup(find, () => time);
    const answers = (paths: string[], recheck = false) => new Promise<Known>((resolve) => look(paths, '/p', resolve, recheck));
    return { asked, answers, wait: (milliseconds: number) => { time += milliseconds; } };
  }

  it('asks once per path while main answers, and keeps a found file', async () => {
    const { asked, answers } = lookup(new Set(['src/a.ts']));
    const [first, second] = await Promise.all([answers(['src/a.ts', 'src/a.ts']), answers(['src/a.ts'])]);
    expect(first('src/a.ts')).toEqual({ ...file, file: '/p/src/a.ts' });
    expect(second('src/a.ts')).toEqual({ ...file, file: '/p/src/a.ts' });
    await answers(['src/a.ts']);
    expect(asked).toEqual([['src/a.ts']]);
  });

  it('asks again about a path answered null on a later drawing', async () => {
    const exists = new Set<string>();
    const { asked, answers, wait } = lookup(exists);
    expect((await answers(['docs/export.md']))('docs/export.md')).toBeNull();
    await answers(['docs/export.md']);
    expect(asked).toHaveLength(1);
    exists.add('docs/export.md');
    wait(MISSING_FOR);
    expect((await answers(['docs/export.md']))('docs/export.md')).toEqual({ ...file, file: '/p/docs/export.md' });
    expect(asked).toHaveLength(2);
  });

  it('asks again about a path answered null when its call is drawn with its result, inside MISSING_FOR', async () => {
    const exists = new Set<string>();
    const { asked, answers } = lookup(exists);
    expect((await answers(['docs/export.md']))('docs/export.md')).toBeNull();
    exists.add('docs/export.md');
    expect((await answers(['docs/export.md'], true))('docs/export.md')).toEqual({ ...file, file: '/p/docs/export.md' });
    expect(asked).toHaveLength(2);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { RETRY_MS, projectWebAddress, projectWebAddresses, pullRequestAddress, type ProjectWebAddress } from './project-web-address';

const github: ProjectWebAddress = { forge: 'github', url: 'https://github.com/o/r' };

describe('pullRequestAddress', () => {
  it('is a pull on GitHub and a merge request on GitLab', () => {
    expect(pullRequestAddress(github, 9)).toBe('https://github.com/o/r/pull/9');
    expect(pullRequestAddress({ forge: 'gitlab', url: 'https://git.arr.lan/g/p' }, 9)).toBe('https://git.arr.lan/g/p/-/merge_requests/9');
  });
});

describe('projectWebAddress', () => {
  function runner(remote: string, answers: Record<string, string>) {
    return (async (program: string, programArguments: string[]) => {
      if (program === 'git') return programArguments.includes('get-url') ? remote : 'origin';
      return answers[program];
    }) as never;
  }

  it('asks gh on GitHub and glab on GitLab, without a trailing slash', async () => {
    expect(await projectWebAddress(runner('git@github.com:o/r.git', { gh: 'https://github.com/o/r\n' }), '/p', 1)).toEqual(github);
    expect(await projectWebAddress(runner('git@git.arr.lan:g/p.git', { glab: '{"web_url":"https://git.arr.lan/g/p/"}' }), '/p', 1))
      .toEqual({ forge: 'gitlab', url: 'https://git.arr.lan/g/p' });
  });

  it('throws when the forge names none', async () => {
    await expect(projectWebAddress(runner('git@git.arr.lan:g/p.git', { glab: '{}' }), '/p', 1)).rejects.toThrow('no web address');
  });
});

describe('projectWebAddresses', () => {
  it('asks once, has the board read again, then builds every address', async () => {
    let asked = 0;
    const changed: string[] = [];
    const addressOf = projectWebAddresses(async () => { asked++; return github; }, (path) => changed.push(path));
    expect(addressOf('/p', 1)).toBeNull();
    expect(addressOf('/p', 2)).toBeNull();
    await Promise.resolve();
    expect(changed).toEqual(['/p']);
    expect(addressOf('/p', 3)).toBe('https://github.com/o/r/pull/3');
    expect(asked).toBe(1);
  });

  it('asks again a minute after a failed ask, not on the next read', async () => {
    vi.useFakeTimers();
    try {
      let asked = 0;
      const addressOf = projectWebAddresses(async () => { asked++; throw new Error('offline'); }, () => undefined);
      addressOf('/p', 1);
      await vi.advanceTimersByTimeAsync(RETRY_MS - 1);
      addressOf('/p', 1);
      expect(asked).toBe(1);
      await vi.advanceTimersByTimeAsync(1);
      addressOf('/p', 1);
      expect(asked).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

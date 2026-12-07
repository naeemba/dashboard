import { describe, expect, it } from 'vitest';
import { parseArguments, rawUrl, shotFiles, treeLines } from './screenshot-plan.mjs';

describe('parseArguments', () => {
  it('takes the file, then every key, and shoots both themes by default', () => {
    expect(parseArguments(['open.png', 'Alt+Q', 'ArrowDown'])).toEqual({
      out: 'open.png', chords: ['Alt+Q', 'ArrowDown'], themes: ['default', 'mocha'], settle: 10, push: undefined,
    });
  });

  it('reads the options wherever they stand', () => {
    expect(parseArguments(['--theme', 'mocha', 'open.png', '--push', 'usage-popup', 'x', '--settle', '3']))
      .toMatchObject({ out: 'open.png', chords: ['x'], themes: ['mocha'], settle: 3, push: 'usage-popup' });
  });

  it('refuses a file that is not a png, an unknown theme and an option with no value', () => {
    expect(() => parseArguments(['open.jpg'])).toThrow('usage');
    expect(() => parseArguments(['open.png', '--theme', 'latte'])).toThrow('not an option');
    expect(() => parseArguments(['open.png', '--push'])).toThrow('needs a value');
  });
});

describe('shotFiles', () => {
  it('writes the file named for one theme and names each file for two', () => {
    expect(shotFiles('a/open.png', ['mocha'])).toEqual([{ theme: 'mocha', file: 'a/open.png' }]);
    expect(shotFiles('a/open.png', ['default', 'mocha']).map((shot) => shot.file)).toEqual(['a/default-open.png', 'a/mocha-open.png']);
    expect(shotFiles('open.png', ['default', 'mocha'])[0].file).toBe('default-open.png');
  });
});

describe('treeLines', () => {
  it('keeps the branch files and replaces one of the same name', () => {
    const existing = ['100644 blob aaa\tdefault.png', '100644 blob bbb\tmocha.png', ''];
    expect(treeLines(existing, [{ name: 'mocha.png', blob: 'ccc' }])).toEqual(['100644 blob aaa\tdefault.png', '100644 blob ccc\tmocha.png']);
  });
});

describe('rawUrl', () => {
  it('reads the repository from an ssh or https remote', () => {
    const url = 'https://raw.githubusercontent.com/owner/app/screenshots/x/a.png';
    expect(rawUrl('git@github.com:owner/app.git', 'screenshots/x', 'a.png')).toBe(url);
    expect(rawUrl('https://github.com/owner/app', 'screenshots/x', 'a.png')).toBe(url);
    expect(rawUrl('git@github.com-work:owner/app.git', 'screenshots/x', 'a.png')).toBe(url);
    expect(rawUrl('git@gitlab.com:owner/app.git', 'screenshots/x', 'a.png')).toBeNull();
  });
});

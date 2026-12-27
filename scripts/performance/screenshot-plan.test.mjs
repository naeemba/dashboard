import { describe, expect, it } from 'vitest';
import { parseArguments, rawUrl, shotFiles, treeLines } from './screenshot-plan.mjs';

describe('parseArguments', () => {
  it('takes the file, then every key, and shoots both themes at the window\'s width by default', () => {
    expect(parseArguments(['open.png', 'Alt+Q', 'ArrowDown'])).toEqual({
      out: 'open.png', steps: [{ press: 'Alt+Q' }, { press: 'ArrowDown' }], width: undefined, themes: ['default', 'mocha'], look: 'today', settle: 10, push: undefined,
    });
  });

  it('keeps typed text and waits in order among the keys', () => {
    expect(parseArguments(['task.png', 'Alt+Q', '--type', 'run the tests', 'Enter', '--wait', '20', '--width', '900'])).toMatchObject({
      steps: [{ press: 'Alt+Q' }, { type: 'run the tests' }, { press: 'Enter' }, { wait: 20 }], width: 900,
    });
  });

  it('reads the options wherever they stand', () => {
    expect(parseArguments(['--theme', 'mocha', 'open.png', '--push', 'usage-popup', 'x', '--settle', '3', '--look', 'v3']))
      .toMatchObject({ look: 'v3', out: 'open.png', steps: [{ press: 'x' }], themes: ['mocha'], settle: 3, push: 'usage-popup' });
  });

  it('shoots a light theme alone, or beside the default', () => {
    expect(parseArguments(['open.png', '--theme', 'light']).themes).toEqual(['light']);
    expect(parseArguments(['open.png', '--theme', 'dark-and-light']).themes).toEqual(['default', 'light']);
  });

  it('refuses a file that is not a png, an unknown theme, a bad width or wait and an option with no value', () => {
    expect(() => parseArguments(['open.jpg'])).toThrow('usage');
    expect(() => parseArguments(['open.png', '--theme', 'latte'])).toThrow('not an option');
    expect(() => parseArguments(['open.png', '--look', 'v4'])).toThrow('not an option');
    expect(() => parseArguments(['open.png', '--push'])).toThrow('needs a value');
    expect(() => parseArguments(['open.png', '--width', 'narrow'])).toThrow('not an option');
    expect(() => parseArguments(['open.png', '--width', '900.5'])).toThrow('not an option');
    expect(() => parseArguments(['open.png', '--wait', '-1'])).toThrow('not an option');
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

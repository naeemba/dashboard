import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { codeOf, sourceFiles } from '../testing/source-files';
import { cacheHome, configHome } from './config-home';

describe('configHome', () => {
  it('is XDG_CONFIG_HOME when set, and ~/.config when it is unset or empty', () => {
    expect(configHome({ XDG_CONFIG_HOME: '/elsewhere' }, '/home/me')).toBe('/elsewhere');
    expect(configHome({ XDG_CONFIG_HOME: '' }, '/home/me')).toBe(path.join('/home/me', '.config'));
    expect(configHome({}, '/home/me', path.posix.join)).toBe('/home/me/.config');
  });

  // A second copy of the fallback is how the packaged .env once drifted from settings.json's folder.
  it('is the only place in src/main that reads XDG_CONFIG_HOME or names .config', () => {
    const copies = sourceFiles('src/main').filter((file) => file !== 'src/main/app/config-home.ts'
      && /XDG_CONFIG_HOME|['"`/]\.config['"`/]/.test(codeOf(file)));
    expect(copies).toEqual([]);
  });
});

describe('cacheHome', () => {
  it('is XDG_CACHE_HOME when set, and ~/.cache when it is unset or empty', () => {
    expect(cacheHome({ XDG_CACHE_HOME: '/elsewhere' }, '/home/me')).toBe('/elsewhere');
    expect(cacheHome({ XDG_CACHE_HOME: '' }, '/home/me')).toBe(path.join('/home/me', '.cache'));
  });

  it('is the only place in src/main that reads XDG_CACHE_HOME', () => {
    expect(sourceFiles('src/main').filter((file) => file !== 'src/main/app/config-home.ts' && codeOf(file).includes('XDG_CACHE_HOME'))).toEqual([]);
  });
});

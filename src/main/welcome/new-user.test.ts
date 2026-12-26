import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../shared/settings/settings';
import { builtInThemeOf } from '../../shared/settings/theme-choice';
import { projectsFilePath } from '../projects/projects-file';
import { isNewUser, withFirstTheme } from './new-user';

describe('a new user', () => {
  const machine = { userData: path.resolve('/data'), home: path.resolve('/home/ada'), platform: 'linux', environment: {} };

  it('has no settings, no projects and no records, as every machine that ran 2.x has', () => {
    const newWith = (...files: string[]): boolean => isNewUser(machine, (file) => files.includes(file));
    expect(newWith()).toBe(true);
    expect(newWith(path.join(machine.userData, 'whats-new.json'))).toBe(true);
    for (const file of [
      path.join(machine.home, '.config', 'dashboard', 'settings.json'), path.join(machine.userData, 'recents.json'),
      projectsFilePath(), path.join(machine.userData, 'dashboard.sqlite'),
    ]) expect(newWith(file), file).toBe(false);
  });

  it('starts as dark or as light as the computer', () => {
    const themeWhen = (isDark: boolean) => builtInThemeOf(withFirstTheme(defaultSettings(false), isDark).theme)?.id;
    expect([themeWhen(true), themeWhen(false)]).toEqual(['near-black', 'github-light']);
  });
});

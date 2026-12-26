import { existsSync } from 'node:fs';
import path from 'node:path';
import type { Settings } from '../../shared/settings/settings';
import { namedThemeColours } from '../../shared/settings/theme-choice';
import { RECENTS_FILE } from '../app/projects';
import { projectsFilePath } from '../projects/projects-file';
import { recordsFile } from '../records/records-file';
import { settingsFilePath } from '../settings/settings-store';

// Whether nobody used the app here before: no settings, no projects, no records. Asked before the launch
// writes the first of them. That is also why it is true once in all, and never where 2.x ran.
export function isNewUser(
  { userData, home, platform, environment }: { userData: string; home: string; platform: string; environment: NodeJS.ProcessEnv },
  exists: (file: string) => boolean = existsSync,
): boolean {
  const kept = [settingsFilePath(environment, home), path.join(userData, RECENTS_FILE), projectsFilePath(), recordsFile(userData, home, platform)];
  return !kept.some(exists);
}

// A new user has chosen no theme, so the app opens as dark or as light as the computer.
export function withFirstTheme(settings: Settings, isDark: boolean): Settings {
  const colours = namedThemeColours(isDark ? 'near-black' : 'github-light');
  return colours === undefined ? settings : { ...settings, theme: { ...colours } };
}

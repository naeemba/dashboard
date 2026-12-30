import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { skillRefresh } from './refresh-skills';
import { skillFile } from './skill-folder';

function machine(elsewhere?: string): { home: string; refresh: (claudeStarts?: boolean) => void; warnings: string[] } {
  const [home, build, userData] = ['home', 'build', 'user-data'].map((name) => temporaryFolder(`refresh-skills-${name}-`));
  for (const name of ['create-task-cli-entry.js', 'board-cli-entry.js']) writeFileSync(join(build, name), 'program');
  const warnings: string[] = [];
  return { home, warnings, refresh: skillRefresh({ packaged: true, home, claudeFolder: elsewhere ?? join(home, '.claude'), userData }, build, (message) => warnings.push(message)) };
}

it('writes nothing in the home folder of a person with no Claude, and the skills once Claude is there', () => {
  const { home, refresh, warnings } = machine();
  refresh();
  expect(readdirSync(home)).toEqual([]);
  mkdirSync(join(home, '.claude'));
  refresh();
  expect(existsSync(skillFile(home, 'adopt-docs'))).toBe(true);
  expect(warnings).toEqual([]);
});

const guard = (home: string): string => join(home, '.claude', 'dashboard', 'board.js');

it('writes the guard the app\'s sessions run for a person whose Claude keeps its folder elsewhere', () => {
  const { home, refresh } = machine(temporaryFolder('refresh-skills-configuration-'));
  refresh();
  expect(existsSync(guard(home))).toBe(true);
});

it('writes the guard before a Claude session starts, with no folder of Claude\'s yet', () => {
  const { home, refresh } = machine();
  refresh(true);
  expect(existsSync(guard(home))).toBe(true);
});

import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { skillRefresh } from './refresh-skills';
import { skillFile } from './skill-folder';

function machine(): { home: string; refresh: () => void; warnings: string[] } {
  const [home, build, userData] = ['home', 'build', 'user-data'].map((name) => temporaryFolder(`refresh-skills-${name}-`));
  for (const name of ['create-task-cli-entry.js', 'board-cli-entry.js']) writeFileSync(join(build, name), 'program');
  const warnings: string[] = [];
  return { home, warnings, refresh: skillRefresh({ packaged: true, home, userData }, build, (message) => warnings.push(message)) };
}

it('writes nothing in the home folder of a person with no Claude, and the skills once Claude is there', () => {
  const { home, refresh, warnings } = machine();
  refresh();
  expect(readdirSync(home)).toEqual([]);
  mkdirSync(join(home, '.claude'));
  refresh();
  expect(existsSync(skillFile(home, 'start-task'))).toBe(true);
  expect(warnings).toEqual([]);
});

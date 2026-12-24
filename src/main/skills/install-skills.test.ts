import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { off } from '../../shared/testing/features-off';
import { createTaskScript } from '../board/create-task-install';
import { installSkills } from './install-skills';
import { skillFile, skillFolder } from './skill-folder';
import { temporaryFolder } from '../testing/temporary-folder';

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));

function folder(): string {
  return temporaryFolder('install-skills-');
}

function build(): string {
  const out = folder();
  writeFileSync(join(out, 'create-task-cli-entry.js'), 'program');
  writeFileSync(join(out, 'board-cli-entry.js'), 'program');
  return out;
}

describe('installSkills', () => {
  it('writes /adopt-docs, dashboard-browser and /start-task beside /create-task', () => {
    const home = folder();
    expect(installSkills(home, build())).toEqual([]);
    expect(readFileSync(skillFile(home, 'adopt-docs'), 'utf8')).toMatch(/^---\nname: adopt-docs\n/);
    expect(readFileSync(skillFile(home, 'start-task'), 'utf8')).toMatch(/^---\nname: start-task\n/);
    expect(readFileSync(skillFile(home, 'dashboard-browser'), 'utf8')).toMatch(/^---\nname: dashboard-browser\n/);
    expect(readFileSync(skillFile(home, 'dashboard-pages'), 'utf8')).toMatch(/^---\nname: dashboard-pages\n/);
    expect(existsSync(createTaskScript(home))).toBe(true);
  });

  it('writes no skill of a feature turned off, and the rest', () => {
    off.add('browser').add('board');
    const home = folder();
    expect(installSkills(home, build())).toEqual([]);
    expect(existsSync(skillFile(home, 'dashboard-browser'))).toBe(false);
    expect(existsSync(createTaskScript(home))).toBe(false);
    expect(existsSync(skillFile(home, 'start-task'))).toBe(true);
  });

  // skills-decision-4: /start-task took /work-card's place, so the app's old copy goes.
  it('removes the /work-card it wrote before, and its folder', () => {
    const home = folder();
    mkdirSync(skillFolder(home, 'work-card'), { recursive: true });
    writeFileSync(skillFile(home, 'work-card'), '---\nname: work-card\ndescription: Work the board card with this id, start to finish\n---\n');
    expect(installSkills(home, build())).toEqual([]);
    expect(existsSync(skillFolder(home, 'work-card'))).toBe(false);
  });

  it('leaves a work-card skill of the person\'s own, and a file of theirs beside the app\'s', () => {
    const home = folder();
    const own = '---\nname: work-card\ndescription: my own\n---\n';
    mkdirSync(skillFolder(home, 'work-card'), { recursive: true });
    writeFileSync(skillFile(home, 'work-card'), own);
    installSkills(home, build());
    expect(readFileSync(skillFile(home, 'work-card'), 'utf8')).toBe(own);

    const other = folder();
    mkdirSync(skillFolder(other, 'work-card'), { recursive: true });
    writeFileSync(skillFile(other, 'work-card'), '---\nname: work-card\ndescription: Work the board card with this id\n---\n');
    writeFileSync(join(skillFolder(other, 'work-card'), 'notes.md'), 'mine');
    expect(installSkills(other, build())).toEqual([]);
    expect(existsSync(skillFile(other, 'work-card'))).toBe(false);
    expect(readFileSync(join(skillFolder(other, 'work-card'), 'notes.md'), 'utf8')).toBe('mine');
  });

  it('answers a line, never a throw, when the old /work-card cannot be read', () => {
    const home = folder();
    // A folder where its SKILL.md would be.
    mkdirSync(skillFile(home, 'work-card'), { recursive: true });
    expect(installSkills(home, build())).toEqual([expect.stringMatching(/^work-card not removed: /)]);
  });

  it('installs /adopt-docs when /create-task and the board guard fail, and answers one line for each', () => {
    const home = folder();
    const lines = installSkills(home, join(home, 'no-build'));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^create-task not installed: ENOENT/);
    expect(lines[1]).toMatch(/^board guard not installed: ENOENT/);
    expect(readFileSync(skillFile(home, 'adopt-docs'), 'utf8')).toContain('name: adopt-docs');
  });

  it('answers a line, never a throw, when /adopt-docs cannot be written', () => {
    const home = folder();
    // A file where the skill's folder would go.
    mkdirSync(join(home, '.claude', 'skills'), { recursive: true });
    writeFileSync(join(home, '.claude', 'skills', 'adopt-docs'), '');
    expect(installSkills(home, build())).toEqual([expect.stringMatching(/^adopt-docs not installed: /)]);
  });
});

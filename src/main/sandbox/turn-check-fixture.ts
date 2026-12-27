import { mkdirSync, readdirSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { git } from '../board/create-task-git-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { readGitFacts } from './git-facts';
import { changeLastShown } from './last-shown';
import { addWorktree, write } from './sandbox-fixture';
import type { ClosedPath, SettingsBelow } from './sandbox-rules';
import { putBackLinksLeftBehind, type Found } from './settings-links';
import { turnCheck, type TurnCheck } from './turn-check';

// A project with hooks of its own that git tracks, a worktree, and a home whose agent settings are links.
export function place() {
  const base = temporaryFolder('turn-check-');
  const [project, worktree, home, dotfiles, recordsFolder] = ['project', 'one', 'home/.agent', 'dotfiles', 'records'].map((name) => path.join(base, name));
  git(base, 'init', '--quiet', '-b', 'main', project);
  write(path.join(project, '.githooks/pre-commit'), '#!/bin/sh\nset -e\nlint\n');
  write(path.join(project, 'README.md'), 'one\n');
  git(project, 'add', '.');
  git(project, 'commit', '--quiet', '-m', 'start');
  git(project, 'config', 'core.hooksPath', '.githooks');
  addWorktree(project, 'one', worktree);
  write(path.join(dotfiles, 'settings.json'), '{"theirs":true}\n');
  mkdirSync(home, { recursive: true });
  const settings = path.join(home, 'settings.json');
  symlinkSync('../../dotfiles/settings.json', settings);

  const start = async (folder: string | null, { hookNotice = true, closed = [{ path: settings }] as ClosedPath[], below = null as SettingsBelow['settings'] | null } = {}) => {
    const facts = folder === null ? null : await readGitFacts(folder, { withSubmodules: false });
    const inGit = (...names: string[]): string[] => names.map((name) => path.join(project, '.git', name));
    // As sandbox-rules.ts has them for a worktree and for the main checkout.
    const gitParts = folder === worktree ? inGit('objects', 'refs', 'logs', 'reftable', 'lfs', 'worktrees/one') : folder === null ? [] : [path.join(project, '.git')];
    return turnCheck({
      recordsFolder, git: facts, hookNotice, mayWrite: [home, ...(folder === null ? [] : [folder]), ...gitParts],
      settingsBelow: below === null ? null : { folder: folder ?? home, settings: below },
      settingsFolders: closed.filter((one) => one.made?.kind === 'folder'),
      closed: [...closed, ...(folder === project ? inGit('hooks', 'info', 'worktrees').map((each) => ({ path: each })) : [])],
    });
  };
  return { base, project, worktree, home, dotfiles, recordsFolder, settings, start };
}

export async function looked(check: TurnCheck): Promise<Found[]> {
  const found: Found[] = [];
  await check.look((each) => { found.push(each); return true; });
  return found;
}
export const titles = (found: { title: string }[]): string[] => found.map(({ title }) => title);
export async function putBackLeft(recordsFolder: string): Promise<Found[]> {
  const found: Found[] = [];
  await putBackLinksLeftBehind(recordsFolder, (each) => found.push(each));
  return found;
}
// As a restart of the machine leaves it.
export const endRunner = (recordsFolder: string): void => changeLastShown(recordsFolder, (shown) => { for (const one of shown.heldLinks) one.boot = 'an earlier one'; });
export const setAside = (folder: string): string[] => readdirSync(folder).filter((name) => name.includes('.set-aside-'));

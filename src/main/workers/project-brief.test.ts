import { mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { fileLinksOnly } from '../testing/windows-skips';
import { previewRecipe, projectBrief, projectWorkerLines, RECIPE_LIMIT } from './project-brief';
import { mainPrompt, workerInstructions } from './dispatch';

afterEach(() => { vi.unstubAllEnvs(); });

describe('projectWorkerLines', () => {
  it('says nothing for a project with no brief and no codegraph index', () => {
    const project = temporaryFolder('project-brief-');
    const worktree = temporaryFolder('project-brief-worktree-');
    expect(projectWorkerLines(project, worktree)).toBe('');
  });

  // pragma's main typed the same rules into 16 briefs by hand (2026-12-07).
  it("hands every worker the project's brief, read from its own checkout", () => {
    const project = temporaryFolder('project-brief-');
    const worktree = temporaryFolder('project-brief-worktree-');
    mkdirSync(path.join(project, '.dashboard'));
    writeFileSync(path.join(project, '.dashboard', 'worker-brief.md'), 'The shell is zsh: brace variables before a colon.\n');
    const lines = projectWorkerLines(project, worktree);
    expect(lines).toContain(`This project's standing brief, from .dashboard/worker-brief.md in ${project}:`);
    expect(lines).toContain('The shell is zsh: brace variables before a colon.');
    expect(workerInstructions(project, worktree, 'terminal')).toContain('The shell is zsh: brace variables before a colon.');
  });

  // A sandboxed main can write the folder, and the app that reads it is outside the sandbox.
  fileLinksOnly('follows no link out of the project, of the file or of its folder', () => {
    const outside = temporaryFolder('project-brief-outside-');
    writeFileSync(path.join(outside, 'worker-brief.md'), 'the key\n');
    const [byFile, byFolder] = [temporaryFolder('project-brief-'), temporaryFolder('project-brief-')];
    mkdirSync(path.join(byFile, '.dashboard'));
    symlinkSync(path.join(outside, 'worker-brief.md'), path.join(byFile, '.dashboard', 'worker-brief.md'));
    symlinkSync(outside, path.join(byFolder, '.dashboard'));
    for (const project of [byFile, byFolder]) {
      expect(projectWorkerLines(project, project)).toMatch(/worker-brief\.md in .*:\n\(The app could not read it/);
      expect(projectWorkerLines(project, project)).not.toContain('the key');
    }
  });

  fileLinksOnly('follows a link that stays in the project', () => {
    const project = temporaryFolder('project-brief-');
    mkdirSync(path.join(project, '.dashboard'));
    writeFileSync(path.join(project, 'AGENTS.md'), 'Use pnpm.\n');
    symlinkSync('../AGENTS.md', path.join(project, '.dashboard', 'worker-brief.md'));
    symlinkSync('../AGENTS.md', path.join(project, '.dashboard', 'preview.md'));
    expect(projectWorkerLines(project, project)).toMatch(/Use pnpm\.$/);
    expect(previewRecipe(project)).toMatch(/Use pnpm\.$/);
  });

  // The sandbox hides them from the agent that makes the link, and the app that reads it is outside.
  fileLinksOnly('follows no link in a project that holds the person\'s keys, and still reads a brief that is no link', () => {
    const [home, dotfiles] = [temporaryFolder('project-brief-home-'), temporaryFolder('project-brief-dotfiles-')];
    vi.stubEnv('HOME', home);
    vi.stubEnv('XDG_CONFIG_HOME', path.join(home, '.config'));
    mkdirSync(path.join(dotfiles, 'ssh'));
    symlinkSync(path.join(dotfiles, 'ssh'), path.join(home, '.ssh'));
    mkdirSync(path.join(home, '.config', 'gh'), { recursive: true });
    for (const [project, key] of [[home, '.config/gh/key'], [path.join(home, '.config'), 'gh/key'], [dotfiles, 'ssh/key']]) {
      const brief = path.join(project, '.dashboard', 'worker-brief.md');
      mkdirSync(path.dirname(brief));
      writeFileSync(path.join(project, key), 'the key\n');
      symlinkSync(path.join('..', key), brief);
      expect(projectBrief(project)).toMatch(/:\n\(The app could not read it/);
      rmSync(brief);
      writeFileSync(brief, 'Use pnpm.\n');
      expect(projectBrief(project)).toMatch(/Use pnpm\.$/);
    }
  });

  it('says that a folder stands in the place of the brief', () => {
    const project = temporaryFolder('project-brief-');
    mkdirSync(path.join(project, '.dashboard', 'worker-brief.md'), { recursive: true });
    expect(projectBrief(project)).toMatch(/:\n\(The app could not read it/);
  });

  // As when the main checkout is on a branch without the file.
  fileLinksOnly('says that a brief leads to nothing', () => {
    const project = temporaryFolder('project-brief-');
    mkdirSync(path.join(project, '.dashboard'));
    symlinkSync('../docs/worker-brief.md', path.join(project, '.dashboard', 'worker-brief.md'));
    expect(projectBrief(project)).toMatch(/:\n\(The app could not read it/);
  });

  it('says that a brief is too large, and hands on none of it', () => {
    const project = temporaryFolder('project-brief-');
    mkdirSync(path.join(project, '.dashboard'));
    writeFileSync(path.join(project, '.dashboard', 'worker-brief.md'), 'x'.repeat(256 * 1024 + 1));
    expect(projectWorkerLines(project, project)).toMatch(/:\n\(The app could not read it/);
  });

  it('leaves out a brief file that holds only blank lines', () => {
    const project = temporaryFolder('project-brief-');
    mkdirSync(path.join(project, '.dashboard'));
    writeFileSync(path.join(project, '.dashboard', 'worker-brief.md'), '\n  \n');
    expect(projectWorkerLines(project, project)).toBe('');
  });

  // 9 of pragma's 16 briefs left out that the worktree had no index of its own.
  it('names the main checkout to a worker in a worktree with no codegraph index', () => {
    const project = temporaryFolder('project-brief-');
    const worktree = temporaryFolder('project-brief-worktree-');
    mkdirSync(path.join(project, '.codegraph'));
    expect(projectWorkerLines(project, worktree)).toContain(`the project's main checkout, ${project}, has one`);
    // The checkout itself, and a worktree indexed on its own, need no word.
    expect(projectWorkerLines(project, project)).toBe('');
    mkdirSync(path.join(worktree, '.codegraph'));
    expect(projectWorkerLines(project, worktree)).toBe('');
  });

  it('tells main the brief file exists, so it stops retyping it', () => {
    expect(mainPrompt('/work/api')).toContain('.dashboard/worker-brief.md');
  });
});

describe('previewRecipe', () => {
  it("is the project's .dashboard/preview.md under its heading, and nothing for a project with none", () => {
    const project = temporaryFolder('project-brief-');
    expect(previewRecipe(project)).toBe('');
    mkdirSync(path.join(project, '.dashboard'));
    writeFileSync(path.join(project, '.dashboard', 'preview.md'), '\nSign in with the link `pnpm seed` prints.\n');
    expect(previewRecipe(project).endsWith(`.dashboard/preview.md in ${project}:\nSign in with the link \`pnpm seed\` prints.`)).toBe(true);
    // A recipe is not a standing brief: no worker outside a card's prompt is handed it.
    expect(projectWorkerLines(project, project)).toBe('');
  });

  // A long recipe beside a brief at its limit would pass PowerShell's 32,767 characters on Windows.
  it('cuts a long recipe at its last whole line, naming the file that holds the rest', () => {
    const project = temporaryFolder('project-brief-');
    mkdirSync(path.join(project, '.dashboard'));
    writeFileSync(path.join(project, '.dashboard', 'preview.md'), Array.from({ length: 2000 }, (_, line) => `step ${String(line).padStart(4, '0')}`).join('\n'));
    const recipe = previewRecipe(project);
    expect(recipe.length).toBeLessThanOrEqual(RECIPE_LIMIT);
    expect(recipe).toMatch(/\nstep \d{4}\n\(cut at /);
    expect(recipe.endsWith(`read the rest in ${path.join(project, '.dashboard', 'preview.md')})`)).toBe(true);
  });
});

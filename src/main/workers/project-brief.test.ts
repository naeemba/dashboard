import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { projectWorkerLines } from './project-brief';
import { mainPrompt, workerInstructions } from './dispatch';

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
    expect(workerInstructions(project, worktree)).toContain('The shell is zsh: brace variables before a colon.');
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

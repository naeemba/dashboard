import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { codeOf, sourceFiles } from './source-files';

// A test that runs real git gets its environment and its time from useGitTestEnvironment
// (create-task-git-fixture.ts). Without it, a dozen git processes run against vitest's 5 s default,
// which timed tests out on the Windows runner and under load with nothing hung.
const RUNS_GIT = /execFile(Sync)?\(\s*'git'|spawn(Sync)?\(\s*'git'|from '[./]*(board\/)?create-task-git-fixture'/;

const testFiles = (): string[] => [
  ...readdirSync('.').filter((file) => file.endsWith('.test.ts')),
  ...sourceFiles('src', '.ts', { tests: true }).filter((file) => file.endsWith('.test.ts')),
];

describe('tests that run git', () => {
  it('all call useGitTestEnvironment', () => {
    const skipping = testFiles().filter((file) => {
      const source = codeOf(file);
      return RUNS_GIT.test(source) && !source.includes('useGitTestEnvironment()');
    });
    expect(skipping).toEqual([]);
  });
});

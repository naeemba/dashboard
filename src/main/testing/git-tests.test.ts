import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A test that runs real git gets its environment and its time from useGitTestEnvironment
// (create-task-git-fixture.ts). Without it, a dozen git processes run against vitest's 5 s default,
// which timed tests out on the Windows runner and under load with nothing hung.
const RUNS_GIT = /execFile(Sync)?\(\s*'git'|spawn(Sync)?\(\s*'git'|from '[./]*(board\/)?create-task-git-fixture'/;

const testFiles = (): string[] => [
  ...readdirSync('.').filter((file) => file.endsWith('.test.ts')),
  ...readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.test.ts')).map((file) => `src/${file.split('\\').join('/')}`),
];

describe('tests that run git', () => {
  it('all call useGitTestEnvironment', () => {
    const skipping = testFiles().filter((file) => {
      const source = readFileSync(file, 'utf8');
      return RUNS_GIT.test(source) && !source.includes('useGitTestEnvironment()');
    });
    expect(skipping).toEqual([]);
  });

  it('reads a file that runs git through its own execFileSync as one', () => {
    expect(RUNS_GIT.test("execFileSync('git', ['init'])")).toBe(true);
    expect(RUNS_GIT.test("import { git } from '../board/create-task-git-fixture';")).toBe(true);
  });
});

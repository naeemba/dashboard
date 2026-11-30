import { describe, expect, it } from 'vitest';
import { globMatches, MOST_FILES, workflowRuns } from './workflow-triggers';

const change = (files: string[], base = 'main', branch = 'fix-it') => ({ base, branch, files });

describe('globMatches', () => {
  it('reads GitHub\'s filter globs', () => {
    expect(globMatches('docs/**', 'docs/board/history.md')).toBe(true);
    expect(globMatches('docs/*', 'docs/board/history.md')).toBe(false);
    expect(globMatches('**.md', 'docs/board/history.md')).toBe(true);
    expect(globMatches('**/README.md', 'README.md')).toBe(true);
    expect(globMatches('*.md', 'docs/a.md')).toBe(false);
    expect(globMatches('releases/[0-9]+.x', 'releases/12.x')).toBe(true);
    expect(globMatches('src/app.ts', 'src/appxts')).toBe(false);
  });
});

describe('workflowRuns', () => {
  it('runs on any change with no filters, in any of the three ways `on` is written', () => {
    expect(workflowRuns('on: pull_request', change(['a.ts']))).toBe(true);
    expect(workflowRuns('on: [push]', change(['a.ts']))).toBe(true);
    expect(workflowRuns('on:\n  pull_request_target:\n', change(['a.ts']))).toBe(true);
    expect(workflowRuns('on: [workflow_dispatch, schedule]', change(['a.ts']))).toBe(false);
  });

  it('takes the base branch for a pull request and the head branch for a push', () => {
    expect(workflowRuns('on:\n  pull_request:\n    branches: [main]', change(['a.ts']))).toBe(true);
    expect(workflowRuns('on:\n  pull_request:\n    branches: [release]', change(['a.ts']))).toBe(false);
    expect(workflowRuns('on:\n  push:\n    branches: [main]', change(['a.ts']))).toBe(false);
    expect(workflowRuns('on:\n  push:\n    branches-ignore: [main]', change(['a.ts']))).toBe(true);
    expect(workflowRuns('on:\n  push:\n    tags: [v*]', change(['a.ts']))).toBe(false);
    expect(workflowRuns('on:\n  pull_request:\n    branches: [\'**\', \'!main\']', change(['a.ts']))).toBe(false);
  });

  it('runs on a paths filter one changed file matches, and skips a change paths-ignore takes whole', () => {
    expect(workflowRuns('on:\n  pull_request:\n    paths: [\'src/**\']', change(['docs/a.md', 'src/a.ts']))).toBe(true);
    expect(workflowRuns('on:\n  pull_request:\n    paths: [\'src/**\', \'!src/**.md\']', change(['src/a.md']))).toBe(false);
    expect(workflowRuns('on:\n  pull_request:\n    paths-ignore: [\'docs/**\']', change(['docs/a.md']))).toBe(false);
    expect(workflowRuns('on:\n  pull_request:\n    paths-ignore: [\'docs/**\']', change(['docs/a.md', 'src/a.ts']))).toBe(true);
  });

  it('reads a single pattern, a negation that takes nothing out, and a filter in no shape read', () => {
    expect(workflowRuns('on:\n  pull_request:\n    paths: \'src/**\'', change(['src/a.ts']))).toBe(true);
    expect(workflowRuns('on:\n  pull_request:\n    paths: [\'**\', \'!docs/**\']', change(['src/a.ts']))).toBe(true);
    expect(workflowRuns('on:\n  pull_request:\n    branches-ignore: [main]', change(['a.ts']))).toBe(false);
    expect(workflowRuns('on:\n  push:\n    tags-ignore: [v1]', change(['a.ts']))).toBe(false);
    expect(workflowRuns('on:\n  push:\n    branches: [fix-it]\n    tags: [v*]', change(['a.ts']))).toBe(true);
    expect(workflowRuns('on:\n  pull_request: opened', change(['a.ts']))).toBe(true);
    expect(workflowRuns('just text', change(['a.ts']))).toBe(true);
  });

  // Only ever the reason to refuse a merge: what is not read here counts as a workflow that runs.
  it('takes a file it cannot read, and more files than GitHub filters, as running', () => {
    expect(workflowRuns('on: [pull_request', change(['a.ts']))).toBe(true);
    expect(workflowRuns('name: no trigger', change(['a.ts']))).toBe(true);
    expect(workflowRuns('on:\n  pull_request:\n    paths-ignore: [\'docs/[\']', change(['docs/a.md']))).toBe(true);
    const many = Array.from({ length: MOST_FILES + 1 }, (_, index) => `docs/${index}.md`);
    expect(workflowRuns('on:\n  pull_request:\n    paths-ignore: [\'docs/**\']', change(many))).toBe(true);
  });
});

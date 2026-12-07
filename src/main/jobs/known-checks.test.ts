import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { HEAVY_RUNS } from './job-cli';
import { heavyRunsRule, knowsChecks, NO_KNOWN_CHECKS } from './known-checks';

function project(files: Record<string, string>): string {
  const folder = temporaryFolder('known-checks-');
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
    writeFileSync(path.join(folder, name), text);
  }
  return folder;
}

describe('knowsChecks', () => {
  it.each([
    ['package.json', '{}'], ['Cargo.toml', ''], ['go.mod', ''], ['gradlew', ''], ['conftest.py', ''],
    ['compose.yaml', ''], ['pyproject.toml', '[tool.pytest.ini_options]'], ['requirements.txt', 'pytest\n'], ['web/package.json', '{}'],
  ])('knows a project with %s', (name, text) => {
    expect(knowsChecks(project({ [name]: text }))).toBe(true);
  });

  // tech-news-channel's files, whose only check is `python3 tech_news.py --check` (2026-12-06).
  it.each([
    [{ 'tech_news.py': '', 'self_check.py': '', 'config.json': '{}', 'CLAUDE.md': '' }],
    [{ 'pyproject.toml': '[project]\nname = "x"' }],
    [{ 'node_modules/x/package.json': '{}', '.cache/package.json': '{}' }],
    [{ 'a/b/package.json': '{}' }],
  ])('knows no check in %j', (files) => {
    expect(knowsChecks(project(files))).toBe(false);
  });

  it('knows none in a folder that is not there', () => {
    expect(knowsChecks('/no/such/folder')).toBe(false);
  });
});

describe('heavyRunsRule', () => {
  it('tells the queue to a project with a check it knows, and its own call to one with none', () => {
    expect(heavyRunsRule(project({ 'package.json': '{}' }))).toBe(HEAVY_RUNS);
    expect(heavyRunsRule(project({ 'tech_news.py': '' }))).toBe(NO_KNOWN_CHECKS);
  });
});

import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { codeOf, sourceFiles } from './src/main/testing/source-files';

// app-rule-2: src/shared is for code more than one side needs. A module only main or only the renderer
// reaches belongs beside its importer, where someone looking for it looks, and off shared's import rules.
// A side reaches a module when one of its files (tests included) imports it, directly or through other
// shared modules.
const PROCESSES = ['main', 'renderer', 'preload'];
// A shared module's test may import only shared code, so a helper one needs stays here whoever else uses
// it: binding.test.ts builds its keys with test-key.ts. A new one is an edit to this list, not a pass.
const SHARED_TEST_HELPERS = ['src/shared/keys/test-key.ts'];

// The v3 session screen draws what main records, and is not built yet: the format is written first, where
// it will be shared. Each entry goes once both sides reach it, and the test below says when.
const AWAITING_THE_SCREEN = ['src/shared/agents/agent-record.ts'];

const sideOf = (file: string): string => file.split('/')[1];
const isTest = (file: string): boolean => file.endsWith('.test.ts');

function importsOf(file: string, known: Set<string>): string[] {
  const specifiers = [...codeOf(file).matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)];
  return specifiers.map(([, specifier]) => path.posix.join(path.posix.dirname(file), `${specifier}.ts`)).filter((target) => known.has(target));
}

function sidesOfSharedModules(): Map<string, Set<string>> {
  // A `.d.mts` types a script outside src, which no module here can import.
  const files = sourceFiles('src', { extensions: ['.ts'], tests: true });
  const known = new Set(files);
  const imports = new Map(files.map((file) => [file, importsOf(file, known)]));
  const sides = new Map(files.filter((file) => sideOf(file) === 'shared' && !isTest(file)).map((file) => [file, new Set<string>()]));
  for (const file of files) {
    const side = sideOf(file);
    if (!PROCESSES.includes(side)) continue;
    // A module already carrying this side has had its imports walked for it, from this file or another.
    const pending = [...(imports.get(file) ?? [])];
    for (let target = pending.pop(); target !== undefined; target = pending.pop()) {
      const targetSides = sides.get(target);
      if (targetSides === undefined || targetSides.has(side)) continue;
      targetSides.add(side);
      pending.push(...(imports.get(target) ?? []));
    }
  }
  return sides;
}

describe('src/shared', () => {
  const sides = sidesOfSharedModules();

  it('holds only modules more than one side reaches', () => {
    const lonely = [...sides]
      .filter(([file, reaching]) => reaching.size < 2 && ![...SHARED_TEST_HELPERS, ...AWAITING_THE_SCREEN].includes(file))
      .map(([file, reaching]) => `${file}: ${[...reaching].join(', ') || 'nothing'}`);
    expect(lonely).toEqual([]);
  });

  it('exempts only helpers a shared test still imports', () => {
    const files = sourceFiles('src', { tests: true });
    const known = new Set(files);
    const imported = new Set(files.filter((file) => sideOf(file) === 'shared' && isTest(file)).flatMap((file) => importsOf(file, known)));
    expect(SHARED_TEST_HELPERS.filter((helper) => !imported.has(helper))).toEqual([]);
  });

  it('waits only for modules one side still reaches alone', () => {
    expect(AWAITING_THE_SCREEN.filter((file) => sides.get(file)?.size !== 1)).toEqual([]);
  });

  it('finds modules both processes reach, so an empty scan cannot pass', () => {
    const both = [...sides].filter(([, reaching]) => reaching.has('main') && reaching.has('renderer'));
    expect(both.length).toBeGreaterThan(10);
  });
});

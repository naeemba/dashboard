import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { withoutComments } from './source-files';

describe('withoutComments', () => {
  it('drops a whole-line comment and keeps the code, a trailing comment with it', () => {
    const text = "  // dropPane( is called in main\ndropPane(slot); // dropPane(\nconst url = 'https://x';";
    expect(withoutComments(text).split('dropPane(').length - 1).toBe(2);
    expect(withoutComments(text)).toContain("'https://x'");
  });
});

// The scans that read a source file's raw text rather than through codeOf, each for its reason: a
// test that reads a file sourceFiles found, or one under src/ by its path. A new
// scan that reads raw text fails here: read through codeOf, or a comment naming a call counts as one.
const READS_RAW_TEXT: Record<string, string> = {
  'hidden-rule.test.ts': 'a stylesheet, whose /* */ comments it strips itself',
  'key-modifiers.test.ts': 'parses the TypeScript, where a comment is no node',
  'letter-keys.test.ts': 'parses the TypeScript, where a comment is no node',
};

describe('the source scans', () => {
  it('read the code through codeOf, except the named ones', () => {
    const tests = [
      ...readdirSync('.').filter((file) => file.endsWith('.test.ts')),
      ...readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.test.ts'))
        .map((file) => `src/${file.split('\\').join('/')}`),
    ];
    const raw = tests.filter((file) => file !== 'src/main/testing/source-files.test.ts').filter((file) => {
      const text = readFileSync(file, 'utf8');
      return (text.includes("testing/source-files'") && text.includes('readFileSync(')) || text.includes("readFileSync('src/");
    });
    expect(raw.sort()).toEqual(Object.keys(READS_RAW_TEXT).sort());
  });
});

// The markdown half of `pnpm lint`: reads the files named after it (the pre-commit hook's staged ones), else
// every tracked file markdown-width.mjs checks that is still on disk (a deletion not yet staged is
// still tracked), and prints each line over the width and each bad docs id (docs-ids.mjs), then a
// count in eslint's shape, which scripts/check.mjs reads. With --fix it first rewraps each paragraph
// holding a line over the width (rewrap in markdown-width.mjs), and each long line it prints names
// that command for its file.
/* global process, console */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { WIDTH, checkedFile, longLines, rewrap, rewrappable } from './markdown-width.mjs';
import { idProblems } from './docs-ids.mjs';
import { plural } from './check.mjs';

const fix = process.argv.includes('--fix');
const named = process.argv.slice(2).filter((argument) => argument !== '--fix');
const files = named.length > 0
  ? named
  : execFileSync('git', ['ls-files', '-z', '*.md'], { encoding: 'utf8' }).split('\0')
    .filter((file) => checkedFile(file) && existsSync(file));
let problems = 0;
for (const file of files) {
  const read = readFileSync(file, 'utf8');
  const text = fix ? rewrap(read) : read;
  if (text !== read) {
    writeFileSync(file, text);
    console.error(`${file}  rewrapped to ${WIDTH} columns`);
  }
  const lines = text.split(/\r?\n/);
  // A line rewrap never touches, or one still long after it, only a hand can shorten.
  const remedy = (line) => {
    if (!rewrappable(lines[line - 1])) return 'a line rewrap leaves alone (HTML or a break): shorten it by hand';
    if (fix) return 'rewrap could not shorten it (a word too wide, a marker that could not start the next line, or a refill that would render differently)';
    return `rewrap: node scripts/markdown-step.mjs --fix ${file}`;
  };
  const found = [
    ...longLines(text).map(({ line, length }) => ({ line, problem: `${length} columns, over ${WIDTH}; ${remedy(line)}` })),
    ...idProblems(text),
  ];
  for (const { line, problem } of found.sort((one, other) => one.line - other.line)) {
    console.error(`${file}:${line}  ${problem}`);
    problems += 1;
  }
}
if (problems > 0) {
  console.error(`\n✖ ${plural(problems, 'problem')} (markdown lines over ${WIDTH} columns to rewrap, or docs ids to fix)`);
  process.exit(1);
}

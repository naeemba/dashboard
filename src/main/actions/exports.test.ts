import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sourceFiles } from '../testing/source-files';

// An action's parser or run exported for nobody invites a new door to call it unbound, past wholeCardIds
// and the refusal path (actions-rule-1). So an export under src/main/actions is named by some other file
// under src, a test included, or it is not exported. Matched by name as a word, so a name that only shares
// its spelling with something elsewhere passes: the guard catches the export nothing names, nothing finer.
const DECLARED = /^export (?:async )?(?:function\*? |const |let |class |type |interface |enum )([A-Za-z_$][\w$]*)/gm;

describe('exports under src/main/actions', () => {
  it('are each named by another file', () => {
    // How many files name each word: an export's own file always does, so a second one is a reader.
    const filesNaming = new Map<string, number>();
    for (const file of sourceFiles('src', '.ts', { tests: true })) {
      for (const word of new Set(readFileSync(file, 'utf8').match(/[\w$]+/g))) filesNaming.set(word, (filesNaming.get(word) ?? 0) + 1);
    }
    const unnamed = sourceFiles('src/main/actions')
      .flatMap((file) => [...readFileSync(file, 'utf8').matchAll(DECLARED)].map(([, name]) => ({ file, name })))
      .filter(({ name }) => (filesNaming.get(name) ?? 0) < 2)
      .map(({ file, name }) => `${file}: ${name}`);
    expect(unnamed).toEqual([]);
  });
});

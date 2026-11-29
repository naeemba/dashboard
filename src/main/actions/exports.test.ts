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
    const texts = new Map(sourceFiles('src', '.ts', { tests: true }).map((file) => [file, readFileSync(file, 'utf8')]));
    const unnamed: string[] = [];
    for (const file of sourceFiles('src/main/actions')) {
      for (const [, name] of texts.get(file)!.matchAll(DECLARED)) {
        const word = new RegExp(`(?<![\\w$])${name.replace(/\$/g, '\\$')}(?![\\w$])`);
        const named = [...texts].some(([other, text]) => other !== file && word.test(text));
        if (!named) unnamed.push(`${file}: ${name}`);
      }
    }
    expect(unnamed).toEqual([]);
  });
});

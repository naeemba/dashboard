import { describe, expect, it } from 'vitest';
import { codeOf, sourceFiles } from '../testing/source-files';

// A pane id is read apart by paneFromId in terminals.ts alone, so a change to its spelling there
// reaches every reader.
// ponytail: matches by receiver name, so a pane id held in a variable not ending in `id` slips past.
const HAND_SPLIT = /\b\w*[iI]d\.(split|indexOf|lastIndexOf)\(['"]:['"]\)|startsWith\(`\$\{[\w.]+\}:`\)/;

describe('pane ids', () => {
  it('are read apart only by paneFromId', () => {
    const splitting = sourceFiles('src', '.ts', { tests: true })
      .filter((file) => file !== 'src/shared/panes/terminals.ts' && HAND_SPLIT.test(codeOf(file)));
    expect(splitting).toEqual([]);
  });
});

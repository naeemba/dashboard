import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { callsOf, sourceFiles } from '../testing/source-files';
import { NO_PANE, paneIdInput } from './input';

describe('paneIdInput', () => {
  it('takes any pane id, the editor\'s too, and refuses anything else with NO_PANE', () => {
    expect(paneIdInput({ id: '2:1' })).toEqual({ id: '2:1' });
    expect(paneIdInput({ id: '2:-1' })).toEqual({ id: '2:-1' });
    for (const id of [undefined, '', '   ', 'two', '2', 3]) expect(paneIdInput({ id })).toBe(NO_PANE);
  });

  // Each door once wrote these sentences out itself, so a change to one left the others saying the old one.
  it('is the one place the missing-pane and missing-tab sentences are written', () => {
    expect(callsOf('no pane was given')).toEqual({ 'src/main/actions/input.ts': 1 });
    expect(callsOf('no tab was named')).toEqual({ 'src/main/actions/browser/target.ts': 1 });
  });

  // PANE_ID in session-cli.ts was a second test of a pane id, one that left the editor's out, and the
  // doors reading it shared nothing with the actions. This only holds that no src/main file spells the
  // pane-id pattern or the editor exclusion again: the tests are isPaneId and isCommandPaneId in
  // terminals.ts.
  it('leaves the spelling of a pane id and the editor exclusion to terminals.ts', () => {
    expect(callsOf('!== EDITOR_INDEX')).toEqual({});
    expect(callsOf('\\d+:\\d+$/')).toEqual({});
    expect(callsOf('\\d+:-?\\d+$/')).toEqual({});
  });
});

// browser.type, four worker parsers, session.ts and worktree-store.ts each wrote isFilledText out again, so a change to what counts as
// filled text reached some doors and not others. Every src/main file reads the one here.
describe('isFilledText', () => {
  it('is the one test of a filled string in src/main', () => {
    const copy = /typeof ([\w.[\]]+) === 'string' && \1 !== ''/;
    const negatedCopy = /typeof ([\w.[\]]+) !== 'string' \|\| \1 === ''/;
    const copies = sourceFiles('src/main').filter((file) => {
      const source = readFileSync(file, 'utf8');
      return copy.test(source) || negatedCopy.test(source);
    });
    expect(copies).toEqual(['src/main/actions/input.ts']);
  });
});

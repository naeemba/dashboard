import { describe, expect, it } from 'vitest';
import { callsOf } from '../../testing/source-files';
import { NO_PANE, paneIdInput } from './pane-input';

describe('paneIdInput', () => {
  it('takes a pane id and refuses a missing, empty or blank one with NO_PANE', () => {
    expect(paneIdInput({ id: '2:1' })).toEqual({ id: '2:1' });
    for (const id of [undefined, '', '   ', 3]) expect(paneIdInput({ id })).toBe(NO_PANE);
  });

  // Each door once wrote these sentences out itself, so a change to one left the others saying the old one.
  it('is the one place the missing-pane and missing-tab sentences are written', () => {
    expect(callsOf('no pane was given')).toEqual({ 'src/main/actions/pane/pane-input.ts': 1 });
    expect(callsOf('no tab was named')).toEqual({ 'src/main/actions/browser/target.ts': 1 });
  });
});

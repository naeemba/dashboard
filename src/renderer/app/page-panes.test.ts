import { describe, expect, it } from 'vitest';
import { EDITOR_INDEX, PANEL_INDEX } from '../../shared/panes/terminals';
import type { Page } from './page';
import { allPanes } from './page-panes';

const EXITED = { exited: true, lastPrintedAt: 5 };
const NOT_STARTED = { exited: false, lastPrintedAt: 0 };
const RUNNING = { exited: false, lastPrintedAt: 5 };

const indexes = (panel: typeof RUNNING | null): number[] => {
  const page = { panes: [{ index: 1 }], editor: { index: EDITOR_INDEX }, panel: panel && { index: PANEL_INDEX, ...panel } };
  return allPanes(page as unknown as Page).map((pane) => pane.index);
};

describe('allPanes', () => {
  // Closing a project names what still runs from this list, so a shell missing here goes down unsaid.
  it('has the terminal panel while its shell runs', () => {
    expect(indexes(RUNNING)).toEqual([1, EDITOR_INDEX, PANEL_INDEX]);
  });

  it('leaves the panel out before it has started, once it exits, and where there is none', () => {
    for (const panel of [NOT_STARTED, EXITED, null]) expect(indexes(panel)).toEqual([1, EDITOR_INDEX]);
  });
});

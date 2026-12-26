import { answerKeys, type ClosedBy } from '../app/overlay';
import type { ViewerHost } from './doc-viewer';

// A viewer drawn into a sheet that stays on the page, a Files tab or one file of the diff panel, rather than
// over it: Enter and the viewer's own keys are heard there, and nothing the viewer does puts it away. What
// was drawn before is put away when something is drawn over it, or by `close` as the sheet goes.
export type SheetHost = { host: ViewerHost; close(): void };

export function sheetHost(sheet: HTMLElement): SheetHost {
  let drawn: { enter?: () => void; keys?: (event: KeyboardEvent) => void; closed?: (by: ClosedBy) => void } = {};
  answerKeys(sheet, (key) => { if (key === 'Enter') drawn.enter?.(); });
  sheet.addEventListener('keydown', (event) => drawn.keys?.(event));
  return {
    host: {
      closes: false,
      show(_name, shown, { enter, keys, closed, head } = {}) {
        drawn.closed?.('key');
        sheet.replaceChildren(...(head === undefined ? [] : [head]), shown);
        drawn = { enter, keys, closed };
        return () => undefined;
      },
    },
    close: () => drawn.closed?.('key'),
  };
}

import { openTarget, type OpenTarget } from '../../shared/pages/page-schema';

// What Enter, or a click, on a page's row does, read off the attributes page-schema.ts gave it.

export type PageAction =
  | { kind: 'tick'; line: number; checked: boolean; ask: string | null }
  | { kind: 'ask'; text: string }
  | { kind: 'open'; target: OpenTarget }
  | { kind: 'none' };

export function pageAction(data: Readonly<Record<string, string | undefined>>): PageAction {
  switch (data.action) {
    case 'tick': {
      const checked = data.checked !== 'true';
      // The question goes only with a tick, never an untick.
      return { kind: 'tick', line: Number(data.line), checked, ask: checked ? data.ask ?? null : null };
    }
    case 'ask': return data.ask ? { kind: 'ask', text: data.ask } : { kind: 'none' };
    case 'open': {
      const target = openTarget(data.open ?? '');
      return target === null ? { kind: 'none' } : { kind: 'open', target };
    }
    default: return { kind: 'none' };
  }
}

export type Point = { x: number; y: number };

// Whether a click that ended at `to` was a drag from `from`, past what a hand moves in a plain click.
export const isDrag = (from: Point, to: Point): boolean => Math.hypot(to.x - from.x, to.y - from.y) > 4;

// A key per row that a redraw keeps, for the selection to stay on its row: `text` is the row's own,
// without its checkbox, and a tick changes neither. Rows alike in all of it are told apart by their order.
export function rowKeys(rows: readonly { data: Readonly<Record<string, string | undefined>>; text: string }[]): string[] {
  const seen = new Map<string, number>();
  return rows.map(({ data, text }) => {
    const key = JSON.stringify([data.action, data.ask, data.open, text.trim()]);
    const nth = seen.get(key) ?? 0;
    seen.set(key, nth + 1);
    return `${key}${nth}`;
  });
}

// The text the manager's agent is sent, the page named so it knows which file to change.
export const askText = (text: string, file: string): string => `${text}\n\n(Asked from the manager page ~/.dashboard/pages/${file}.)`;

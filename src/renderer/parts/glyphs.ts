import { createElement, type IconNode } from 'lucide';
import { icon, type IconName } from '../app/icons';
import {
  BACKLOG_COLUMN, DOING_COLUMN, REVIEW_COLUMN, SHIP_COLUMN, isColumnNamed, type Column, type Priority,
} from '../../shared/board/board';

// A priority drawn as filling bars and a column as a filling circle, so either is told by its shape
// and not by its colour alone.

export type Glyph = { colour: 'muted' | 'yellow' | 'green' | 'blue' | 'urgent'; nodes: IconNode };

// What is drawn on a solid shape is cut out of it, in the page's colour.
const cut = (path: string): IconNode[number] => ['path', { d: path, fill: 'none', stroke: 'var(--background)', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }];

const bars = (count: number): Glyph => ({
  colour: 'muted',
  nodes: [0, 1, 2].map((bar) => ['rect', {
    x: 1.5 + bar * 5, y: 9 - bar * 3.5, width: 3, height: 5 + bar * 3.5, rx: 1, fill: 'currentColor',
    opacity: bar < count ? 1 : 0.38,
  }]),
});

const PRIORITIES: Record<Priority, Glyph> = {
  low: bars(1), medium: bars(2), high: bars(3),
  urgent: { colour: 'urgent', nodes: [['rect', { x: 1, y: 1, width: 14, height: 14, rx: 3, fill: 'currentColor' }], cut('M8 4.2v4.4M8 11.3v.3')] },
};

export const priorityGlyph = (priority: Priority): Glyph => PRIORITIES[priority];

const ring = (extra: Record<string, string | number> = {}): IconNode[number] => ['circle', { cx: 8, cy: 8, r: 6.6, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, ...extra }];
// A stroke as wide as its circle's diameter fills it; the dash is how much of the way round it goes.
const filled = (share: number): IconNode[number] => ['circle', {
  cx: 8, cy: 8, r: 2, fill: 'none', stroke: 'currentColor', 'stroke-width': 4, 'stroke-dasharray': `${share * 4 * Math.PI} ${4 * Math.PI}`, transform: 'rotate(-90 8 8)',
}];
const solid = (path: string): IconNode => [['circle', { cx: 8, cy: 8, r: 7.4, fill: 'currentColor' }], cut(path)];

const COLUMNS: Record<string, Glyph> = {
  [BACKLOG_COLUMN]: { colour: 'muted', nodes: [ring({ 'stroke-dasharray': '1.6 1.86' })] },
  [SHIP_COLUMN]: { colour: 'yellow', nodes: [ring(), filled(0.25)] },
  [DOING_COLUMN]: { colour: 'yellow', nodes: [ring(), filled(0.5)] },
  [REVIEW_COLUMN]: { colour: 'green', nodes: [ring(), filled(0.75)] },
};
const EMPTY: Glyph = { colour: 'muted', nodes: [ring()] };
const FINISHED: Glyph = { colour: 'blue', nodes: solid('M5 8.3l2.1 2.1L11 6') };
const CANCELLED: Glyph = { colour: 'muted', nodes: solid('M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4') };

// Column names are free text: one this list does not know is a circle half full once in progress, and
// an empty one before, like Todo.
export function columnGlyph({ name, type }: Pick<Column, 'name' | 'type'>): Glyph {
  if (type === 'finished') return FINISHED;
  if (type === 'cancelled') return CANCELLED;
  const known = Object.keys(COLUMNS).find((column) => isColumnNamed(column, name));
  if (known !== undefined) return COLUMNS[known];
  return type === 'in progress' ? COLUMNS[DOING_COLUMN] : EMPTY;
}

// Built once per glyph and cloned after, as icon() does: a board redraw asks for one per card.
const built = new Map<Glyph, HTMLElement>();

// A glyph, or one of the app's icons by name, for a list whose rows are marked with either. Lucide's own
// round caps would spill a partly filled circle past its share.
export function drawGlyph(glyph: Glyph | IconName): HTMLElement {
  if (typeof glyph === 'string') return icon(glyph);
  const template = built.get(glyph) ?? buildGlyph(glyph);
  built.set(glyph, template);
  return template.cloneNode(true) as HTMLElement;
}

function buildGlyph({ colour, nodes }: Glyph): HTMLElement {
  const drawn = document.createElement('span');
  drawn.className = `icon base-glyph ${colour}`;
  drawn.append(createElement(nodes, { viewBox: '0 0 16 16', 'stroke-width': 0, 'stroke-linecap': 'butt', 'aria-hidden': 'true' }));
  return drawn;
}

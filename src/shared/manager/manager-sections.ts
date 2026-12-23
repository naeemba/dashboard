import { clampIndex } from '../app/clamp-index';
import type { Mode } from '../keys/modes';

// The named views along the top of the manager page, in the order the strip prints them.
//
// This array is the order, and nothing else decides it: the strip draws it, Alt+H and Alt+L walk it,
// and a fifth section is a fifth row here and a view in the renderer. Which section is showing is
// asked of the page's mode rather than kept beside it, because the mode and the view on screen are
// already one fact — a second copy of "which section" is a second thing to keep in step, and it would
// be the one that goes stale.
export const SECTIONS: readonly { name: string; mode: Mode }[] = [
  // The person's pages, General first: the strip draws one name per page here (section-strip.ts), and
  // the section keys walk them before leaving for the next section.
  { name: 'pages', mode: 'pages' },
  // What every open project's panes want; it was the first section, named general, until the pages
  // took that place.
  { name: 'overview', mode: 'manager' },
  { name: 'board', mode: 'board' },
  { name: 'command', mode: 'command' },
  // Last on purpose. Alt+H and Alt+L walk this order, and putting a fourth name anywhere but the end
  // would move the three that were already there under fingers that know where they are.
  { name: 'notes', mode: 'notes' },
  // Last for the same reason notes was.
  { name: 'log', mode: 'log' },
  // And again.
  { name: 'queues', mode: 'queues' },
  // And again.
  { name: 'feedback', mode: 'feedback' },
];

// What the strip draws: the sections, then the manager's terminals and its browser. Drawn there so they
// can be seen and clicked, but not sections: Alt+H and Alt+L are the terminals keys' left and right in
// that view, as on every project's, and every key but the browser's own is the web page's in the other,
// so the section keys are not heard there and do not walk into them. Ctrl+T and Ctrl+Shift+B get there,
// as they do on a project, and the mode keys leave them.
export const STRIP: readonly { name: string; mode: Mode }[] = [
  ...SECTIONS, { name: 'terminals', mode: 'terminals' }, { name: 'browser', mode: 'browser' },
];

// Where this mode sits among the sections, or -1 for one that is not a section — the manager's
// terminals and browser among them, which the strip draws after the sections. Board is a mode the
// manager shares with every project, so this alone does not say you are on the manager — the scope of
// the keys does that, and this only says where they land.
export function sectionIndex(mode: Mode): number {
  return SECTIONS.findIndex((section) => section.mode === mode);
}

// Whether a mode is one of the manager's sections at all, asked wherever the question is only "is it
// one" rather than "which one" — shortcuts.ts needs it for `manager-page` and help.ts for which rows to
// print, and each holding its own `sectionIndex(mode) !== -1` is the second copy CLAUDE.md warns about:
// change what counts as a section here and one of the two keeps the old answer.
export function isSection(mode: Mode): boolean {
  return sectionIndex(mode) !== -1;
}

// Where Alt+H and Alt+L land. The strip does not wrap: Alt+H on the first section stays on it, the way
// the manager's own list stops at its last row rather than carrying you back to the top. Holding a key
// to get to the end should stop at the end.
export function nextSectionMode(mode: Mode, direction: 'previous' | 'next'): Mode {
  const index = sectionIndex(mode);
  if (index === -1) return mode;
  return SECTIONS[clampIndex(index + (direction === 'next' ? 1 : -1), SECTIONS.length - 1)].mode;
}

// Where the section keys land from the pages section, or into it: the next page while there is one,
// else the next section as nextSectionMode says; walking in from the right lands on the last page.
export function sectionStep(
  mode: Mode, pageIndex: number, pageCount: number, direction: 'previous' | 'next',
): { mode: Mode; pageIndex: number } {
  if (mode === 'pages') {
    const next = pageIndex + (direction === 'next' ? 1 : -1);
    if (next >= 0 && next < pageCount) return { mode, pageIndex: next };
  }
  const landed = nextSectionMode(mode, direction);
  if (landed === 'pages' && mode !== 'pages') return { mode: landed, pageIndex: direction === 'previous' ? pageCount - 1 : 0 };
  return { mode: landed, pageIndex };
}

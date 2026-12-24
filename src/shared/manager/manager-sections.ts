import type { Direction } from '../panes/terminals';
import type { Mode } from '../keys/modes';
import { isViewOn } from '../features/features';
import { MANAGER_PROJECT } from './manager';

// The manager's tabs, in the order the strip along its top draws them.
//
// This array is the order, and nothing else decides it: the strip draws it and the section keys walk
// it, so putting the pages before the terminal is moving a row. Which tab is showing is asked of the
// page's mode rather than kept beside it, because the mode and the view on screen are already one fact.
export const TABS: readonly { name: string; mode: Mode }[] = [
  { name: 'terminal', mode: 'terminals' },
  { name: 'browser', mode: 'browser' },
  // The person's pages, General first: the strip draws one name per page here (section-strip.ts), and
  // the section keys walk them before leaving for the next tab.
  { name: 'pages', mode: 'pages' },
  { name: 'more', mode: 'more' },
];

// Whether the manager shows this one of its tabs and sections: asked by the strip, More's list and the
// section keys, so the keys walk only what is drawn.
export const isOnManager = ({ mode }: { mode: Mode }): boolean => isViewOn(mode, MANAGER_PROJECT.path);

// What the More tab lists (more-view.ts), in its order, each with what it is for.
export const MORE_SECTIONS: readonly { mode: Mode; about: string }[] = [
  { mode: 'manager', about: 'What needs you, and every open project with its workers, cards and pull requests' },
  { mode: 'board', about: 'Every open project\'s board, under one of the manager\'s own' },
  { mode: 'queues', about: 'The pane starts and the jobs waiting, running and finished' },
  { mode: 'feedback', about: 'What got in the agents\' way' },
  { mode: 'log', about: 'What the app did and what went wrong' },
];

// The section this mode is, when it is one More lists.
export const moreSection = (mode: Mode) => MORE_SECTIONS.find((section) => section.mode === mode);

// The tab a mode is under: More for the sections it lists.
export const tabOf = (mode: Mode): Mode => (moreSection(mode) ? 'more' : mode);

const SECTION_MODES: ReadonlySet<string> = new Set([...TABS, ...MORE_SECTIONS]
  .map((section) => section.mode).filter((mode) => mode !== 'terminals'));

// Whether the manager-page keys are heard on this mode while it is the manager's: on all of its screens
// but the terminals, whose own left and right are the same Alt+H and Alt+L and step out to the tabs at
// an edge instead (leavingTerminals). Board and browser are modes every project has too, so this alone
// does not say you are on the manager. Takes a string because scopesOverlap asks it about a scope.
export const isSection = (mode: string): boolean => SECTION_MODES.has(mode);

// Where the section keys land. The next page while there is one, else the next tab; walking into the
// pages from the right lands on the last one. From a section under More, back is More's own list. Null
// at an end: the strip does not wrap, so holding a key to get to the end stops there.
export function sectionStep(
  mode: Mode, pageIndex: number, pageCount: number, direction: 'previous' | 'next',
): { mode: Mode; pageIndex: number } | null {
  if (moreSection(mode) && direction === 'previous') return { mode: 'more', pageIndex };
  const step = direction === 'next' ? 1 : -1;
  if (mode === 'pages' && pageIndex + step >= 0 && pageIndex + step < pageCount) return { mode, pageIndex: pageIndex + step };
  const tabs = TABS.filter(isOnManager);
  const at = tabs.findIndex((tab) => tab.mode === tabOf(mode));
  const landed = at === -1 ? undefined : tabs[at + step];
  if (landed === undefined) return null;
  if (landed.mode !== 'pages') return { mode: landed.mode, pageIndex };
  return { mode: 'pages', pageIndex: direction === 'previous' ? pageCount - 1 : 0 };
}

// Which way a pane move that found no pane there leaves the manager's terminals along the strip, or
// null to stay: left and right only, as up and down walk the worker list.
export function leavingTerminals(direction: Direction, moved: boolean): 'previous' | 'next' | null {
  if (moved || direction === 'up' || direction === 'down') return null;
  return direction === 'left' ? 'previous' : 'next';
}

import { describe, expect, it } from 'vitest';
import { MORE_SECTIONS, TABS, isSection, leavingTerminals, sectionStep, tabOf } from './manager-sections';
import type { Mode } from '../keys/modes';

// Every place the next key stops at from `mode`, until it stays put.
function walk(mode: Mode, pageCount: number, direction: 'previous' | 'next'): string[] {
  const stops = [];
  for (let at = { mode, pageIndex: 0 }; ;) {
    stops.push(at.mode === 'pages' ? `page ${at.pageIndex}` : at.mode);
    const next = sectionStep(at.mode, at.pageIndex, pageCount, direction);
    if (next.mode === at.mode && next.pageIndex === at.pageIndex) return stops;
    at = next;
  }
}

describe('the manager\'s tabs', () => {
  it('are the terminal, the browser, the pages, then More', () => {
    expect(TABS.map((tab) => tab.name)).toEqual(['terminal', 'browser', 'pages', 'more']);
  });

  it('keep the rest under More', () => {
    expect(MORE_SECTIONS.map((section) => section.name)).toEqual(['Overview', 'Board', 'Queues', 'Feedback', 'Log']);
  });

  it('are what a mode is under: More for a section it lists, itself for a tab', () => {
    expect(tabOf('queues')).toBe('more');
    expect(tabOf('more')).toBe('more');
    expect(tabOf('browser')).toBe('browser');
  });
});

describe('isSection', () => {
  it('is every manager screen but the terminals, and no other mode', () => {
    for (const mode of ['browser', 'pages', 'more', 'manager', 'board', 'queues', 'feedback', 'log']) expect(isSection(mode), mode).toBe(true);
    for (const mode of ['terminals', 'notes', 'nvim', 'files', 'manager-page']) expect(isSection(mode), mode).toBe(false);
  });
});

describe('sectionStep', () => {
  it('walks every tab and every page, and does not wrap at either end', () => {
    expect(walk('terminals', 2, 'next')).toEqual(['terminals', 'browser', 'page 0', 'page 1', 'more']);
    expect(walk('more', 2, 'previous')).toEqual(['more', 'page 1', 'page 0', 'browser', 'terminals']);
  });

  it('goes back to More from a section it lists, and no further on', () => {
    expect(sectionStep('queues', 0, 2, 'previous')).toEqual({ mode: 'more', pageIndex: 0 });
    expect(sectionStep('queues', 0, 2, 'next')).toEqual({ mode: 'queues', pageIndex: 0 });
  });

  it('leaves a mode the manager has not where it is', () => {
    expect(sectionStep('nvim', 0, 2, 'next')).toEqual({ mode: 'nvim', pageIndex: 0 });
  });
});

describe('leavingTerminals', () => {
  it('steps along the strip when there is no pane left or right', () => {
    expect(leavingTerminals('left', false)).toBe('previous');
    expect(leavingTerminals('right', false)).toBe('next');
  });

  it('stays while a pane took the keyboard, and at the ends of the worker list', () => {
    expect(leavingTerminals('right', true)).toBeNull();
    expect(leavingTerminals('down', false)).toBeNull();
    expect(leavingTerminals('up', false)).toBeNull();
  });
});

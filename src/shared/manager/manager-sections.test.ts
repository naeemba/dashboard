import { describe, expect, it } from 'vitest';
import { SECTIONS, nextSectionMode, sectionIndex, sectionStep } from './manager-sections';

describe('SECTIONS', () => {
  it('is the order the strip prints, the pages first', () => {
    expect(SECTIONS.map((section) => section.name)).toEqual(['pages', 'overview', 'board', 'command', 'notes', 'log', 'queues', 'feedback']);
  });
});

describe('sectionIndex', () => {
  it('finds the section a mode is showing', () => {
    expect(sectionIndex('pages')).toBe(0);
    expect(sectionIndex('manager')).toBe(1);
    expect(sectionIndex('command')).toBe(3);
    expect(sectionIndex('notes')).toBe(4);
  });

  it('answers -1 for a mode that is no section of the manager', () => {
    expect(sectionIndex('terminals')).toBe(-1);
    expect(sectionIndex('nvim')).toBe(-1);
  });
});

describe('nextSectionMode', () => {
  it('walks right and left along the strip', () => {
    expect(nextSectionMode('manager', 'next')).toBe('board');
    expect(nextSectionMode('board', 'next')).toBe('command');
    expect(nextSectionMode('command', 'next')).toBe('notes');
    expect(nextSectionMode('notes', 'next')).toBe('log');
    expect(nextSectionMode('log', 'previous')).toBe('notes');
    expect(nextSectionMode('notes', 'previous')).toBe('command');
    expect(nextSectionMode('command', 'previous')).toBe('board');
  });

  it('does not wrap at either end', () => {
    expect(nextSectionMode('pages', 'previous')).toBe('pages');
    expect(nextSectionMode('feedback', 'next')).toBe('feedback');
  });

  it('leaves a mode that is no section of the manager where it is', () => {
    expect(nextSectionMode('terminals', 'next')).toBe('terminals');
  });
});

describe('sectionStep', () => {
  it('walks the pages before leaving for the next section', () => {
    expect(sectionStep('pages', 0, 3, 'next')).toEqual({ mode: 'pages', pageIndex: 1 });
    expect(sectionStep('pages', 2, 3, 'next')).toEqual({ mode: 'manager', pageIndex: 2 });
    expect(sectionStep('pages', 0, 3, 'previous')).toEqual({ mode: 'pages', pageIndex: 0 });
  });

  it('lands on the last page walking in from the right', () => {
    expect(sectionStep('manager', 0, 3, 'previous')).toEqual({ mode: 'pages', pageIndex: 2 });
    expect(sectionStep('board', 1, 3, 'next')).toEqual({ mode: 'command', pageIndex: 1 });
  });
});

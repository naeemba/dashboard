import { describe, expect, it } from 'vitest';
import { linkChoices, type LinkDoors } from './chat-link-menu';

describe('linkChoices', () => {
  const values = (file: string | undefined, doors: Partial<LinkDoors> = {}) =>
    linkChoices(file, { isBrowserOn: true, hasEditor: true, isAway: false, ...doors }).map(({ value }) => value);

  it("opens a web link in the project's browser, or copies it", () => {
    expect(values(undefined)).toEqual(['browser', 'copy']);
  });

  it('opens a file in the editor, or copies its path', () => {
    expect(values('/p/src/a.ts')).toEqual(['editor', 'copy']);
  });

  it.each(['/p/report.html', '/p/shot.PNG', '/p/paper.pdf'])("also opens %s in the project's browser", (file) => {
    expect(values(file)).toEqual(['editor', 'browser', 'copy']);
  });

  it('leaves the browser out where it is turned off', () => {
    expect(values(undefined, { isBrowserOn: false })).toEqual(['copy']);
    expect(values('/p/report.html', { isBrowserOn: false })).toEqual(['editor', 'copy']);
  });

  it('leaves the browser out for a file on a joined host, and keeps it for a web link', () => {
    expect(values('/p/report.html', { isAway: true })).toEqual(['editor', 'copy']);
    expect(values(undefined, { isAway: true })).toEqual(['browser', 'copy']);
  });

  it('leaves the editor out where there is none', () => {
    expect(values('/p/report.html', { hasEditor: false })).toEqual(['browser', 'copy']);
  });
});

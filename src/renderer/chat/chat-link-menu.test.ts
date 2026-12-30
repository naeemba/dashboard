import { describe, expect, it } from 'vitest';
import { linkChoices } from './chat-link-menu';

describe('linkChoices', () => {
  const values = (file: string | undefined, isBrowserOn = true) => linkChoices(file, isBrowserOn).map(({ value }) => value);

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
    expect(values(undefined, false)).toEqual(['copy']);
    expect(values('/p/report.html', false)).toEqual(['editor', 'copy']);
  });
});

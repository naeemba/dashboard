import { describe, expect, it } from 'vitest';
import { pasteLabel } from './chat-paste';

describe('pasteLabel', () => {
  it('takes the label after the paste tag', () => {
    expect(pasteLabel('paste Summary')).toBe('Summary');
    expect(pasteLabel('paste  QA guide ')).toBe('QA guide');
  });

  it('names an unlabelled paste block Paste', () => {
    expect(pasteLabel('paste')).toBe('Paste');
  });

  it('leaves every other fence a code block', () => {
    expect(pasteLabel('ts')).toBeNull();
    expect(pasteLabel('pasteboard')).toBeNull();
    expect(pasteLabel(undefined)).toBeNull();
    expect(pasteLabel('')).toBeNull();
  });
});

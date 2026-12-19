import { describe, expect, it } from 'vitest';
import { pasteBlock } from './chat-paste';

describe('pasteBlock', () => {
  it('takes the label after the paste tag', () => {
    expect(pasteBlock('paste Summary')).toEqual({ label: 'Summary', direction: 'auto' });
    expect(pasteBlock('paste  QA guide ')).toEqual({ label: 'QA guide', direction: 'auto' });
  });

  it('names an unlabelled paste block Paste', () => {
    expect(pasteBlock('paste')).toEqual({ label: 'Paste', direction: 'auto' });
  });

  it('reads an rtl fence as a paste box drawn right to left', () => {
    expect(pasteBlock('rtl Summary')).toEqual({ label: 'Summary', direction: 'rtl' });
    expect(pasteBlock('rtl')).toEqual({ label: 'Paste', direction: 'rtl' });
  });

  it('leaves every other fence a code block', () => {
    expect(pasteBlock('ts')).toBeNull();
    expect(pasteBlock('pasteboard')).toBeNull();
    expect(pasteBlock('rtlx')).toBeNull();
    expect(pasteBlock(undefined)).toBeNull();
    expect(pasteBlock('')).toBeNull();
  });
});

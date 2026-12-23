import { describe, expect, it } from 'vitest';
import { lastPrintableLine, printableLines } from './printable-lines';

describe('printableLines', () => {
  it('resolves a redrawn line to what it finally said', () => {
    expect(printableLines('one\nbuilding 10%\rdone\n')).toEqual(['one', 'done', '']);
  });

  it('strips the colours a tool writes round its own words', () => {
    expect(printableLines('\u001B[31mfailed\u001B[0m')).toEqual(['failed']);
  });

  it('stops a terminal title that never ends at the end of its line', () => {
    expect(printableLines('a\u001B]0;title\nnext\n')).toEqual(['a', 'next', '']);
  });
});

describe('lastPrintableLine', () => {
  it('takes the last line with anything in it', () => {
    expect(lastPrintableLine('one\ntwo\n\n  \n')).toBe('two');
  });

  it('strips the colours a tool writes round its own words', () => {
    expect(lastPrintableLine('\u001B[31mfound 3 vulnerabilities\u001B[0m\n'))
      .toBe('found 3 vulnerabilities');
  });

  it('takes what a redrawn line finally said, not the first draft', () => {
    expect(lastPrintableLine('building 10%\rbuilding 90%\rdone\n')).toBe('done');
  });

  it('answers nothing for a command that printed nothing', () => {
    expect(lastPrintableLine('')).toBe('');
    expect(lastPrintableLine('\n\n')).toBe('');
  });
});

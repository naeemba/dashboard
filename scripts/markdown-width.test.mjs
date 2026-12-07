import { describe, expect, it } from 'vitest';
import { checkedFile, longLines, remedy, rewrap, rewrappable } from './markdown-width.mjs';

const long = 'word '.repeat(30).trim();

describe('longLines', () => {
  it('names a prose line or a list item over the width, with its number and width', () => {
    expect(longLines(`# Title\n\n${long}\n- ${long}\n`, 100)).toEqual([
      { line: 3, length: 149 },
      { line: 4, length: 151 },
    ]);
  });

  it('passes a line at the width', () => {
    expect(longLines('x'.repeat(100), 100)).toEqual([]);
  });

  it('counts characters, not bytes', () => {
    expect(longLines('→'.repeat(100), 100)).toEqual([]);
  });

  it('exempts a heading, a table row and a line holding a URL', () => {
    expect(longLines(`## ${long}\n\n| ${long} |\n\nSee https://example.com/${long}\n`, 100)).toEqual([]);
  });

  it('exempts a fenced block up to its closing fence, and checks the prose after it', () => {
    expect(longLines(`\`\`\`ts\n${long}\n\`\`\`\n${long}\n`, 100)).toEqual([{ line: 4, length: 149 }]);
  });

  it('keeps a longer fence open past a shorter one inside it', () => {
    expect(longLines(`\`\`\`\`md\n\`\`\`\n${long}\n\`\`\`\n\`\`\`\`\n`, 100)).toEqual([]);
  });

  it('closes a fence only on its own character', () => {
    expect(longLines(`~~~\n\`\`\`\n${long}\n~~~\n${long}\n`, 100)).toEqual([{ line: 5, length: 149 }]);
  });

  it('exempts an indented code block, but not a list item\'s indented second line', () => {
    expect(longLines(`Run it:\n\n    ${long}\n\n    ${long}\n`, 100)).toEqual([]);
    expect(longLines(`- item\n    ${long}\n`, 100)).toEqual([{ line: 2, length: 153 }]);
  });

  it('exempts the front matter', () => {
    expect(longLines(`---\ndescription: ${long}\n---\n\nBody\n`, 100)).toEqual([]);
  });

  it('reads a CRLF file the same, front matter and width', () => {
    expect(longLines(`---\r\ndescription: ${long}\r\n---\r\n\r\n${'x'.repeat(100)}\r\n`, 100)).toEqual([]);
  });
});

describe('checkedFile', () => {
  it('checks the docs and leaves the board and the changelog out', () => {
    expect(checkedFile('docs/workers/README.md')).toBe(true);
    expect(checkedFile('.dashboard/notes.md')).toBe(false);
    expect(checkedFile('CHANGELOG.md')).toBe(false);
    expect(checkedFile('src/main/main.ts')).toBe(false);
  });
});

describe('rewrappable', () => {
  it('names HTML and a break as lines rewrap leaves alone, and prose as one it refills', () => {
    expect(rewrappable('<img src="a.png" alt="a b c">')).toBe(false);
    expect(rewrappable('***')).toBe(false);
    expect(rewrappable('plain words')).toBe(true);
  });
});

describe('remedy', () => {
  it('sends a line rewrap leaves alone to a hand, even after --fix', () => {
    expect(remedy('<img src="a.png">', false, 'a.md')).toMatch(/shorten it by hand/);
    expect(remedy('<img src="a.png">', true, 'a.md')).toMatch(/shorten it by hand/);
  });

  it('says rewrap could not shorten prose still long after --fix', () => {
    expect(remedy('plain words', true, 'a.md')).toMatch(/^rewrap could not shorten it/);
  });

  it('names the --fix command for the file otherwise', () => {
    expect(remedy('plain words', false, 'a.md')).toBe('rewrap: node scripts/markdown-step.mjs --fix a.md');
  });
});

describe('rewrap', () => {
  const words = (count) => Array.from({ length: count }, (_, index) => `w${index}`).join(' ');

  it('refills a paragraph holding a long line to the width, its short lines with it', () => {
    expect(rewrap(`${words(8)}\nshort tail\n`, 20)).toBe('w0 w1 w2 w3 w4 w5 w6\nw7 short tail\n');
  });

  it('keeps the paragraph\'s lines above its first long one as they were', () => {
    expect(rewrap(`one\n${words(8)}\nshort tail\n`, 20)).toBe('one\nw0 w1 w2 w3 w4 w5 w6\nw7 short tail\n');
    expect(rewrap(`- one\n  ${words(8)}\n`, 20)).toBe('- one\n  w0 w1 w2 w3 w4 w5\n  w6 w7\n');
  });

  it('leaves a paragraph within the width as it was, short lines and all', () => {
    expect(rewrap('one\ntwo\n\nthree', 20)).toBe('one\ntwo\n\nthree');
  });

  it('keeps an inline code span whole, spaces and all', () => {
    expect(rewrap('aaa bbb `x y z` ccc', 12)).toBe('aaa bbb\n`x y z` ccc');
    expect(rewrap('aaa ``a ` b`` ccc', 12)).toBe('aaa\n``a ` b``\nccc');
  });

  it('keeps a list item\'s marker and hangs its lines under the text, ending it at the next item', () => {
    expect(rewrap(`- ${words(6)}\n- next\n`, 12)).toBe('- w0 w1 w2\n  w3 w4 w5\n- next\n');
    expect(rewrap(`  1. ${words(4)}\n`, 12)).toBe('  1. w0 w1\n     w2 w3\n');
  });

  it('keeps the indent the item\'s second line already had', () => {
    expect(rewrap(`- ${words(6)}\n    tail\n`, 14)).toBe('- w0 w1 w2 w3\n    w4 w5 tail\n');
  });

  it('keeps a blockquote\'s marks on every line', () => {
    expect(rewrap(`> ${words(6)}\n`, 12)).toBe('> w0 w1 w2\n> w3 w4 w5\n');
  });

  it('leaves code, headings, tables, URLs, HTML and thematic breaks alone', () => {
    const text = [
      '```', words(9), '```', '', `    ${words(9)}`, '', `# ${words(9)}`, `| ${words(9)} |`,
      `see https://example.com ${words(9)}`, `<div ${words(9)}>`, '---',
    ].join('\n');
    expect(rewrap(text, 12)).toBe(text);
  });

  it('never starts a line on a word markdown reads as a marker', () => {
    expect(rewrap('aaa bbb - ccc', 8)).toBe('aaa\nbbb -\nccc');
    expect(rewrap('aaa bbb 2. ccc', 8)).toBe('aaa\nbbb 2.\nccc');
    expect(rewrap('aaa bbb <b> ccc', 8)).toBe('aaa\nbbb <b>\nccc');
  });

  it('keeps a marker on its line, too wide, when no word can go down with it', () => {
    expect(rewrap('aaaaaaa - bbb', 8)).toBe('aaaaaaa -\nbbb');
    expect(rewrap('aaaaaaaaaaaa #', 8)).toBe('aaaaaaaaaaaa #');
    expect(rewrap('aaa 1. - ccc', 7)).toBe('aaa 1. -\nccc');
  });

  it('carries a run of markers down with the word before it', () => {
    expect(rewrap('aaaa bbbb cc 1. - dddd', 15)).toBe('aaaa bbbb\ncc 1. - dddd');
  });

  it('leaves a paragraph as it was when its refill would render differently', () => {
    const cases = [
      `${words(8)}\n> quoted aside\n`,
      `> \`\`\`\n> ${words(8)}\n> \`\`\`\n`,
      `${words(8)}\n==\n`,
      `a | ${words(6)}\n--- | ---\nc | d\n`,
    ];
    for (const text of cases) expect(rewrap(text, 20)).toBe(text);
  });

  it('ends a paragraph at a hard break and keeps it', () => {
    expect(rewrap(`${words(4)}  \n${words(2)}`, 6)).toBe('w0 w1\nw2 w3  \nw0 w1');
  });

  it('gives a word wider than the width a line of its own, which the check still names', () => {
    const wide = 'x'.repeat(15);
    expect(rewrap(`aa ${wide} bb`, 10)).toBe(`aa\n${wide}\nbb`);
    expect(longLines(rewrap(`aa ${wide} bb`, 10), 10)).toEqual([{ line: 2, length: 15 }]);
  });

  it('keeps a CRLF file CRLF, and a second rewrap changes nothing', () => {
    const once = rewrap(`${words(8)}\r\n\r\nnext\r\n`, 20);
    expect(once).toBe('w0 w1 w2 w3 w4 w5 w6\r\nw7\r\n\r\nnext\r\n');
    expect(rewrap(once, 20)).toBe(once);
  });
});

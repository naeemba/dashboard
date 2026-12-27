import { describe, expect, it } from 'vitest';
import { jsonMistake } from './json-mistake';

describe('jsonMistake', () => {
  // The line is the one to correct: JSON.parse names the } after a trailing comma, a line too late.
  it.each([
    ['{\n  "size": 14,\n}', 'line 2: a comma with nothing after it'],
    ['{\n  "size": 14,,\n  "zoom": 1\n}', 'line 2: one comma too many'],
    ['[1,\n2,\n]', 'line 2: a comma with nothing after it'],
    ['{\n  "size": 14\n  "zoom": 1\n}', 'line 2: no comma after 14'],
    ['{\n  "font": {}\n  "zoom": 1\n}', 'line 2: no comma after }'],
    ['{\n  "name": "JetBrains Mono"\n  "zoom": 1\n}', 'line 2: no comma after "JetBrains Mono"'],
    ['{\n  "size" 14\n}', 'line 2: no colon after "size"'],
    ['{\n  "size":\n}', 'line 2: no value after "size"'],
    ['{\n  size: 14\n}', 'line 2: size is not in double quotes'],
    ['{\n  "font": Menlo\n}', 'line 2: Menlo is not in double quotes'],
    ['{\n  \'size\': 14\n}', 'line 2: a text in single quotes; it takes double ones'],
    ['{\n  "font": "Menlo\n}', 'line 2: a text with no closing quote'],
    ['{\n  "shellCommand": "C:\\pwsh.exe"\n}', 'line 2: a \\ before p; a \\ itself is written \\\\'],
    ['{\n  "font": "a\tb"\n}', 'line 2: a tab inside a text; it is written \\t'],
    ['{\n  "size": 014\n}', 'line 2: 014 is not a number JSON takes'],
    ['{\n  // mine\n  "size": 14\n}', 'line 2: a comment; JSON takes none'],
    ['{\n  "font": {\n    "size": 14\n', 'line 4: the file ends before the { of line 2 is closed'],
    ['{\n  "keys": [1}\n}', 'line 2: a } where the [ of line 2 needs its ]'],
    ['{}\n}', 'line 2: more after the end: }'],
    ['{\r\n  "size": 14,\r\n}\r\n', 'line 2: a comma with nothing after it'],
    ['', 'line 1: the file is empty; {} is one with no settings'],
    ['\uFEFF{}', 'line 1: a byte order mark; save the file as UTF-8 without one'],
  ])('says the line and the mistake of %j', (text, mistake) => {
    expect(jsonMistake(text)).toBe(mistake);
  });

  // It must never call a file broken that JSON.parse reads, nor find nothing in one it refuses.
  it('finds a mistake exactly where JSON.parse does, one character taken out or put in anywhere', () => {
    const text = '{"a":[1,-2.5e+3,{"b":"x\\n\\u00e9"}],"c":{},"d":[],"e":true,\n"f":null}';
    const reads = (each: string): boolean => {
      try { JSON.parse(each); return true; } catch { return false; }
    };
    const changed = [text];
    for (let at = 0; at <= text.length; at += 1) {
      changed.push(text.slice(0, at), text.slice(0, at) + text.slice(at + 1));
      for (const put of ',:"{}[]0-.e\\x \n\t\u0000\u00a0/') changed.push(text.slice(0, at) + put + text.slice(at));
    }
    for (const each of changed) expect(jsonMistake(each) === null, JSON.stringify(each)).toBe(reads(each));
  });
});

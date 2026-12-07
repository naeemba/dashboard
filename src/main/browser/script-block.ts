// What `browser eval` sends the page for a script. replMode keeps a top-level let or const declared
// for the tab's life, so a second script declaring the same name threw: the script runs in a block
// of its own, whose last expression is still the answer and whose top level may still await. The
// newlines end a comment the script closes with.
//
// Inside a block a leading 'use strict' is an ordinary string, so a script that opened with one,
// under any comments, gets the directive again in front of the brace: a mistyped name still throws
// there instead of landing on the page's window.
const OPENS_STRICT = /^(?:\s|\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)*(['"])use strict\1\s*(?:;|\n|$)/;

export const scriptBlock = (script: string): string => `${OPENS_STRICT.test(script) ? '\'use strict\';' : ''}{\n${script}\n}`;

// A script cut short (`foo(`, `const a = [1, 2`) fails on the block's closing brace, one its own
// text does not hold: said under the page's error, so nobody looks for a `}` in their file.
export const unfinishedNote = (thrown: string): string => thrown.includes('Unexpected token \'}\'')
  ? '; the script runs inside braces, so one that ends unfinished fails on their closing }' : '';

// What `browser eval` sends the page for a script. replMode keeps a top-level let or const declared
// for the tab's life, so a second script declaring the same name threw: the script runs in a block
// of its own, whose last expression is still the answer and whose top level may still await. The
// newlines end a comment the script closes with.
//
// Inside a block a leading 'use strict' is an ordinary string, so a script that opened with one,
// under any comments, gets the directive again in front of the brace: a mistyped name still throws
// there instead of landing on the page's window.
//
// A comment's body cannot hold its own `*/`, so a row of comments splits one way only: with
// `[\s\S]*?` there, thirty leading comments froze the app for seconds. A comment may follow the
// directive on its line.
const OPENS_STRICT = /^(?:\s|\/\/[^\n]*(?:\n|$)|\/\*(?:[^*]|\*(?!\/))*\*\/)*(['"])use strict\1\s*(?:;|\n|$|\/[/*])/;

export const scriptBlock = (script: string): string => `${OPENS_STRICT.test(script) ? '\'use strict\';' : ''}{\n${script}\n}`;

// A script cut short (`foo(`, `const a = [1, 2`) fails on the block's closing brace, one its own
// text does not hold: said under the page's error, so nobody looks for a `}` in their file. The
// whole line is compared: JSON.parse's error on a page's bad data opens with the same words.
export const unfinishedNote = (thrown: string): string => thrown === 'SyntaxError: Unexpected token \'}\''
  ? '; the script runs inside braces, so one that ends unfinished fails on their closing }' : '';

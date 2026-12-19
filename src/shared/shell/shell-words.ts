// A shell command line cut as bash reads it: into its pipelines and simple commands, and a command into
// its words with their quotes and escapes taken off. Shared by the PreToolUse guards
// (src/main/workflow/hook-answer.ts) and the chat's task rows (src/shared/chat/short-command.ts), so
// a quoting fix lands in both.

// Bash's blanks, where a word ends: space and tab, and newline, which ends the command too. A form feed
// or vertical tab is part of a word, so `echo hi<form feed>#; rm x` runs the rm.
export const BLANK = /[ \t\n]/;

// The index of the `'` closing a `$'…'` whose body starts at `start`, or the text's length when none
// does: inside it a `\` escapes the next character, so `$'it\'s'` is one quote.
export function ansiQuoteEnd(text: string, start: number): number {
  for (let index = start; index < text.length; index += 1) {
    if (text[index] === '\\') index += 1;
    else if (text[index] === "'") return index;
  }
  return text.length;
}

// Whether a `$'…'` opens at `index`, read outside quotes and after any escape: `\$'x'` is a `$` and a quote.
export const opensAnsiQuote = (text: string, index: number) => text[index] === '$' && text[index + 1] === "'";
// Whether `$$`, the shell's pid, stands at `index`: read as one, so `$$'x'` is the pid and a plain quote.
export const isPid = (text: string, index: number) => text.startsWith('$$', index);

// A `$'…'` body as bash hands it on, its escapes decoded: `\n`, `\x41`, `\101`, `\u0042`, `\cA`, `\'`.
// An escape bash does not know keeps its `\` (`\q`), as does one past the last code point (`\UFFFFFFFF`).
// An octal escape is a byte, as bash cuts it (`\456` is `.`), and a NUL ends the body (`$'.claude\0x'`).
const ANSI_ESCAPES: Record<string, string> = { a: '\x07', b: '\b', e: '\x1b', E: '\x1b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v', '\\': '\\', "'": "'", '"': '"', '?': '?' };
const ansiDecoded = (body: string) => body.replace(
  /\\(?:([0-7]{1,3})|x([\dA-Fa-f]{1,2})|u([\dA-Fa-f]{1,4})|U([\dA-Fa-f]{1,8})|c(.)|(.))/gs,
  (escape, octal?: string, hex?: string, unicode?: string, wideUnicode?: string, control?: string, other?: string) => {
    const code = octal ? Number.parseInt(octal, 8) & 0xff : Number.parseInt(hex ?? unicode ?? wideUnicode ?? '', 16);
    if (!Number.isNaN(code)) return code > 0x10ffff ? escape : String.fromCodePoint(code);
    if (control !== undefined) return String.fromCodePoint(control.codePointAt(0)! & 0x1f);
    return ANSI_ESCAPES[other!] ?? escape;
  },
).split('\0')[0];

// Cuts `text` where `separator` finds one outside quotes and escapes, as the shell reads it: outside
// single quotes a `\` escapes the next character (`it\'s`), inside `$'…'` too, and outside quotes a
// `#` starting a word comments out the rest of its line, so an apostrophe in either opens no quote.
// `separator(index, current)` is how many characters a separator at `index` spans, 0 where none stands; `current` is the
// piece so far. Every cut of a command goes through this, so an escape or quote is read one way.
function cutOutsideQuotes(text: string, separator: (index: number, current: string) => number): string[] {
  const pieces: string[] = [];
  let current = '';
  let quote = '';
  // At the start of a word: after unescaped whitespace or a cut, never after an escape (`issue\ #42`).
  let wordStart = true;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '\\' && quote !== "'") {
      current += text.slice(index, index + 2);
      index += 1;
      // A continuation is taken out, not part of a word: `a \<newline>#x` is a comment, `a\<newline>#x` the word `a#x`.
      if (text[index] !== '\n') wordStart = false;
      continue;
    }
    if (!quote && isPid(text, index)) {
      current += '$$';
      index += 1;
      wordStart = false;
      continue;
    }
    if (!quote && opensAnsiQuote(text, index)) {
      const end = ansiQuoteEnd(text, index + 2);
      current += text.slice(index, end + 1);
      index = end;
      wordStart = false;
      continue;
    }
    if (character === '#' && !quote && wordStart) {
      const end = text.indexOf('\n', index);
      index = (end === -1 ? text.length : end) - 1;
      continue;
    }
    const span = quote ? 0 : separator(index, current);
    if (span === 0) {
      if (quote === character) quote = '';
      else if (!quote && (character === '"' || character === "'")) quote = character;
      current += character;
      wordStart = BLANK.test(character);
      continue;
    }
    pieces.push(current);
    current = '';
    index += span - 1;
    wordStart = true;
  }
  return [...pieces, current];
}

// A command line's pipelines, split at `;`, `&&`, `||`, `&` and newlines, and a pipeline's simple
// commands, split at `|` too. A separator inside quotes is part of its word: `pkill -f "vite|node"`.
// The `|` of a `>|` redirect cuts nothing.
function split(command: string, atPipes: boolean): string[] {
  return cutOutsideQuotes(command, (index, current) => {
    const character = command[index];
    const doubled = (character === '|' || character === '&') && command[index + 1] === character;
    const clobber = character === '|' && current.endsWith('>');
    const cuts = character === ';' || character === '\n' || character === '&' || (character === '|' && !clobber && (atPipes || doubled));
    if (!cuts) return 0;
    return doubled ? 2 : 1;
  }).map((part) => part.trim());
}
export const pipelines = (command: string) => split(command, false);
export const simpleCommands = (command: string) => split(command, true);

// A word as the shell hands it on: its quotes taken off wherever they stand, so `~/.cl'aude'/x` is
// `~/.claude/x`, a `$'…'` with its escapes decoded (ansiDecoded), and a `\` that escapes taken off too, as bash does: any outside quotes (`~/.cl\aude`),
// one before `$`, a backtick, `"` or `\` inside double quotes. A `\` before a newline is a line
// continuation, taken out with its newline outside single quotes: `~/.cl\<newline>aude` is `~/.claude`.
// Any other `\` in double quotes is kept, as bash keeps it (`"C:\work"`); a cmd or PowerShell body has
// none left (shellBodies).
const ESCAPED_IN_DOUBLE_QUOTES = '$`"\\';
export function dequoted(word: string): string {
  let text = '';
  let quote = '';
  for (let index = 0; index < word.length; index += 1) {
    const character = word[index];
    if (character === '\\' && quote !== "'") {
      const next = word.slice(index + 1, index + 2);
      if (next !== '\n') text += quote === '"' && !ESCAPED_IN_DOUBLE_QUOTES.includes(next) ? character + next : next;
      index += 1;
    } else if (!quote && isPid(word, index)) {
      text += '$$';
      index += 1;
    } else if (!quote && word.startsWith('$"', index)) {
      // A `$"…"` is translated for the locale, which leaves it a `"…"`.
    } else if (!quote && opensAnsiQuote(word, index)) {
      const end = ansiQuoteEnd(word, index + 2);
      text += ansiDecoded(word.slice(index + 2, end));
      index = end;
    } else if (quote ? character === quote : character === '"' || character === "'") quote = quote ? '' : character;
    else text += character;
  }
  return text;
}

// Each word of `text` as written, and the index it starts at, cut at blanks outside quotes and escapes.
// A piece that is only line continuations is no word: bash takes it out (`npx \<newline>  vitest`).
export function wordsAt(text: string): { start: number; word: string }[] {
  const starts = [0];
  const pieces = cutOutsideQuotes(text, (index) => {
    if (!BLANK.test(text[index])) return 0;
    starts.push(index + 1);
    return 1;
  });
  return pieces.map((word, at) => ({ start: starts[at], word })).filter(({ word }) => !/^(?:\\\n)*$/.test(word));
}

// A command's words as the shell cuts them, at blanks outside quotes and escapes (`~/.claude\ x` and
// `"a b"` are one word each, wordsAt), without their quotes or the `)` or `}` closing a subshell or
// group. A quoted empty word (`''`) still has its quotes here, so it stays.
export function wordsOf(text: string): string[] {
  return wordsAt(text).map(({ word }) => dequoted(word.replace(/[)}]+$/, '')));
}

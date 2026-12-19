import os from 'node:os';
import path, { dirname, join } from 'node:path';
import { isRecord } from '../../shared/app/is-record';

// What the PreToolUse guards that `board guard` runs share (board-guard.ts, running-app-guard.ts,
// package-manager-guard.ts, worktree-guard.ts, heavy-runs.ts): a field of the tool's input, the
// file tools, the shell's redirect or tee into a file, a command line cut into its simple commands, the
// commands nested in one (the body of a `sh -c` or a Windows `cmd /c` or `powershell -Command`, what a
// `find -exec` runs), a word with its quotes taken off, a word matched in any case, the
// folder each runs in and the verb each runs, the files a command writes, a word of the command as a
// path, the repository a folder is in, and the refusal they print.

export function textField(input: unknown, field: string): string {
  const value = isRecord(input) ? input[field] : undefined;
  return typeof value === 'string' ? value : '';
}

// The tools whose input names the file they write, and the field it is in.
export const FILE_FIELDS: Record<string, string> = { Edit: 'file_path', Write: 'file_path', NotebookEdit: 'notebook_path' };

// A `>`, `>>`, `tee` or `tee -a` into whatever follows.
export const SHELL_REDIRECT = String.raw`(?:>>?|\btee(?:\s+-a)?)`;

// The folder holding `.git` at or above `folder` (a worktree's is a file), or null outside a repository.
export function repositoryTop(folder: string, exists: (path: string) => boolean): string | null {
  for (let current = folder; ; current = dirname(current)) {
    if (exists(join(current, '.git'))) return current;
    if (dirname(current) === current) return null;
  }
}

// A word's start that names the home folder: `~`, `$HOME`, and Windows' `$USERPROFILE` (Git Bash),
// `$env:USERPROFILE` or `${env:USERPROFILE}` (PowerShell) and `%USERPROFILE%` (cmd). Every spelling is
// matched in any case, bash's too, on purpose: `$home` is unset in bash, but a wrong refusal costs less
// than a wrong pass.
export const HOME_WORD = /^(?:~|\$(?:env:)?(?:HOME|USERPROFILE)|\$\{(?:env:)?(?:HOME|USERPROFILE)\}|%USERPROFILE%)(?=\/|$)/i;

// A word of the command as a path from `base`, with `$PWD` and the home folder (HOME_WORD) read. On
// Windows the shell is Git Bash, whose `/c/work` is `C:\work`, where node would read `C:\c\work`.
export function resolveWord(word: string, base: string, platform = process.platform): string {
  const expanded = word.replace(/^(?:\$PWD|\$\{PWD\}|\$\(pwd\))(?=\/|$)/, base).replace(HOME_WORD, os.homedir());
  if (platform !== 'win32') return path.posix.resolve(base, expanded);
  return path.win32.resolve(base, expanded.replace(/^\/([A-Za-z])(?=\/|$)/, (_, drive: string) => `${drive.toUpperCase()}:/`));
}

// A PreToolUse hook's decision as it prints it on stdout.
export function hookDecision<Decision extends 'allow' | 'deny'>(permissionDecision: Decision, reason: string) {
  return { hookSpecificOutput: { hookEventName: 'PreToolUse' as const, permissionDecision, permissionDecisionReason: reason } };
}

export const hookRefusal = (reason: string) => hookDecision('deny', reason);

// Bash's blanks, where a word ends: space and tab, and newline, which ends the command too. A form feed
// or vertical tab is part of a word, so `echo hi<form feed>#; rm x` runs the rm.
const BLANK = /[ \t\n]/;

// The index of the `'` closing a `$'…'` whose body starts at `start`, or the text's length when none
// does: inside it a `\` escapes the next character, so `$'it\'s'` is one quote.
function ansiQuoteEnd(text: string, start: number): number {
  for (let index = start; index < text.length; index += 1) {
    if (text[index] === '\\') index += 1;
    else if (text[index] === "'") return index;
  }
  return text.length;
}

// Whether a `$'…'` opens at `index`, read outside quotes and after any escape: `\$'x'` is a `$` and a quote.
const opensAnsiQuote = (text: string, index: number) => text[index] === '$' && text[index + 1] === "'";
// Whether `$$`, the shell's pid, stands at `index`: read as one, so `$$'x'` is the pid and a plain quote.
const isPid = (text: string, index: number) => text.startsWith('$$', index);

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

// A word matched in any case, for a Windows name: its filesystem and shells ignore case, Linux's do not.
export const anyCase = (word: string) => [...word].map((letter) => `[${letter.toLowerCase()}${letter.toUpperCase()}]`).join('');

// What PowerShell (with its aliases) and cmd remove a file or folder with, move or rename one with,
// copy one with, and write or make one with.
export const WINDOWS_REMOVALS = ['Remove-Item', 'ri', 'del', 'erase', 'rd', 'rmdir'].map(anyCase).join('|');
export const WINDOWS_MOVES = ['Move-Item', 'Rename-Item', 'mi', 'rni', 'move', 'ren'].map(anyCase).join('|');
export const WINDOWS_COPIES = ['Copy-Item', 'cpi', 'copy', 'xcopy', 'robocopy'].map(anyCase).join('|');
const WINDOWS_WRITERS = ['Set-Content', 'sc', 'Add-Content', 'ac', 'Out-File', 'New-Item', 'ni', 'md'].map(anyCase).join('|');

// A Windows program by any of its names, in any case, with or without its `.exe` (`CMD.EXE`).
export const windowsProgram = (names: string[]) => String.raw`(?:${names.map(anyCase).join('|')})(?:\.${anyCase('exe')})?`;

const WINDOWS_SHELLS = windowsProgram(['powershell', 'pwsh', 'cmd']);

// The command lines a shell is handed to run, as the outer bash hands them on: the operand after `sh -c`
// (bash, zsh, dash too), its quotes taken off as any word's, or what a `cmd /c` or `/k` (`//c` from Git
// Bash) or a PowerShell command flag runs. PowerShell trims a flag word, then reads a dash (`-`, or the
// en dash, em dash or horizontal bar a pasted doc makes of it), the same dash doubled, `/` or `//` before
// any prefix of `command` from `c` on (`-c`, `–c`, `-Comm`, `--command`, `/c`, `' -c'`), or
// `-CommandWithArgs`/`-cwa`. A flag word can
// be another flag's value (`pwsh -wd /c -c …`), so the words after every flag word are a body of their
// own, each read as any word's (`pwsh $'-c'` is `pwsh -c`) and joined by a blank as PowerShell joins
// them, so `"rm \"$HOME\.claude\""` reaches PowerShell as `rm "$HOME\.claude"`; a body that starts at
// a flag's value starts with the next flag, a verb no guard matches. cmd and PowerShell escape with `^`
// and a backtick, never `\`, which is their path's separator: the `\` bash leaves in their body is handed
// on as `/`, which Windows reads the same, so reading it as bash keeps `C:\work\.claude` whole.
// ponytail: a PowerShell command given with no -Command is not read.
function shellBodies(part: string): string[] {
  const shell = invocation(part, 'sh|bash|zsh|dash');
  if (shell) {
    const flag = shell.words.findIndex((word) => /^-[^-]*c/.test(word));
    const body = flag === -1 ? null : firstOperand(shell.words.slice(flag));
    return body === null ? [] : [body];
  }
  const windows = invocation(part, WINDOWS_SHELLS);
  if (!windows) return [];
  const runs = /^cmd/i.test(windows.verb) ? /^\/\/?[ck]$/i : /^(?:([-–—―])\1?|\/\/?)(?:c(?:o(?:m(?:m(?:a(?:n(?:d)?)?)?)?)?)?|commandwithargs|cwa)$/i;
  return windows.words.flatMap((word, index) => runs.test(word.trim()) ? [windows.words.slice(index + 1).join(' ').replaceAll('\\', '/')] : []);
}

// The first word of a shell's that is not an option, read from the `-c` cluster on (`-ec`, `-ce`): the
// string the `-c` runs. Flags (`-e`, `+x`) are skipped, and one setting's name for each `o`/`O` a
// cluster holds (`-ceo pipefail`, `-oc pipefail`), up to `--`.
function firstOperand(words: readonly string[]): string | null {
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if (word === '--') return words[index + 1] ?? null;
    if (/^[-+][^-]/.test(word)) index += (word.match(/[oO]/g) ?? []).length;
    else if (!/^[-+]/.test(word)) return word;
  }
  return null;
}

// What may stand before a verb: a compound command's keyword (`do`, `then`, `if`: the line's split
// leaves `do pnpm test` of `for f in a b; do pnpm test; done`, a run no guard read until 2026-12-06),
// a subshell or group opening, then sudo, nice, stdbuf, xargs or time
// (each with its flags, time by path too: /usr/bin/time -v), command, exec, nohup, `timeout
// <duration>` (with its flags) or env (with its assignments), in any order, then an opening again
// (`time ( … )`). Behind xargs the verb's own words are read; what it is fed is not.
// WRAPPERS names them for a guard that reads words, not a line (heavy-runs.ts).
const FLAGGED_WRAPPERS = ['sudo', 'nice', 'stdbuf', 'xargs', 'time'];
export const WRAPPERS = [...FLAGGED_WRAPPERS, 'command', 'exec', 'nohup', 'timeout', 'env'];
const FLAGS = String.raw`(?:\s+-\S+(?:\s+[^-\s]\S*)?)*`;
const FLAGGED = `(?:${FLAGGED_WRAPPERS.filter((wrapper) => wrapper !== 'time').join('|')}|(?:\\S*/)?time)`;
const KEYWORDS = String.raw`(?:(?:do|then|else|elif|if|while|until|!)\s+)*`;
const PREFIX = String.raw`${KEYWORDS}(?:[({]\s*)?(?:(?:${FLAGGED}${FLAGS}|command|exec|nohup|timeout${FLAGS}\s+\S+|env(?:\s+\w+=\S*)*)\s+)*(?:[({]\s*)?`;

const WRAPPED = new RegExp(String.raw`^${PREFIX}$`);

// Each way PREFIX reads wrappers off the start of `part`: the rest of its text as written, from where
// its verb would start, the whole part first. A wrapper's flag may take the next word or not (`stdbuf
// -oL pnpm test`, `stdbuf -o L pnpm test`), so a part has more than one reading, and what follows decides
// which holds. The wrappers are read without their quotes (`"sudo" rm`). Every guard reads past wrappers
// through this, so a wrapper added to PREFIX reaches them all; heavy-runs.ts keeps the text it hands back.
// Inside one wrapper at most one start fails (`timeout` before its duration), so two failing in a row
// end the reading: a long `gh pr create --body "…"` is read a few words in, not word by word to its end.
// Its words are cut as wordsOf cuts them, so a quoted value with a blank is one word (`env A="x y"`,
// `sudo -u "a b"`); a verb may also start past the `(` or `{` opening a word (`(sudo`).
export function pastWrappers(part: string): string[] {
  const readings: string[] = [];
  let before = '';
  let failed = 0;
  for (const { start, word } of wordsAt(part)) {
    // The `(` and `{` opening the word, short of its last character.
    const opens = word.search(/[^({]|.$/);
    for (let offset = 0; offset <= opens; offset += 1) {
      if (WRAPPED.test(before + word.slice(0, offset))) {
        readings.push(part.slice(start + offset));
        failed = 0;
      } else if (offset === 0 && ++failed === 2) return readings;
    }
    // PREFIX reads a blank as the end of a word, so a word's own blanks are `_` to it.
    before += `${dequoted(word).replace(/\s/g, '_')} `;
  }
  return readings;
}

// The verb and its words when `part` runs one of `verbs` (behind PREFIX or a path), and `rest`, the
// part from the verb on. The verb is a word like any other, read without its quotes: `"rm" x` and
// `r'm' x` run rm.
export function invocation(part: string, verbs: string): { verb: string; words: string[]; rest: string } | null {
  const verb = new RegExp(String.raw`^(?:\S*/)?(${verbs})$`);
  for (const rest of pastWrappers(part)) {
    const [first = '', ...words] = wordsOf(rest);
    const match = verb.exec(first);
    if (match) return { verb: match[1], words, rest };
  }
  return null;
}

// The folder a `cd` moves to from `base`, or null when the part is no `cd`. Its flags (`-P`, `-L`) are
// skipped; a bare `-`, the previous folder, is read as a path since that folder is not known.
function cdTarget(part: string, base: string): string | null {
  const changed = invocation(part, 'cd');
  return changed && resolveWord(changed.words.find((word) => word === '-' || !word.startsWith('-')) ?? '~', base);
}

// Whether a line runs sh, bash, zsh or dash with no `-c`, so a heredoc it opens is read as the script.
// ponytail: `bash setup.sh <<EOF` reads its script's answers as commands too, an extra refusal when one
// names a path the guard keeps; telling a script file from a flag's value (`-o pipefail`) fails open.
export function feedsShell(line: string): boolean {
  return simpleCommands(line).some((part) => shellBodies(part).length === 0 && invocation(part, 'sh|bash|zsh|dash') !== null);
}

// The closing word a line's `<<` names, quotes and `\` taken off, or undefined when it names none: a
// part of a line that withoutHeredocBodies has read and still holds one opened a heredoc.
export const heredocWord = (line: string) => /(?<!<)<<-?\s*([^\s;|&<>()]+)/.exec(maskTests(line))?.[1].replace(/["'\\]/g, '');

// A command line without its heredocs' bodies and closing words: the text a command reads, not
// commands. The body fed to a shell (`bash <<'EOF'`) is the script a child shell runs, so it is kept
// as a `( … )` subshell: a `cd` in it holds only until its end. A `<<` that `maskTests` blanks is a
// shift, so it opens no heredoc.
// The closing word is the word after `<<` with its quotes and `\` taken off, as bash reads it:
// `<<'END-X'`, `<<"EOF"` and `<<\EOF` all close at a line of `END-X` or `EOF`.
// A `<<WORD` no later line closes opens nothing, so a `<<` in a quoted message never hides the lines
// after it. Each closing word it closed is added to `closed`, so a caller asks it, never a copy of
// its reading, which `<<` opened a heredoc.
// ponytail: a `<<WORD` inside quotes is read as one too when a line closes it, and a quoted word with
// a space in it is cut there.
export function withoutHeredocBodies(command: string, closed = new Set<string>()): string {
  const kept: string[] = [];
  const lines = command.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    kept.push(line);
    const word = heredocWord(line);
    const end = word === undefined ? -1 : lines.findIndex((later, at) => at > index && later.trim() === word);
    if (word === undefined || end === -1) continue;
    closed.add(word);
    // A body fed to a shell is read like a line of its own, so a heredoc nested in it is dropped too.
    if (feedsShell(line)) kept.push('(', withoutHeredocBodies(lines.slice(index + 1, end).join('\n'), closed), ')');
    index = end;
  }
  return kept.join('\n');
}

// Each simple command of `command` with the folder it runs in: `folder`, or where a `cd` earlier in
// the line moved to, and where it moves to itself when it is a `cd` (`target`). A `cd` inside a
// `( … )` subshell holds until the subshell closes, which puts the folder back where the line's own
// shell is: `shell`, which only a `cd` outside a subshell moves.
export function partsWithFolders(command: string, folder: string) {
  const parts: { part: string; folder: string; shell: string; target: string | null }[] = [];
  let base = folder;
  let shell = folder;
  let depth = 0;
  for (const part of simpleCommands(withoutHeredocBodies(command))) {
    const target = cdTarget(part, base);
    const { before, after } = parentheses(part, target !== null);
    depth += before;
    parts.push({ part, folder: base, shell, target });
    if (target !== null) base = target;
    if (target !== null && depth === 0) shell = base;
    depth += after;
    if (depth <= 0) [depth, base] = [0, shell];
  }
  return parts;
}

// How deep in `( … )` a part moves the line: `before` its command runs, which is everything before a
// cd's verb, so the `(` in `time ( cd x` counts before the shell moves, and `after` it, every other
// `(` less every `)`, below zero when it closes more than it opens.
// A bracket inside quotes (maskQuotes) is none; `$( … )` balances itself.
export function parentheses(part: string, cd: boolean): { before: number; after: number } {
  const masked = maskQuotes(part);
  const count = (text: string, character: string) => text.split(character).length - 1;
  const before = count(masked.slice(0, Math.max(0, masked.search(cd ? /(?<![\w-])cd\b/ : /[^({\s]/))), '(');
  return { before, after: count(masked, '(') - before - count(masked, ')') };
}

// A redirect's target: `>`, `>>`, `&>`, `2>`, `>|`, never a `>&2` into another descriptor. Matched on
// `maskQuotes` and `maskTests` of the command, so a `>` in a quoted message or a comparison is none.
// ponytail: `>& file` is not read, since `simpleCommands` cuts the line at its `&`.
const REDIRECT = /(?<![<>])\d*>>?\|?\s*(?!&)("[^"]*"|'[^']*'|[^\s;|&<>()]+)/g;
// The verbs that change every path they are given: removed, moved away, made, changed in place, the
// Windows removals, moves and writers among them. A cmd switch (`/s`) is read as a path, which keeps nothing.
const CHANGES_EACH = `rm|rmdir|mv|touch|mkdir|chmod|chown|truncate|tee|unlink|shred|${WINDOWS_REMOVALS}|${WINDOWS_MOVES}|${WINDOWS_WRITERS}`;
// The verbs that write only their last path, copying the others into it.
const WRITES_LAST = 'cp|install|ln|rsync';
// The flag that edits in place, for each verb that has one. Perl's -I, -M, -m, -e, -x and -E take the
// rest of their word, so an `i` after one is theirs: `-Ilib` only reads.
const IN_PLACE: Record<string, RegExp> = { sed: /^-\w*i|^--in-place/, perl: /^-[^-IMmexE]*i/ };

// `text` with every character inside quotes (`$'…'` too), and every `\`-escaped one, made `_`, the quotes kept.
function maskQuotes(text: string): string {
  let masked = '';
  let quote = '';
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '\\' && quote !== "'") {
      masked += '_'.repeat(text.slice(index, index + 2).length);
      index += 1;
    } else if (!quote && isPid(text, index)) {
      masked += '$$';
      index += 1;
    } else if (!quote && opensAnsiQuote(text, index)) {
      const end = ansiQuoteEnd(text, index + 2);
      masked += `$'${'_'.repeat(end - index - 2)}${end < text.length ? "'" : ''}`;
      index = end;
    } else if (quote === character || (!quote && (character === '"' || character === "'"))) {
      quote = quote ? '' : character;
      masked += character;
    } else masked += quote ? '_' : character;
  }
  return masked;
}

// The `-t`/`--target-directory` folder of a cp, install, ln or mv (`-t` anywhere in a short-flag
// cluster, the rest of the cluster its folder, unless after an -o, -g, -m or -S, whose value is the
// rest of the word: `-oroot` is an owner), or null with none.
function targetFolder(words: readonly string[]): string | null {
  const flag = words.findIndex((word) => /^-[^-ogmS]*t|^--target-directory(?:=|$)/.test(word));
  if (flag === -1) return null;
  const word = words[flag];
  return /^-[^-ogmS]*t$|^--target-directory$/.test(word) ? words[flag + 1] ?? '' : word.replace(/^-[^-ogmS]*?t|^--target-directory=/, '');
}

// Where a cp, install or ln writes: its target folder, else its last path; a lone `ln` path makes a
// link of its name in the folder. rsync's `-t` is `--times`, so only its last path is read.
function copiedInto(copied: { verb: string; words: string[] } | null): string[] {
  if (copied === null) return [];
  const { verb, words } = copied;
  const target = verb === 'rsync' ? null : targetFolder(words);
  if (target !== null) return [target];
  const operands = words.filter((word) => !word.startsWith('-'));
  return verb === 'ln' && operands.length === 1 ? [path.basename(operands[0])] : operands.slice(-1);
}

// The words of a command that name paths: every word that is no flag, and the value of a PowerShell
// flag bound with a colon (`-Path:X`). No POSIX verb takes a `-x:` flag, so theirs read the same.
function pathOperands(words: readonly string[]): string[] {
  return words.flatMap((word) => /^-[A-Za-z]+:(.+)$/.exec(word)?.[1] ?? (word.startsWith('-') ? [] : [word]));
}

// The value of the PowerShell flag at `flag`: bound with a colon (`-Des:X`), else the next word, which a
// colon with nothing after it binds too (`-Destination: X`).
function flagValue(words: readonly string[], flag: number): string {
  return /:(.+)/.exec(words[flag])?.[1] ?? words[flag + 1] ?? '';
}

// What a New-Item (ni, md, mkdir) given a `-Name` makes: the name under each path operand, `-Path` among them.
// The name alone is already an operand, read under the current folder that a missing `-Path` means.
function newItemPaths(made: { verb: string; words: string[] } | null): string[] {
  if (made === null || !/^(?:new-item|ni|md|mkdir)$/i.test(made.verb)) return [];
  const flag = made.words.findIndex((word) => /^-n[a-z]*(?::|$)/i.test(word));
  if (flag === -1) return [];
  const name = flagValue(made.words, flag);
  return pathOperands(made.words).map((folder) => `${folder}/${name}`);
}

// Where a Windows copy writes: Copy-Item's `-Destination` (`-Des`, `-Destination:X`), else every
// operand after the first, since a flag's value (`-Filter *.md`), a cmd switch (`/s`) or robocopy's
// file filters can come before or after the destination; all of them when the source is named by a
// flag (`-Path`, `-LiteralPath:X`), which frees the destination to come first. A switch read as a
// path names nothing under a guarded folder; a one-segment path (`/evil`) is a path to PowerShell.
function windowsCopiedInto(copied: { verb: string; words: string[] } | null): string[] {
  if (copied === null) return [];
  const { words } = copied;
  const flag = words.findIndex((word) => /^-des[a-z]*(?::|$)/i.test(word));
  if (flag !== -1) return [flagValue(words, flag)];
  const operands = pathOperands(words);
  return words.some((word) => /^-(?:pa|li|lp|ps)[a-z]*(?::|$)/i.test(word)) ? operands : operands.slice(1);
}

// `text` with everything inside `(( … ))` (`$(( … ))` too) and `[[ … ]]` made `_`, nested brackets
// counted: arithmetic and tests, where `<<` is a shift and `>` a comparison, never a heredoc or redirect.
function maskTests(text: string): string {
  let masked = '';
  for (let index = 0; index < text.length; index += 1) {
    const pair = text.slice(index, index + 2);
    if (pair !== '((' && pair !== '[[') {
      masked += text[index];
      continue;
    }
    const [open, close] = pair === '((' ? ['(', ')'] : ['[', ']'];
    let depth = 0;
    let end = index;
    for (; end < text.length; end += 1) {
      if (text[end] === open) depth += 1;
      else if (text[end] === close && (depth -= 1) === 0) break;
    }
    masked += pair + '_'.repeat(Math.max(0, end - index - 3)) + text.slice(end - 1, end + 1);
    index = end;
  }
  return masked;
}

// The file GNU time writes its report to: `-o FILE`, `-oFILE`, `--output=FILE` or `--output FILE`,
// read among time's own flags (a `-f` takes its format as its value), never the timed command's.
// ponytail: a `-f` format with a space in it ends the flags there, so an -o after it is not read.
function timeReport(part: string): string[] {
  const words = invocation(part, 'time')?.words ?? [];
  for (let index = 0; index < words.length && words[index].startsWith('-'); index += 1) {
    const word = words[index];
    const joined = /^--output=(.*)$|^-[^-f]*?o(.+)$/.exec(word);
    if (joined) return [joined[1] ?? joined[2]];
    if (/^-[^-f]*o$|^--output$/.test(word)) return [words[index + 1] ?? ''];
    if (/^-[^-]*f$|^--format$/.test(word)) index += 1;
  }
  return [];
}

// The words of one simple command that name a file it writes, as bash hands them (dequoted), unresolved
// against any folder.
export function writtenWords(part: string): string[] {
  const redirects = [...maskTests(maskQuotes(part)).matchAll(REDIRECT)].map((match) => ({ start: match.index, end: match.index + match[0].length, target: match[1].length }));
  const redirected = redirects.map(({ end, target }) => dequoted(part.slice(end - target, end)));
  const bare = redirects.reduceRight((text, { start, end }) => text.slice(0, start) + text.slice(end), part);
  const operands = (words: readonly string[]) => words.filter((word) => !word.startsWith('-'));
  const each = invocation(bare, CHANGES_EACH);
  const moved = each?.verb === 'mv' ? targetFolder(each.words) : null;
  const inPlace = invocation(bare, Object.keys(IN_PLACE).join('|'));
  const edited = inPlace?.words.some((word) => IN_PLACE[inPlace.verb].test(word)) ? operands(inPlace.words) : [];
  return [...redirected, ...pathOperands(each?.words ?? []), ...newItemPaths(each), ...(moved === null ? [] : [moved]), ...copiedInto(invocation(bare, WRITES_LAST)), ...windowsCopiedInto(invocation(bare, WINDOWS_COPIES)), ...edited, ...timeReport(bare)];
}

// The paths a `find` starts from, after its -H, -L, -P or -O options and before its expression: `.`
// when it names none.
function findStarts(words: readonly string[]): string[] {
  const options = words.slice(words.findIndex((word) => !/^-(?:[HLP]|O\d*)$/.test(word)));
  const expression = options.findIndex((word) => /^[-(!]/.test(word));
  const starts = options.slice(0, expression === -1 ? undefined : expression);
  return starts.length > 0 ? starts : ['.'];
}

// What a `find` writes itself: the paths it starts from, for a `-delete`, and the file after an
// `-fprint`, `-fprint0`, `-fprintf` or `-fls`. What its -exec runs is a command of its own (nestedCommands).
// ponytail: a predicate's operand spelled like an action (`find ~/.claude -name '-delete'`) reads as
// that action, a wider refusal, never a hole; skip the operands of -name, -path and the like if it bites.
function foundWrites(part: string, folder: string): string[] {
  const found = invocation(part, 'find');
  if (found === null) return [];
  const { words } = found;
  const deleted = words.includes('-delete') ? findStarts(words).map((each) => resolveWord(each, folder)) : [];
  const printed = words.flatMap((word, at) => (/^-(?:fprint0?|fprintf|fls)$/.test(word) && at + 1 < words.length ? [resolveWord(words[at + 1], folder)] : []));
  return [...deleted, ...printed];
}

// The command lines a simple command runs inside it, each with the folder it runs in: the body of a
// `sh -c` (shellBodies), or each command a `find` runs by `-exec`, `-execdir`, `-ok` or `-okdir`, up to
// its `;` or the `+` right after a `{}`, in any spelling (execBodies), once for each start path as `{}`; an
// `-execdir` or `-okdir` one runs in the folder holding the start path, with `{}` as `./<its name>`
// (a start path of `.` runs in `.` as `./.`). Every guard reads a line's nested commands
// through this, so a wrapper read here reaches them all; a wrapper that only stands before a verb
// (`time`, `xargs`) is read by `invocation`.
// ponytail: a `{}` stands for its start path, never the files under it, so `find dir -exec rm {} +`
// is seen only by a guard that refuses dir itself (all do: the board folder, ~/.claude, the installed app).
export function nestedCommands(part: string, folder = '.'): { command: string; folder: string }[] {
  const bodies = shellBodies(part);
  if (bodies.length > 0) return bodies.map((command) => ({ command, folder }));
  const found = invocation(part, 'find');
  if (found === null) return [];
  const starts = findStarts(found.words);
  return execBodies(part).flatMap(({ inDir, body }) => starts.map((each) => {
    if (!inDir) return { command: body.replaceAll('{}', each), folder };
    if (each === '.') return { command: body.replaceAll('{}', './.'), folder };
    return { command: body.replaceAll('{}', `./${path.basename(each)}`), folder: dirname(resolveWord(each, folder)) };
  }));
}

// Each command a `find` runs by `-exec`, `-execdir`, `-ok` or `-okdir`, as written, with whether it runs
// in the found file's folder. Its ends are read from the words find is handed, so any spelling of `;`
// (`\;`, `';'`, `$';'`) or of a `+` after `{}` ends it, and a `;` or `+` inside a quoted word does not.
// A `)` closing a subshell is no part of the word. One with no end read here (`$END` that expands to
// `;`) runs the rest of the line, so a guard reads more, never less.
function execBodies(part: string): { inDir: boolean; body: string }[] {
  const words = wordsAt(part);
  // Not wordsOf, which takes a `}` off too and so hands `{}` on as `{`.
  const handed = words.map(({ word }) => dequoted(word.replace(/\)+$/, '')));
  const bodies: { inDir: boolean; body: string }[] = [];
  for (let at = 0; at < words.length; at += 1) {
    const flag = /^-(exec|execdir|ok|okdir)$/.exec(handed[at]);
    if (!flag) continue;
    if (at + 1 >= words.length) break;
    let end = at + 2;
    while (end < words.length && handed[end] !== ';' && !(handed[end] === '+' && handed[end - 1] === '{}')) end += 1;
    const last = words[end - 1];
    bodies.push({ inDir: flag[1].endsWith('dir'), body: part.slice(words[at + 1].start, last.start + last.word.length) });
    at = end;
  }
  return bodies;
}

// Each simple command of `command`, and after it the ones nested in it, read the same way: for a guard
// that needs no folder. A guard reads a line through this or commandsRun, never simpleCommands alone,
// or it misses what a `sh -c` or `find -exec` runs.
export const allCommands = (command: string): string[] => simpleCommands(command)
  .flatMap((part) => [part, ...nestedCommands(part).flatMap((nested) => allCommands(nested.command))]);

// Each simple command of `command` (partsWithFolders), and after it the ones nested in it, read the
// same way. A nested one's `shell` is the line's: a `cd` in a child shell never moves the session's.
export function commandsRun(command: string, folder = '.'): ReturnType<typeof partsWithFolders> {
  return partsWithFolders(command, folder).flatMap((run) => [run, ...nestedCommands(run.part, run.folder)
    .flatMap((nested) => commandsRun(nested.command, nested.folder).map((inner) => ({ ...inner, shell: run.shell })))]);
}

// Every file `command` writes (shared-tooling-guard.ts reads which verbs it follows), as an absolute path from where each of its simple commands runs.
export function shellWrites(command: string, cwd: string): string[] {
  return commandsRun(command, cwd).flatMap(({ part, folder }) => [
    ...writtenWords(part).filter((word) => word !== '').map((word) => resolveWord(word, folder)),
    ...foundWrites(part, folder),
  ]);
}

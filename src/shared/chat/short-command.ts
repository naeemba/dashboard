// A shell command line said in a few words, for a background command's row when its Bash call gave no
// description: `while pgrep -f 'pr land 15(89|91)' >/dev/null; do sleep 60; done; node
// "$DASHBOARD_COMMAND" pr land 1598 2>&1 | tail -3` reads `pr land 1598`. It is a heuristic for a
// label, not a parser: the full command stays in the row's tooltip and its output sheet.
// ponytail: no backslash escapes, $'…' or comments; the guards' full splitter (src/main/workflow/
// hook-answer.ts) moves to src/shared if a mislabelled row ever matters.

const MOST_WORDS = 4;
const FALLBACK_LENGTH = 60;

// A command that only waits on a condition: its words say when, not what.
const CONDITIONS = new Set(['while', 'until', 'if', 'elif']);
// Words that lead into the command without being it.
const LEADS = new Set(['do', 'then', 'else', 'time', 'nohup', 'exec', 'env', '!']);
// Commands that steer or trim the real one: a wait, a move, or plumbing on its output.
const STEERING = new Set(['done', 'fi', 'esac', 'sleep', 'cd', 'export', 'set', 'true', 'false', 'tail', 'head', 'grep', 'tee', 'cat', 'wc', 'sort', 'echo', 'test', '[']);
// A program that runs a script named next, which says more than the program does.
const INTERPRETERS = new Set(['node', 'python', 'python3', 'bash', 'sh', 'zsh', 'bun', 'deno']);

// The simple commands in a line, each as its words with the quotes taken off, split where an unquoted
// `;`, `&&`, `||`, `|`, `&` or newline ends one. The `&` of a redirection such as `2>&1` ends nothing.
function simpleCommands(line: string): string[][] {
  const commands: string[][] = [];
  let words: string[] = [];
  let word = '';
  let quote: string | null = null;
  const endWord = () => {
    if (word !== '') words.push(word);
    word = '';
  };
  const endCommand = () => {
    endWord();
    if (words.length > 0) commands.push(words);
    words = [];
  };
  for (let at = 0; at < line.length; at++) {
    const char = line[at];
    if (quote !== null) {
      if (char === quote) quote = null;
      else word += char;
    } else if (char === '"' || char === '\'') quote = char;
    else if (char === '&' && (line[at - 1] === '>' || line[at - 1] === '<')) word += char;
    else if (';&|\n'.includes(char)) endCommand();
    else if (/\s/.test(char)) endWord();
    else word += char;
  }
  endCommand();
  return commands;
}

const isRedirection = (word: string): boolean => /^\d*[<>]/.test(word);
const isAssignment = (word: string): boolean => /^\w+=/.test(word);
const baseName = (word: string): string => word.split('/').filter(Boolean).at(-1) ?? word;

// The words that name one command: what leads into it and its redirections gone, an interpreter
// given as its script, and its flags left out. Empty for a command that names nothing worth saying.
function namingWords(command: string[]): string[] {
  const words = command.map((word) => word.replace(/^\(+|\)+$/g, '')).filter((word) => word !== '' && !isRedirection(word));
  if (CONDITIONS.has(words[0])) return [];
  while (words.length > 0 && (LEADS.has(words[0]) || isAssignment(words[0]))) words.shift();
  if (words.length === 0 || STEERING.has(words[0])) return [];
  if (INTERPRETERS.has(words[0]) && words.length > 1 && !words[1].startsWith('-')) {
    words.shift();
    if (words[0].startsWith('$')) words.shift();
  }
  return words.filter((word) => !word.startsWith('-')).map((word, index) => (index === 0 ? baseName(word) : word));
}

export function shortCommand(line: string): string {
  const named = simpleCommands(line).map(namingWords).find((words) => words.length > 0);
  if (named) return named.slice(0, MOST_WORDS).join(' ');
  const flat = line.replace(/\s+/g, ' ').trim();
  return flat.length > FALLBACK_LENGTH ? `${flat.slice(0, FALLBACK_LENGTH - 1)}…` : flat;
}

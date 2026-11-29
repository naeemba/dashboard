// The flags of every noun's verbs, read in one place. `--name value` and `--name=value` both, because
// an agent writing the command will use either and refusing one of them is a refusal nobody can see
// coming. Every flag comes back in the order given, a repeated one each time, so a verb that takes a
// flag many times (`project set --deploy`) reads them all and one that takes it once keeps the last.
// A switch (`board list --all`) takes no value and comes back with ''.

const takes = (allowed: readonly string[], switches: readonly string[]): string =>
  (allowed.length + switches.length === 0 ? 'no flags' : [...switches, ...allowed].map((each) => `--${each}`).join(', '));

export type FlagMap = { flags: Map<string, string>; positional: string[] };

type FlagWords = { flags: [string, string][]; positional: string[] };

// A word's flag name and, for `--name=value`, its value; null for a word that is no flag. A name holds
// no whitespace and starts with no dash, so a quoted prompt (`--- review it`, `--worktree is broken`)
// stays a prompt while a mistyped flag (`--Worktree`, `--card_id=x`) is still read, and refused.
export function flagOf(word: string): { name: string; value: string | undefined } | null {
  const flag = /^--([^\s=-][^\s=]*)(?:=([\s\S]*))?$/.exec(word);
  return flag === null ? null : { name: flag[1], value: flag[2] };
}

// The flags anywhere in the words, and the words that are none, in order. An unknown `--word` is
// refused rather than read as a positional word: `pane start "fix it" --card=6392d997` once ran in the
// project's main checkout with the flag in its prompt.
export function readFlagWords(
  words: readonly string[],
  allowed: readonly string[],
  switches: readonly string[] = [],
): FlagWords | { message: string } {
  const flags: [string, string][] = [];
  const positional: string[] = [];
  for (let at = 0; at < words.length; at += 1) {
    const flag = flagOf(words[at]);
    if (flag === null) {
      positional.push(words[at]);
      continue;
    }
    const { name, value } = flag;
    if (switches.includes(name)) {
      if (value !== undefined) return { message: `--${name} takes no value` };
      flags.push([name, '']);
      continue;
    }
    if (!allowed.includes(name)) return { message: `no --${name} here; this command takes ${takes(allowed, switches)}` };
    if (value !== undefined) {
      flags.push([name, value]);
      continue;
    }
    // A missing value is refused rather than read as an empty string: `--branch --notes x` would
    // otherwise clear the branch and say nothing, and the notes would go missing with it.
    at += 1;
    if (at >= words.length) return { message: `--${name} needs a value` };
    flags.push([name, words[at]]);
  }
  return { flags, positional };
}

// The words after a verb that takes only flags.
export function readFlagList(
  flagArguments: readonly string[],
  allowed: readonly string[],
  switches: readonly string[] = [],
): { flags: [string, string][] } | { message: string } {
  const read = readFlagWords(flagArguments, allowed, switches);
  if ('message' in read) return read;
  return read.positional.length === 0 ? { flags: read.flags } : { message: `not a flag: ${read.positional[0]}` };
}

// The flags and the words that are none, a repeated flag keeping its last value.
export function readFlagMap(
  words: readonly string[],
  allowed: readonly string[],
  switches: readonly string[] = [],
): FlagMap | { message: string } {
  const read = readFlagWords(words, allowed, switches);
  return 'message' in read ? read : { flags: new Map(read.flags), positional: read.positional };
}

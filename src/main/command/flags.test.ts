import { describe, expect, it } from 'vitest';
import { codeOf, sourceFiles } from '../testing/source-files';
import { flagOf, readFlagList, readFlagMap, readFlagWords } from './flags';

describe('readFlagWords', () => {
  it('reads a flag in either spelling, anywhere among the words', () => {
    expect(readFlagWords(['fix', '--card=abc', 'the', '--worktree', 'login', '--in', 'x'], ['card', 'in'], ['worktree']))
      .toEqual({ flags: [['card', 'abc'], ['worktree', ''], ['in', 'x']], positional: ['fix', 'the', 'login'] });
  });

  // An unquoted prompt word starting with -- is refused rather than joining the prompt: the flag a
  // reader does not know is a typo far more often than a word of the task.
  it('refuses an unknown flag, a switch with a value, and a flag with no value', () => {
    expect(readFlagWords(['fix', '--crad', 'x'], ['card'])).toEqual({ message: 'no --crad here; this command takes --card' });
    expect(readFlagWords(['--all=yes'], [], ['all'])).toEqual({ message: '--all takes no value' });
    expect(readFlagWords(['--card'], ['card'])).toEqual({ message: '--card needs a value' });
    expect(readFlagWords(['fix', '--Worktree'], [], ['worktree'])).toEqual({ message: 'no --Worktree here; this command takes --worktree' });
  });
});

describe('readFlagList', () => {
  it('refuses a word that is no flag', () => {
    expect(readFlagList(['--column', 'Doing', 'x'], ['column'])).toEqual({ message: 'not a flag: x' });
    expect(readFlagList(['--column=Doing'], ['column'])).toEqual({ flags: [['column', 'Doing']] });
  });
});

describe('readFlagMap', () => {
  it('keeps a repeated flag\'s last value', () => {
    expect(readFlagMap(['--card', 'a', '--card=b', 'x'], ['card'])).toEqual({ flags: new Map([['card', 'b']]), positional: ['x'] });
  });
});

describe('flagOf', () => {
  it('splits --name=value and leaves a plain word alone', () => {
    expect(flagOf('--project=crm')).toEqual({ name: 'project', value: 'crm' });
    expect(flagOf('--project')).toEqual({ name: 'project', value: undefined });
    expect(flagOf('crm')).toBeNull();
  });

  // A quoted prompt is one word: `pane start "--worktree flag is ignored, fix it"` starts a worker.
  it('reads a quoted prompt starting with dashes as no flag', () => {
    expect(flagOf('--- review it')).toBeNull();
    expect(flagOf('--worktree flag is ignored, fix it')).toBeNull();
    expect(flagOf('--')).toBeNull();
  });
});

// A flag matched by its exact word reads `--card x` and turns `--card=x` into a word of the prompt:
// `pane start "fix the login" --card=6392d997` ran in the project's main checkout. Every flag a person
// or an agent types is read through flags.ts. The command parsers (each noun's `*-cli.ts`) match these
// by their word, each one no person types a value for: lower a count, never raise it. A flag only the
// app's own hooks write may be added here; one a person types never is. A flag named in a constant
// (`_FLAG = '--`) or a `case '--` counts too, or one would pass unseen.
const HAND_MATCHED: Record<string, number> = {
  'src/main/command/dashboard-cli.ts': 1, // --version, alone
  'src/main/workers/session-cli.ts': 23, // landed's, --from and the hooks' notify and failed (its --limit, --resets and --window too), written by the app
  'src/main/board/board-cli.ts': 1, // --help
};

describe('flags read by their exact word', () => {
  it('are only the ones no person types a value for', () => {
    const found: Record<string, number> = {};
    for (const file of sourceFiles('src/main').filter((each) => each.endsWith('-cli.ts'))) {
      const code = codeOf(file);
      const count = ["=== '--", "!== '--", "includes('--", "indexOf('--", "_FLAG = '--", "case '--"].reduce((sum, match) => sum + code.split(match).length - 1, 0);
      if (count > 0) found[file] = count;
    }
    expect(found).toEqual(HAND_MATCHED);
  });
});

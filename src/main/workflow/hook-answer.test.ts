import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { invocation, nestedCommands, partsWithFolders, resolveWord, shellWrites, wordsOf } from './hook-answer';

// On Windows a folder a `cd` resolved carries a drive letter and backslashes.
const posix = (folder: string) => folder.replaceAll('\\', '/').replace(/^[A-Za-z]:/, '');
const claude = path.join(os.homedir(), '.claude/x');
const folders = (command: string) => partsWithFolders(command, '/work/crm').map(({ part, folder, shell }) => [part, posix(folder), posix(shell)]);

describe('partsWithFolders', () => {
  it('ends a cd where the subshell holding it closes', () => {
    expect(folders('(cd storefront && pnpm i) && npm install')).toEqual([
      ['(cd storefront', '/work/crm', '/work/crm'],
      ['pnpm i)', '/work/crm/storefront', '/work/crm'],
      ['npm install', '/work/crm', '/work/crm'],
    ]);
  });

  it('holds a cd to a subshell opened after a prefix such as time', () => {
    expect(folders('time ( cd /tmp && ls ); echo hi > f')[2]).toEqual(['echo hi > f', '/work/crm', '/work/crm']);
  });

  it('moves the shell for a cd outside a subshell, and skips a cd flag', () => {
    expect(folders('cd -P storefront && npm install')[1]).toEqual(['npm install', '/work/crm/storefront', '/work/crm/storefront']);
  });
});

describe('resolveWord', () => {
  it('reads a Git Bash drive path on Windows, and leaves it a folder elsewhere', () => {
    expect(resolveWord('/c/work', 'D:\\x', 'win32')).toBe('C:\\work');
    expect(resolveWord('/c', 'D:\\x', 'win32')).toBe('C:\\');
    expect(resolveWord('/cd/work', 'D:\\x', 'win32')).toBe('D:\\cd\\work');
    expect(resolveWord('/c/work', '/x', 'linux')).toBe('/c/work');
  });

  it('reads ~, $HOME and each Windows spelling of the home folder as the home folder', () => {
    const words = ['~/a', '$HOME/a', '${HOME}/a', '$USERPROFILE/a', '${USERPROFILE}/a', '$env:USERPROFILE/a', '$env:userprofile/a', '${env:USERPROFILE}/a', '%USERPROFILE%/a', '%userprofile%/a'];
    for (const word of words) expect(resolveWord(word, path.resolve('/x'))).toBe(path.join(os.homedir(), 'a'));
    expect(resolveWord('$USERPROFILEX/a', path.resolve('/x'))).toBe(path.resolve('/x', '$USERPROFILEX/a'));
  });
});

describe('wordsOf', () => {
  it('takes off a backslash that escapes, and keeps one bash keeps in double quotes', () => {
    expect(wordsOf(String.raw`rm ~/.cl\aude/x "C:\work\a" 'C:\b' "a\"b" "\$HOME"`)).toEqual(['rm', '~/.claude/x', String.raw`C:\work\a`, String.raw`C:\b`, 'a"b', '$HOME']);
  });

  it('cuts at whitespace outside quotes and escapes only', () => {
    expect(wordsOf(String.raw`rm ~/.claude\ x/y "a b" 'c d')`)).toEqual(['rm', '~/.claude x/y', 'a b', 'c d']);
  });
});

// Bash's blanks are space and tab: a form feed or vertical tab is part of a word, so a `#` after one
// starts no comment and the line goes on.
describe('word breaks', () => {
  it('reads a # after a form feed or vertical tab as part of the word, not a comment', () => {
    for (const blank of ['\f', '\v']) expect(shellWrites(`echo hi${blank}#; rm ~/.claude/x`, '/work')).toEqual([claude]);
  });

  it('cuts words at space, tab and newline only', () => {
    expect(wordsOf('rm\fa b\tc\nd')).toEqual(['rm\fa', 'b', 'c', 'd']);
  });
});

// Inside `$'…'` a `\` escapes, so `\'` closes nothing, and the word is the escapes decoded.
describe('ANSI-C quoting', () => {
  it("reads past a \\' inside $'…' to the commands after it", () => {
    expect(shellWrites(String.raw`echo $'\'' ; rm ~/.claude/x`, '/work')).toEqual([claude]);
    expect(shellWrites(String.raw`echo $'it\'s' > ~/.claude/x`, '/work')).toEqual([claude]);
  });

  it('decodes its escapes, and reads a $ inside double quotes or after a backslash as no quote', () => {
    expect(wordsOf(String.raw`rm ~/$'.cl\x61ude'/x $'\101\u0042\cA\q' "$'a" \$'b'`)).toEqual(['rm', '~/.claude/x', 'AB\x01\\q', "$'a", '$b']);
  });

  it("cuts an octal escape to a byte and the body at a NUL, and reads $$'…' as the pid and a plain quote", () => {
    expect(wordsOf(String.raw`rm ~/$'\456claude'/x ~/$'.claude\0junk'/x`)).toEqual(['rm', '~/.claude/x', '~/.claude/x']);
    expect(shellWrites(String.raw`echo $$'\' ; rm ~/.claude/x #'`, '/work')).toEqual([claude]);
    expect(shellWrites(String.raw`echo $$'\' > ~/.claude/x #'`, '/work')).toEqual([claude]);
    expect(wordsOf(String.raw`rm $$'\'`)).toEqual(['rm', '$$\\']);
  });

  it('keeps an escape past the last code point rather than throw', () => {
    expect(wordsOf(String.raw`echo $'\UFFFFFFFF'`)).toEqual(['echo', String.raw`\UFFFFFFFF`]);
  });

  it("reads the body of sh -c $'…'", () => {
    expect(nestedCommands(String.raw`bash -c $'rm ~/.cl\x61ude/x'`)).toEqual([{ command: 'rm ~/.claude/x', folder: '.' }]);
    expect(nestedCommands(String.raw`bash -c $"rm ~/.cl\x61ude/x"`)).toEqual([{ command: String.raw`rm ~/.cl\x61ude/x`, folder: '.' }]);
  });

  it("reads an unclosed $'… as quoted to the end of the line, as bash waits for its close", () => {
    expect(shellWrites(String.raw`echo $'a\' > ~/.claude/x`, '/work')).toEqual([]);
  });
});

describe('nestedCommands', () => {
  it("hands on a cmd or PowerShell body's backslashes as slashes, so its Windows paths stay whole", () => {
    expect(nestedCommands(String.raw`cmd //c "rd /s /q C:\Users\me\.claude"`)).toEqual([{ command: 'rd /s /q C:/Users/me/.claude', folder: '.' }]);
    expect(nestedCommands(String.raw`powershell -Command "rm C:\Users\me\.claude\x"`)).toEqual([{ command: 'rm C:/Users/me/.claude/x', folder: '.' }]);
    expect(nestedCommands('powershell .\\setup.ps1')).toEqual([]);
    expect(nestedCommands('C:/Windows/System32/CMD.EXE //c rd /s ~/.claude')).toEqual([{ command: 'rd /s ~/.claude', folder: '.' }]);
    expect(nestedCommands("PowerShell.Exe -c 'rm -rf ~/.claude'")).toEqual([{ command: 'rm -rf ~/.claude', folder: '.' }]);
  });

  it('reads a nested body as the outer bash hands it on, its escapes taken off before it is read', () => {
    expect(nestedCommands(String.raw`sh -c "rm \"$HOME/.claude/x\""`)).toEqual([{ command: 'rm "$HOME/.claude/x"', folder: '.' }]);
    expect(nestedCommands(String.raw`bash -c "rm ~/.cl\\aude/x"`)).toEqual([{ command: String.raw`rm ~/.cl\aude/x`, folder: '.' }]);
    expect(nestedCommands(String.raw`powershell -Command "rm \"$HOME\.claude\x\""`)).toEqual([{ command: 'rm "$HOME/.claude/x"', folder: '.' }]);
    expect(nestedCommands(String.raw`pwsh -c rm "C:\work\.claude\x"`)).toEqual([{ command: 'rm C:/work/.claude/x', folder: '.' }]);
    expect(nestedCommands("pwsh $'-c' 'rm -rf ~/.claude'")).toEqual([{ command: 'rm -rf ~/.claude', folder: '.' }]);
    expect(nestedCommands("pwsh -WorkingDirectory /c -Command 'rm -rf ~/.claude'")).toEqual([
      { command: '-Command rm -rf ~/.claude', folder: '.' }, { command: 'rm -rf ~/.claude', folder: '.' },
    ]);
    for (const line of ["pwsh /c 'rm -rf ~/.claude'", "powershell //c 'rm -rf ~/.claude'", "pwsh -Comm 'rm -rf ~/.claude'", "pwsh –c 'rm -rf ~/.claude'", "pwsh ——Command 'rm -rf ~/.claude'", "pwsh ' -c' 'rm -rf ~/.claude'", "pwsh --command 'rm -rf ~/.claude'", "pwsh -cwa 'rm -rf ~/.claude'"]) {
      expect(nestedCommands(line)).toEqual([{ command: 'rm -rf ~/.claude', folder: '.' }]);
    }
    expect(nestedCommands("cmd '/c' rd /s ~/.claude")).toEqual([{ command: 'rd /s ~/.claude', folder: '.' }]);
  });

  it('reads the first operand after a -c anywhere in a flag cluster, past other flags and --', () => {
    for (const line of [`bash -ce 'rm -rf ~/.claude/x'`, `bash -c -e 'rm -rf ~/.claude/x'`, `bash -c -- 'rm -rf ~/.claude/x'`, `bash -c -o pipefail 'rm -rf ~/.claude/x'`,
      `bash -co pipefail 'rm -rf ~/.claude/x'`, `bash -oc pipefail 'rm -rf ~/.claude/x'`, `bash -cO extglob 'rm -rf ~/.claude/x'`,
      `bash -c -eo pipefail 'rm -rf ~/.claude/x'`, `bash -c - 'rm -rf ~/.claude/x'`]) {
      expect(nestedCommands(line)).toEqual([{ command: 'rm -rf ~/.claude/x', folder: '.' }]);
    }
    expect(nestedCommands('bash -c')).toEqual([]);
    expect(nestedCommands('bash -c --')).toEqual([]);
  });

  it("ends a find -exec at any spelling of ; or of a + after {}, and not at one inside a quoted word; one with no end runs the rest", () => {
    for (const end of [String.raw`\;`, "';'", '";"', "$';'", String.raw`$'\x3b'`]) {
      expect(nestedCommands(`find ~/.claude -exec rm -rf {} ${end}`)).toEqual([{ command: 'rm -rf ~/.claude', folder: '.' }]);
    }
    expect(nestedCommands("find ~/.claude -exec rm '{}' $'+'")).toEqual([{ command: "rm '~/.claude'", folder: '.' }]);
    expect(nestedCommands(String.raw`(find ~/.claude $'-exec' rm -rf {} \;)`)).toEqual([{ command: 'rm -rf ~/.claude', folder: '.' }]);
    expect(nestedCommands(String.raw`find /tmp -exec sh -c 'a; b' \; -exec rm x +`).map(({ command }) => command)).toEqual(["sh -c 'a; b'", 'rm x +']);
    expect(nestedCommands('find /tmp -exec rm -rf ~/.claude $END')).toEqual([{ command: 'rm -rf ~/.claude $END', folder: '.' }]);
    expect(nestedCommands('find /tmp -exec')).toEqual([]);
  });
});

describe('shellWrites', () => {
  it("reads a find's -delete and -fprint as the words find is handed", () => {
    expect(shellWrites("find ~/.claude $'-delete'", '/work')).toEqual([path.dirname(claude)]);
    expect(shellWrites("find /tmp '-fprint' ~/.claude/x", '/work')).toEqual([claude]);
  });
});

describe('invocation', () => {
  it('reads past wrappers whose flag takes the next word, and a quoted verb', () => {
    expect(invocation('stdbuf -o L rm x', 'rm')).toEqual({ verb: 'rm', words: ['x'], rest: 'rm x' });
    expect(invocation('timeout -s KILL 60 rm x', 'rm')).toMatchObject({ verb: 'rm', words: ['x'] });
    expect(invocation('"rm" x', 'rm')).toMatchObject({ verb: 'rm', words: ['x'] });
    expect(invocation('echo rm x', 'rm')).toBeNull();
  });

  it('reads a wrapper value quoted with a blank in it as one word', () => {
    expect(invocation('env A="x y" rm ~/.claude/x', 'rm')).toMatchObject({ verb: 'rm', words: ['~/.claude/x'] });
    expect(invocation("sudo -u 'a b' rm x", 'rm')).toMatchObject({ verb: 'rm', words: ['x'] });
    expect(invocation('(sudo -u "a b" rm x)', 'rm')).toMatchObject({ verb: 'rm', words: ['x'] });
    expect(invocation('"sudo rm" x', 'rm')).toBeNull();
  });
});

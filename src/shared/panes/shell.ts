import { baseName } from '../app/base-name';
import type { Settings } from '../settings/settings';

const platformDefault: Record<string, string> = {
  darwin: '/bin/zsh',
  win32: 'powershell.exe',
};

// The settings file wins, then the two environment variables, then the platform. An empty
// shellCommand is the file saying "work it out", which is what it holds until someone sets one.
export function pickShell(
  settings: Settings,
  environment: Record<string, string | undefined>,
  platform: string,
): string {
  return (
    settings.shellCommand ||
    environment.SHELL_COMMAND ||
    environment.SHELL ||
    platformDefault[platform] ||
    '/bin/bash'
  );
}

// A dropped path goes to the shell as a word, so anything the shell would read as syntax — a space, a
// quote, a `$` — has to be quoted first. Plain paths are let through bare because that is what a path is
// supposed to look like at a prompt.
const SHELL_SAFE = /^[A-Za-z0-9_@%+=:,./-]+$/;

// PowerShell is the one shell here that does not quote the POSIX way. Both wrap the word in single
// quotes and differ only on a literal quote inside it: a POSIX shell has to close, escape and reopen,
// PowerShell doubles it, and each reads the other's form as garbage. Keyed off the shell that will
// actually receive the word rather than the platform, because SHELL_COMMAND lets a Mac run pwsh and
// Windows run git-bash. cmd.exe has no single-quote quoting at all and is not supported.
const POWERSHELL = /^(powershell|pwsh)(\.exe)?$/i;

function isPowerShell(shellCommand: string): boolean {
  return POWERSHELL.test(baseName(shellCommand));
}

// One word in single quotes the way every POSIX shell reads them. Inside single quotes the only way
// to write an apostrophe is to shut the quotes, escape it, and open them again. Exported because the
// review prompt builds shell lines for an agent to run and needs the same escape — two copies of this
// formula is one of them getting an edge case fixed and the other not.
//
// Always quotes, unlike quoteForShell below, which lets a plain path through bare so a dropped path
// still looks like a path at a prompt.
export function posixQuoted(word: string): string {
  return `'${word.replaceAll("'", "'\\''")}'`;
}

// PowerShell reads the typographic single quotes (U+2018 to U+201B) as quote characters too, so a
// pasted "don’t" would end the string just as "don't" would; each is doubled like the ASCII one.
export function quoteForShell(value: string, shellCommand: string): string {
  if (SHELL_SAFE.test(value)) return value;
  if (isPowerShell(shellCommand)) return `'${value.replace(/['\u2018-\u201B]/g, '$&$&')}'`;
  return posixQuoted(value);
}

// Windows PowerShell 5.1, the one Windows ships, and not pwsh. It is the only shell here that hands a
// program its arguments wrong: it wraps a word holding a space in double quotes and writes any double
// quote inside it through bare, so the program splits the word there and drops the quote. A worker's
// --settings is JSON, every key of it in double quotes, and arrived as `{hooks:{Stop:...` — not JSON,
// so Claude refused it and the pane never started. pwsh 7.3 and later escape the quotes themselves,
// and escaping them here as well would hand claude a backslash before every one.
const WINDOWS_POWERSHELL = /^powershell(\.exe)?$/i;

// Whether Windows PowerShell will wrap the word in double quotes on its way to the program. It looks
// for whitespace outside quotes, counting every double quote as opening or closing one — a backslash
// before it changes nothing to PowerShell, though it is what makes the program read it as a quote.
// So a word whose whitespace all sits between quotes, like JSON whose only spaces are inside its
// strings, goes out unwrapped and the program splits it at every space.
export function windowsPowerShellWraps(word: string): boolean {
  let quotes = 0;
  for (const character of word) {
    if (character === '"') quotes += 1;
    else if (/\s/.test(character) && quotes % 2 === 0) return true;
  }
  return false;
}

// A word for a program's command line, past the shell: escaped the way Windows splits a command line
// back into words, so it arrives as the word it was. Each double quote gets a backslash, and the
// backslashes right before it are doubled so they stay backslashes rather than escaping it. Trailing
// backslashes are doubled too when the word holds whitespace, because that is when PowerShell adds the
// closing quote they would otherwise escape.
//
// That escape only holds inside the quotes PowerShell adds, so a word with whitespace that it would
// not wrap starts with a space instead: whitespace before any quote, which it always wraps. A prompt
// does not mind one; JSON says it with workerSettings' space after its brace rather than reach here.
//
// Only for a program's words — claude's and nvim's. A path typed at the prompt may go to a cmdlet,
// which PowerShell hands its words untouched, and there the backslashes would be part of the path.
function programWord(value: string, shellCommand: string): string {
  if (!WINDOWS_POWERSHELL.test(baseName(shellCommand))) return quoteForShell(value, shellCommand);
  let escaped = value.replace(/(\\*)"/g, (_match, slashes: string) => `${slashes}${slashes}\\"`);
  if (/\s/.test(value)) {
    escaped = escaped.replace(/(\\+)$/, '$1$1');
    if (!windowsPowerShellWraps(escaped)) escaped = ` ${escaped}`;
  }
  return quoteForShell(escaped, shellCommand);
}

// What a drop on a terminal pane types: each path quoted, then the trailing space every terminal
// appends so a second drop starts a new word. A dropped file with no path on disk (an image dragged
// out of a web page) comes back from getPathForFile as '', and quoting that would type `'' ` into the
// pane, so it is skipped. Empty when nothing is left, and then nothing is typed at all.
export function droppedPathsText(paths: string[], shellCommand: string): string {
  const words = paths.filter(Boolean).map((entry) => quoteForShell(entry, shellCommand));
  return words.length === 0 ? '' : `${words.join(' ')} `;
}

// The editor pane runs nvim, and nvim has to be found on PATH. An app launched from the Dock inherits
// almost none of one — /usr/bin and /bin, no Homebrew — so the exec fails and the pane shows "[exited 1]"
// before it ever draws. Running nvim through the shell is what gives it a PATH the user recognises.
// Login and interactive, because the PATH is split across both halves and nvim needs all of it:
// `brew shellenv` lives in .zprofile, which only -l reads, while fnm, nvm, rbenv, pyenv and mise all
// initialise from .zshrc, which only -i reads. Take just one and nvim's language servers fail with
// "node: command not found" while the terminal pane beside them runs node fine. On a mac the five
// panes spawn a login and interactive shell (plainShellArguments), so this is the same PATH they have.
// The rc file costs about three quarters of a second, paid once when you first press Ctrl+N for a
// project, not per keystroke. `exec` leaves nvim as the pane's only process rather than parking a
// shell above it for as long as the pane is open.
//
// `--listen` is how anything else reaches this nvim once it is up: Ctrl+` sends the focused pane's
// scrollback to it over that socket. nvim creates the socket as it starts, well before its plugins
// finish, so the wait is the shell's startup and nothing more.
//
// `-c set title titlestring=%t` is what makes the editor pane say which file it has open. nvim's
// 'title' is off by default, so without it nvim never prints the title escape sequence and the pane
// reads a bare `nvim` forever. `titlestring` is set with it because nvim's own default title is
// `board.json (/Users/you/project) - Nvim` — the folder you are already in, and a second "Nvim" before
// the one paneLabel puts at the end — and the status bar is one line with no room for it. `%t` is
// the file's tail, so the pane reads `board.json · nvim`. `-c` runs after the user's config, so it
// wins over a config that left 'title' off or set a titlestring of its own.
export function editorArguments(shellCommand: string, socket: string): string[] {
  return asPaneProcess(shellCommand, `nvim --listen ${programWord(socket, shellCommand)} `
    + `-c ${programWord('set title titlestring=%t', shellCommand)}`);
}

// A program run as a pane's only process, through a login and interactive shell. One spelling for the
// editor and both agents, so a change to how a pane's program starts reaches all three: an agent
// resumed after a restart must start exactly the way the ship started it.
function asPaneProcess(shellCommand: string, command: string): string[] {
  return isPowerShell(shellCommand) ? ['-Command', command] : ['-lic', `exec ${command}`];
}

// A plain terminal pane's shell, which the pane's command records as no arguments at all. On a mac a
// login shell, as Terminal.app starts one: zsh reads .zprofile, where `brew shellenv` lives, only as a
// login shell, and the app started from the Dock has no Homebrew on its PATH, so lazygit typed at a
// plain pane's prompt was `command not found`. The pty makes it interactive as well. Elsewhere none,
// as Linux terminals start theirs (panes-decision-2); PowerShell has no -l anywhere.
const LOGIN = '-l';
export function plainShellArguments(shellCommand: string, platform: string): string[] {
  return platform === 'darwin' && !isPowerShell(shellCommand) ? [LOGIN] : [];
}

// Whether a shell's arguments are a plain pane's: what the pane host says a kept shell was started
// with, which the pane's command records as none (runsAnAgent reads any argument as an agent).
export function isPlainShell(shellArguments: readonly string[]): boolean {
  return shellArguments.length === 0 || (shellArguments.length === 1 && shellArguments[0] === LOGIN);
}

// The agent pane runs `claude` through the same shell the editor pane runs nvim through, and for the
// same reason spelled out above editorArguments: an app launched from the Dock inherits almost no
// PATH, and claude is installed wherever the user's shell manager put it. `exec` leaves claude as the
// pane's only process rather than parking a shell above it for as long as the work takes.
//
// PowerShell gets no `exec` — it has none — so the shell stays as claude's parent there.
//
// `session` is the conversation's id, chosen by the app so its session index has the row before Claude
// Code starts (session-index.ts).
export function agentArguments(shellCommand: string, prompt: string, session: string): string[] {
  return claudeArguments(shellCommand, ['--session-id', session, prompt]);
}

// The same start with any words after `claude`, each quoted on its own: the main session and its
// workers carry flags as well as a prompt, and a flag's value is text nobody here wrote.
export function claudeArguments(shellCommand: string, words: readonly string[]): string[] {
  const quoted = words.map((word) => programWord(word, shellCommand));
  return asPaneProcess(shellCommand, ['claude', ...quoted].join(' '));
}

// A session the app resumes as a card's agent, after a restart, starts the way the ship started it:
// the pane's only process, so the pane reads as the agent's for as long as Claude Code runs. The id is
// a UUID by the time it gets here — claude-resume.ts refuses anything else — so it needs no quoting.
// `flags` are the model, effort and mode it was started on (a mode only when one was chosen), each quoted.
export function agentResumeArguments(shellCommand: string, session: string, flags: readonly string[] = []): string[] {
  return asPaneProcess(shellCommand, ['claude', '--resume', session, ...flags.map((flag) => programWord(flag, shellCommand))].join(' '));
}

// A command the app runs outside a pane goes through the user's shell, login and interactive, for the same
// reason spelled out above editorArguments: an app launched from the Dock inherits almost no PATH, so
// `npm` is not found unless the shell's own startup files have run. `-l` is where Homebrew is and `-i`
// is where fnm, nvm, rbenv, pyenv and mise are, and a command needs both.
//
// No `exec`, unlike the panes: nothing is taking this process over. A shell started interactive without
// a tty can complain about job control on stderr, so read a command's answer from its stdout.
export function taskArguments(shellCommand: string, command: string): string[] {
  return isPowerShell(shellCommand) ? ['-Command', command] : ['-lic', command];
}

// Asking the shell where a program is. `command -v` is a POSIX builtin and PowerShell has no such
// thing — hand it one and it errors, so a Windows machine with nvim right there on the PATH is told
// nvim is not on its PATH. `Get-Command` is the PowerShell spelling, and `.Source` is the part of the
// object that is the path; without -ErrorAction it writes an error record instead of printing nothing.
export function locateCommand(shellCommand: string, program: string): string {
  return isPowerShell(shellCommand)
    ? `(Get-Command ${program} -ErrorAction SilentlyContinue).Source`
    : `command -v ${program}`;
}

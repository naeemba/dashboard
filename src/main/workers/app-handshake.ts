import type net from 'node:net';
import { isJobListRequest } from '../jobs/job-cli';
import { isOpenFoldersRequest } from '../projects/project-words';
import { HOOK_VERBS } from './session-cli';

// What a command and the app it asks agree on before any answer: that they are the same build, and
// that the app took the request at all.
//
// A rebuild swaps the command files under an app that is still running the old build, and the two can
// disagree on how a request ends. When the command started ending its request with a newline instead
// of closing its side, the old app kept waiting for the close, the command kept waiting for the
// answer, and `pane list` hung with no output until someone killed it. So the request carries the
// command's build stamp and the app refuses any other, and the app says it took the request the moment
// it has read it. A command that hears nothing in ACCEPTANCE_TIMEOUT stops waiting and says why.

// Long enough for an app busy with its own work, short enough that nobody reaches for Ctrl-C. Only the
// acceptance is timed: the answer itself can take as long as a worktree takes to make.
export const ACCEPTANCE_TIMEOUT = 5000;

// What the app writes once it has read a request it will answer. A bare newline, so the answer that
// follows still parses as JSON with it in front.
export const ACCEPTED = '\n';

// The request line is already written when the command gives up, so the app may still read it and act
// on it: an older app answers without ACCEPTED, and a busy one gets to it late.
export function unacceptedLine(milliseconds: number): string {
  return `the running Dashboard did not answer within ${milliseconds / 1000} seconds — `
    + 'it is most likely older than this command and needs a restart, and it may still act on the request: '
    + 'check `pane list` after restarting before asking again';
}

// Why the app will not answer a command of another build, or undefined when it will. A command older
// than the version stamp sends none. A hook's verb (HOOK_VERBS) is let through whatever its stamp: a
// refusal there goes to a hook log nobody reads, and the worker would stay running for good with its
// main never told, or a failed turn never sent on. notify's words have only grown words after the
// state, which the command drops and sends again when an older app refuses them (session-program.ts),
// and a state the app does not know is refused by parseSessionCommand. An app from before failed
// refuses it as another build, since its exception names only notify.
//
// A read, and release, are let through from a stamped build of the same major version: after an
// install main runs `pane list` and `pane release` before anyone restarts, and refusing them lost it
// every pane until the restart. Their words are a verb and a pane id or two flags, or for status the
// verb alone, an old parser refuses a flag it does not know, and a wrong answer to a read changes
// nothing (workers-decision-4). What `project list` asks is such a read, two words long. `job list` too, whose request is the one JSON object it has always been:
// after a rebuild the agent lists the running workers and jobs for the person to weigh a restart
// against (updates-decision-2).
const ACROSS_BUILDS = ['list', 'report', 'status', 'release'];
const readAcrossBuilds = (commandArguments: readonly string[]): boolean => ACROSS_BUILDS.includes(commandArguments[0]) || isJobListRequest(commandArguments) || isOpenFoldersRequest(commandArguments);
const major = (version: string) => version.split('.')[0];

// `dashboard app restart`'s whole request, taken from any build: it is sent by the build installed over
// the running one, to restart onto it (updates-decision-2). One word and never more, so every build
// that knows it reads it the same.
export const APP_RESTART_REQUEST = 'app-restart';
export const isRestartRequest = (commandArguments: readonly string[]): boolean => commandArguments.length === 1 && commandArguments[0] === APP_RESTART_REQUEST;

export function versionRefusal(appVersion: string, commandVersion: unknown, commandArguments: readonly string[]): string | undefined {
  if (commandVersion === appVersion || HOOK_VERBS.includes(commandArguments[0])) return undefined;
  if (isRestartRequest(commandArguments)) return undefined;
  if (typeof commandVersion === 'string' && major(commandVersion) === major(appVersion) && readAcrossBuilds(commandArguments)) return undefined;
  const command = typeof commandVersion === 'string' ? `v${commandVersion}` : 'an older build';
  return `this command is ${command} and the running Dashboard is v${appVersion} — the app needs a restart: ask the person, and on their yes run \`dashboard app restart\``;
}

// Calls silent once, and destroys the connection, when nothing comes back on it in time.
export function awaitAcceptance(connection: net.Socket, milliseconds: number, silent: () => void): void {
  const timer = setTimeout(() => {
    connection.destroy();
    silent();
  }, milliseconds);
  const heard = () => clearTimeout(timer);
  connection.once('data', heard);
  connection.once('close', heard);
}

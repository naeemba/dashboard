import { APP_RESTART_REQUEST } from '../workers/app-handshake';

// The `app` noun: the running app itself. Its one verb is the only door an agent restarts the app
// through, onto a build scripts/rebuild.sh or scripts/release.sh installed, and only once the person
// said yes in that conversation (workflow-rule-1, updates-decision-2). This file holds the words;
// app-program.ts the socket.

export const APP_USAGE = `app — the running Dashboard itself

  app restart    restart it onto the build installed over it, after the quit's own save steps

Only on the person's yes in this conversation: a restart ends every running agent turn, job and
terminal command. Ask them first, naming what runs (pane list, job list). Refused while the install
is still the build the app runs.`;

export function appRequestWords(words: readonly string[]): string[] | null {
  return words.length === 1 && words[0] === 'restart' ? [APP_RESTART_REQUEST] : null;
}

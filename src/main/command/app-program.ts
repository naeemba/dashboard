import { APP_RESTART_REQUEST } from '../workers/app-handshake';
import { askRunningApp } from '../workers/session-socket';

// The `app` noun: the running app itself. Its one verb is the only door an agent restarts the app
// through, onto a build scripts/rebuild.sh or scripts/release.sh installed, and only once the person
// said yes in that conversation (workflow-rule-1, updates-decision-2).

export const APP_USAGE = `app — the running Dashboard itself

  app restart    restart it onto the build installed over it, after the quit's own save steps

Only on the person's yes in this conversation: a restart ends every running agent turn, job and
terminal command. Ask them first, naming what runs (pane list, job list). Refused while the install
is still the build the app runs.`;

export function appRequestWords(words: readonly string[]): string[] | null {
  return words.length === 1 && words[0] === 'restart' ? [APP_RESTART_REQUEST] : null;
}

export async function runAppProgram(words: readonly string[]): Promise<number> {
  const request = appRequestWords(words);
  if (request === null) {
    process.stderr.write(`dashboard ${APP_USAGE}\n`);
    return 1;
  }
  return askRunningApp(request);
}

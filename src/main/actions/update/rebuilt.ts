import type { SessionReply, SessionRequest } from '../../workers/session-cli';
import { isRestartRequest } from '../../workers/app-handshake';
import { action, sessionReply, type BoundAction } from '../action';

// The app restarted onto a build installed over it (scripts/rebuild.sh, scripts/release.sh): its
// install's resources folder is no longer the one it started from. Only on `dashboard app restart`,
// which the agent that ran the install sends once the person said yes in that conversation
// (workflow-rule-1, updates-decision-2): nothing calls it by itself, since a restart ends every running
// agent turn and job. Through the quit's own steps, so the conversations the next launch resumes are
// saved.

type UpdateRebuiltPorts = {
  // The resources folder's inode when this app started, null for a development run, which has no
  // install; and now, null when nothing is there, as between rebuild.sh's two renames.
  launched: number | null;
  installed(): number | null;
  // True once restart() ran: Electron starts one instance per app.relaunch() once this one exits.
  restarting(): boolean;
  restart(): void;
};

export function installReplaced(launched: number, now: number | null): boolean {
  return now !== null && now !== launched;
}

export const updateRebuilt = action<UpdateRebuiltPorts, Record<string, never>, { output: string }>('update.rebuilt', {
  words: [],
  input: () => ({}),
  async run(ports) {
    if (ports.launched === null) return { refused: 'a development run has no install to restart onto' };
    if (!installReplaced(ports.launched, ports.installed())) return { refused: 'no new build is installed: the install is still the one this app runs' };
    if (ports.restarting()) return { refused: 'a restart is already under way' };
    ports.restart();
    return { output: 'restarting onto the build installed over this one' };
  },
});

// The session socket's door to it: the restart request's one word and nothing else, which the app
// takes from any build (app-handshake.ts). Every other request goes on to `otherwise`.
export function restartRequests(
  rebuilt: BoundAction,
  otherwise: (request: SessionRequest) => Promise<SessionReply>,
): (request: SessionRequest) => Promise<SessionReply> {
  return async (request) => (isRestartRequest(request.args) ? sessionReply(await rebuilt.call({})) : otherwise(request));
}

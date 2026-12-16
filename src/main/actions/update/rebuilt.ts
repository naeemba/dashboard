import { action } from '../action';

// The app restarted onto a build installed over it (scripts/rebuild.sh, updates-rule-1): its install's
// resources folder is no longer the one it started from. Unasked, since the person asked for the
// rebuild, but through the quit's own steps, so the conversations the next launch resumes are saved.
// No channel and no command word reaches it: only the app's own watch on its install calls it
// (update-actions.ts), so nothing but a new install restarts the app, and an agent replacing the
// install by hand is refused by the running-app guard.

type UpdateRebuiltPorts = {
  // The resources folder's inode when this app started, and now; null when nothing is there, as
  // between rebuild.sh's two renames.
  launched: number;
  installed(): number | null;
  restart(): void;
};

export function installReplaced(launched: number, now: number | null): boolean {
  return now !== null && now !== launched;
}

export const updateRebuilt = action<UpdateRebuiltPorts, Record<string, never>, { output: string }>('update.rebuilt', {
  words: [],
  input: () => ({}),
  async run(ports) {
    if (!installReplaced(ports.launched, ports.installed())) return { refused: 'the install is still the build this app started from' };
    ports.restart();
    return { output: 'a new build was installed: restarting onto it' };
  },
});

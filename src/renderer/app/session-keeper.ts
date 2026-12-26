import type { Session } from '../../shared/app/bridge';

// When the layout is saved, and what a launch puts back from it. What the layout holds is apply-layout.ts's.
export type SessionKeeperPorts = {
  current(): Session;
  save(session: Session): void;
  openProject(path: string): Promise<void>;
  // A saved project that would not open.
  failed(path: string, error: unknown): void;
  // Every project that opened back on the view, the pane and the names it had.
  apply(session: Session): void;
  // The page that was in front, shown.
  land(session: Session): void;
};

export type SessionKeeper = {
  save(): void;
  isRestoring(): boolean;
  // Saving stopped, for pages that are about to be built again, and let go on.
  hold(): void;
  resume(): void;
  restore(session: Session): Promise<void>;
};

export function createSessionKeeper(ports: SessionKeeperPorts): SessionKeeper {
  // True until restore() has put every project back, so the partial layouts it passes through on the
  // way are never the one on disk.
  let isRestoring = true;
  let lastSaved = '';
  return {
    isRestoring: () => isRestoring,
    hold() { isRestoring = true; },
    resume() { isRestoring = false; },
    save() {
      // A restore opens the projects one at a time, and each one redraws. Saving those would leave the file
      // holding two of your five projects for the whole of startup, so an app killed while it was still
      // opening them would come back next time with the three missing for good.
      if (isRestoring) return;
      const session = ports.current();
      // Typing a card title redraws the status bar on every keystroke and changes nothing here.
      const encoded = JSON.stringify(session);
      if (encoded === lastSaved) return;
      lastSaved = encoded;
      ports.save(session);
    },
    // Puts back what the last run was left on: the same projects in the same order, each on the view it was
    // showing, with the same pane focused. One at a time, because main hands out a slot per project in the
    // order they are opened and that order is the tab strip.
    async restore(session) {
      // Best-effort: one project that cannot be opened at all — a folder you have lost read permission on,
      // so the main process throws rather than reporting it missing — must not leave saving stopped for
      // the rest of the run. That would silently stop every later save, and a day's work would open
      // tomorrow as yesterday's layout. Half the layout back and saving is better than neither.
      try {
        for (const entry of session.pages) {
          // One folder you cannot stat must not cost you the projects saved behind it: the rest of the
          // layout still opens, and only the one that threw is dropped from this run.
          try {
            await ports.openProject(entry.path);
          } catch (error: unknown) {
            // Said out loud, because the save below rewrites the saved layout without this project: grant the
            // folder back next week and it is not in the layout any more. Last failure wins the span, which
            // is the difference between "it is gone" and "it is gone and I have no idea why".
            ports.failed(entry.path, error);
          }
        }
        ports.apply(session);
      } finally {
        // Saving again from here on, so the landing below is what writes the restored layout back — with any
        // project whose folder has gone missing already dropped from it.
        isRestoring = false;
        ports.land(session);
      }
    },
  };
}

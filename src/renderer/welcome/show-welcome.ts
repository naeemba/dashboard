import type { DashboardBridge, OpenProjects } from '../../shared/app/bridge';
import type { Settings } from '../../shared/settings/settings';
import { openWelcome } from './welcome-view';

// The welcome screen's ways in, out of renderer.ts: a new user's first launch, the settings row and the key.
export function createWelcome({ bridge, settings, keepSettings, applyProjects, openSlots, isAway, land, notice }: {
  bridge: DashboardBridge;
  settings(): Settings;
  keepSettings(next: Settings): Promise<string | null>;
  applyProjects(open: OpenProjects): void;
  openSlots(): number[];
  // The window shows another machine's session.
  isAway(): boolean;
  // Goes to the page of the slot, or back to the one in front.
  land(slot: number | null): void;
  notice(message: string): void;
}) {
  async function open(isAgain: boolean): Promise<void> {
    const opened = await openWelcome({
      bridge, isAgain, settings, keepSettings,
      async openProject(path) {
        // Read first: main tells the window of the project before it answers.
        const before = openSlots();
        const answer = await bridge.openProject(path);
        if (answer === null) return { refused: `${path} was not opened` };
        if ('refused' in answer) return answer;
        applyProjects(answer.open);
        return { slot: answer.index, isNew: !before.includes(answer.index) };
      },
      // One with something running in it is refused, and stays open beside the other. Main names its panes.
      async closeProject(slot, name) { await bridge.closeProject({ slot, name, names: null, onlyCheck: false }); },
    });
    land(opened?.slot ?? null);
  }
  return {
    open(): void {
      if (document.querySelector('.overlay.welcome') !== null) return;
      // Its agents, folders and settings are this machine's.
      if (isAway()) return notice('The first steps are about this machine: go back to its own session first');
      void open(true);
    },
    async openAtLaunch(): Promise<void> {
      if (await bridge.isWelcomeDue()) await open(false);
    },
  };
}

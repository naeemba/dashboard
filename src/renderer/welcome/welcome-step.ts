import type { DashboardBridge, Refused } from '../../shared/app/bridge';
import type { Settings } from '../../shared/settings/settings';
import type { ProfileChange, Repository, WelcomeRead } from '../../shared/welcome/welcome';
import { icon } from '../app/icons';
import { part } from '../parts/part';
import type { Freedom, Switches } from './freedom';
import type { OpenedProject } from './opened-project';

// What a step of the welcome screen is, and what it is given (docs/welcome). welcome-view.ts is the frame
// around them.

export type StepRow = {
  element: HTMLElement;
  // The arrows or a click came to it.
  arrive?: () => void;
  // Left and right.
  change?: (step: -1 | 1) => void;
  // Space, and a click on a row that is not chosen by coming to it. It draws what it changed itself.
  press?: () => void;
};

export type Step = {
  title: string;
  text: string;
  body: (Node | null)[];
  rows: StepRow[];
  // The row the keyboard is on where the step says it itself, -1 for none.
  at?: number;
  // The main button, and what it does when that is not only the next step.
  next: string;
  go?: () => void | Promise<void>;
  // The keys of this step, before Enter and Escape: each key with what it does.
  hints: [string, string][];
  // What C copies.
  copy?: () => void;
  // The box to type in, which then has the keyboard.
  box?: HTMLInputElement;
};

export type WelcomePorts = {
  bridge: DashboardBridge;
  // A person who has been here before: the last button is Done, and the first step can be closed.
  isAgain: boolean;
  settings(): Settings;
  // Takes the settings at once; the refusal of the save, or null.
  keepSettings(next: Settings): Promise<string | null>;
  // Opens a project without going to its page, so that nothing starts in it yet: the slot it has, and whether
  // it was not open before.
  openProject(path: string): Promise<{ slot: number; isNew: boolean } | Refused>;
  closeProject(slot: number, name: string): Promise<void>;
};

export type WelcomeState = {
  step: number;
  // The model list or the switches, one further in than their step.
  isInside: boolean;
  row: number;
  // Null until main first answered.
  read: WelcomeRead | null;
  agent: string | null;
  // The row the arrows are on among those not installed.
  lookedAt: string | null;
  model: string | null;
  // One for the whole visit: made again at each letter, it would lose the caret and a word being composed.
  filter: HTMLInputElement;
  isModelMissing: boolean;
  // The command that was copied, whose button says so.
  copied: string | null;
  freedom: Freedom | null;
  switches: Switches | null;
  repositories: Repository[] | null;
  picked: Omit<Repository, 'changedAt'> | null;
  // A path, `other` or `later`; null for the first that is listed.
  folder: string | null;
  opened: OpenedProject | null;
  fonts: string[];
  // Why the last choice was not kept.
  refusal: string;
};

export type StepContext = {
  ports: WelcomePorts;
  state: WelcomeState;
  redraw(): void;
  goOn(): void;
  goInside(): void;
  // Goes on once the change is written, and says why on the screen when it was not.
  keepProfile(change: ProfileChange): Promise<void>;
  keepSettings(next: Settings): void;
};

export { part };

export const caption = (text: string): HTMLElement => part('p', 'welcome-caption', text);
export const note = (...content: (Node | string)[]): HTMLElement => part('p', 'welcome-note', ...content);
export const alertNote = (text: string): HTMLElement => part('p', 'welcome-note alert', icon('warn'), part('span', '', text));

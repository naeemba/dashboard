import { isRepeatFailure } from '../../shared/app/log-entry';

// How long a status-bar message stays, and when an error raises a desktop banner. Many owners never
// clear what they wrote: a refusal from the Claude screen sat on the bar until the app restarted.
// So every message goes by itself, a notice after a short read and an error after a long one, and a
// longer sentence is given the time it takes to read (errors-decision-5).
export const NOTICE_LIFETIME_MS = 8_000;
export const ERROR_LIFETIME_MS = 20_000;
// About fifteen characters a second, read slowly.
const READING_MS_PER_CHARACTER = 70;

export type StatusKind = 'notice' | 'error';

export function messageLifetime(kind: StatusKind, message: string): number {
  const floor = kind === 'error' ? ERROR_LIFETIME_MS : NOTICE_LIFETIME_MS;
  return Math.max(floor, message.length * READING_MS_PER_CHARACTER);
}

// The bar has the height of one line, and a reason can have several.
export function onStatusLine(message: string): string {
  return message.trim().replace(/\s*\n\s*/g, ' · ');
}

// A banner only for an error, only while the window is not in front (you are already looking at the
// bar otherwise), only with settings errors.notify on, and once per sentence, again only after it has been quiet
// for a minute: a failure on a timer would otherwise raise one every tick. `lastRaised` is recorded only when a banner is due, so
// an error first seen with the window focused still raises one when it repeats after you look away.
export function raisesErrorBanner(
  lastRaised: Map<string, number>, message: string, at: number, windowFocused: boolean, enabled: boolean,
): boolean {
  if (message === '' || windowFocused || !enabled) return false;
  return !isRepeatFailure(lastRaised, message, at);
}

// Whether a click on the bar or a bare Escape clears what it says. A held line says work is under way
// (a release downloading) and goes only when its owner clears or replaces it: the Escape that closes
// its dialog must not leave the bar blank while the work runs.
export function dismissClears(line: StatusLine): boolean {
  return !line.held;
}

// `kind` is null for a line that stays until cleared.
export type StatusLine = { owner: string; message: string; held: boolean; kind: StatusKind | null };
export type StatusBar = { shown: StatusLine | null; held: StatusLine | null };

// The bar after `line.owner` writes `line.message`; an empty message clears. Only the owner of what is
// shown clears it: a clean read elsewhere must not wipe another owner's failure. A held line stays under
// a newer message and is shown again once that one clears, until its own owner clears or replaces it,
// so a job failing mid-download does not leave the bar blank for the rest of the download. Its owner
// rewriting it there (the download's progress) moves it on underneath, and the newer message stays.
//
// A line that says how things stand waits the same way under another owner's error: it is as true a
// minute later, and an error said once (a file of 2.x's not read in) would be gone unread, as the check
// for a newer release answers a second after launch (errors-decision-6).
export function writeStatus(bar: StatusBar, line: StatusLine): StatusBar {
  const ownHeld = bar.held?.owner === line.owner;
  const stands = line.message !== '' && line.kind === null && !line.held;
  if (stands && bar.shown?.kind === 'error' && bar.shown.owner !== line.owner) {
    return { shown: bar.shown, held: bar.held?.held === true && !ownHeld ? bar.held : line };
  }
  if (line.held && line.message !== '' && ownHeld && bar.held?.held === true && bar.shown !== null && bar.shown.owner !== line.owner) {
    return { shown: bar.shown, held: line };
  }
  const held = line.held && line.message !== '' ? line : ownHeld ? null : bar.held;
  if (line.message !== '') return { shown: line, held };
  if (bar.shown?.owner !== line.owner) return { shown: bar.shown, held };
  return { shown: held, held };
}

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { isRecord } from '../../shared/app/is-record';
import { parseSettings, withoutShipped, type Settings } from '../../shared/settings/settings';
import { storedTheme } from '../../shared/settings/theme-choice';
import { linkWriteTarget } from '../app/link-chain';
import type { Refused } from '../../shared/app/bridge';
import { failureText } from '../../shared/errors/failure';
import { readText } from '../app/missing-file';
import { replaceFile } from '../app/replace-file';
import { ExpectedFailure } from '../command/failure-line';
import { configHome } from '../app/config-home';
import { jsonMistake } from './json-mistake';

// The folder settings.json and the packaged app's .env share, so moving one moves both.
export function configFolder(environment: Readonly<Record<string, string | undefined>>, home: string): string {
  return path.join(configHome(environment, home), 'dashboard');
}

// In configFolder beside the .env, not in Electron's userData directory. userData is
// ~/Library/Application Support/Dashboard on macOS, and the point of this file is that a person opens
// it in an editor — delete it, or empty it to {}, and everything is back to how it shipped. What
// gets written is the whole Settings object, every action's key included, so a line in there is
// not proof anyone chose it.
export function settingsFilePath(environment: Readonly<Record<string, string | undefined>>, home: string): string {
  return path.join(configFolder(environment, home), 'settings.json');
}

// A missing or damaged file means the defaults, for a command that only looks. The launch reads it through
// settingsAtLaunch, which stops on a damaged one.
export function readSettings(file: string, isMac: boolean): Settings {
  try {
    return parseSettings(JSON.parse(readFileSync(file, 'utf8')), isMac);
  } catch {
    return parseSettings({}, isMac);
  }
}

// Indented and newline-terminated, because the point of this file is that a person opens it in an
// editor.
function serialize(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

// The one way settings.json is written, by the app and the `budget` command alike. Whole or not at
// all: each reads the file while the other writes it, and a save cut off by a crash or a full disk would
// otherwise leave a file the next launch reads as the defaults, host token and all. Readable by this
// account only: the file holds the host's token and the one this screen joins with, and either is
// enough to type into a shell; the mode is set before the rename, so it also tightens a file an older
// build left readable by every account on the machine. Through the link chain, as linkWriteTarget
// says; one it refuses is answered, never written, so every writer can say so: the settings screen,
// the launch's warning, the budget command.
function writePrivately(file: string, text: string): Refused | undefined {
  const target = linkWriteTarget(file);
  if ('refused' in target) return { refused: `${file} not written: ${target.refused}` };
  replaceFile(target.path, text, 0o600);
  return undefined;
}

// What the app itself never writes: browser.proxy, by hand or by `browser proxy`, and profiles, rules and
// projects, by hand. A save puts back the file's own block as it was typed, not what parseSettings made of it or
// what the app read before the last edit: a proxy with a typo in its server reads as null, the default,
// and the save would otherwise drop it, host list and all. $schema is the line an editor finds the schema by.
// A file that is not there (null) has no block to keep, and gets back what the app read.
const HAND_WRITTEN = ['profiles', 'rules', 'projects'];
function withFilesOwn(written: unknown, stored: Record<string, unknown> | null): unknown {
  if (!isRecord(written) || stored === null) return written;
  const kept = Object.entries(stored).filter(([name]) => HAND_WRITTEN.includes(name));
  const rest = Object.entries(written).filter(([name]) => !HAND_WRITTEN.includes(name));
  const browser = { ...(isRecord(written.browser) ? written.browser : {}) };
  delete browser.proxy;
  if (isRecord(stored.browser) && 'proxy' in stored.browser) browser.proxy = stored.browser.proxy;
  return { ...('$schema' in stored && { $schema: stored.$schema }), ...Object.fromEntries([...rest, ...kept]), browser };
}

// isMac is here rather than at the call site because withoutShipped is not optional: a caller that
// forgot it would write this build's defaults into the file and freeze them, with nothing failing.
// Answers a refusal, which the caller shows: linkWriteTarget's, or a file that does not read, which is never
// written over (settings-decision-5). A write that fails is swallowed: losing a settings change is a
// nuisance, losing the window is not.
export function writeSettings(file: string, settings: Settings, isMac: boolean): Refused | undefined {
  let stored: Record<string, unknown> | null;
  try {
    stored = storedSettings(file);
  } catch (error: unknown) {
    return { refused: failureText(error) };
  }
  try {
    const written = { ...settings, theme: storedTheme(settings.theme, settings.appearance.v3) };
    return writePrivately(file, serialize(withFilesOwn(withoutShipped(written, isMac), stored)));
  } catch {
    // The change is live in this run; it just will not survive a restart.
    return undefined;
  }
}

// The launch tidy: the file's own lines, minus the ones this build already ships. A file an older build
// wrote named every key and every colour, so nothing in it could ever follow a default that moved; this
// takes those lines back out and the next move reaches it.
// Only a file that is there and reads as JSON is touched. A damaged one is left exactly as it is —
// rewriting it would throw away the text whoever is fixing it is looking at. A file with nothing to
// take out is left alone too, down to its bytes: keep settings.json in a dotfiles repo and a launch
// must not show up there as a change.
// Never refused: it writes only a file it has just read, and a link chain whose end folder is not
// there (the one refusal, linkWriteTarget) has no file to read.
export function tidySettingsFile(file: string, isMac: boolean): void {
  try {
    const stored = JSON.parse(readFileSync(file, 'utf8'));
    const tidied = withoutShipped(stored, isMac);
    // A map holding only Default's colours thins to an empty one, which on the v3 look means Near Black:
    // written as the save would, the next launch still opens on Default.
    if (isRecord(tidied) && isRecord(tidied.theme) && Object.keys(tidied.theme).length === 0) {
      const { theme, appearance } = parseSettings(stored, isMac);
      tidied.theme = storedTheme(theme, appearance.v3);
    }
    if (JSON.stringify(tidied) !== JSON.stringify(stored)) writePrivately(file, serialize(tidied));
  } catch {
    // No file, nothing readable in it, or nowhere to write it back. All three mean: leave it alone.
  }
}

// The port of settings.cap, settings.pace (`budget --cap`, `budget --pace`), settings.workers
// (`workers --model`, `--effort`, `--every-model`) and settings.proxy (`browser proxy set`, `clear`),
// the file's second writer beside settings.write: the app need not be running, and a running one
// adopts the change when the file does (adoptedSettings). Only the given fields of the section change;
// every other line is written back as it was. A file that does not read as an object is refused rather
// than replaced: one setting is not worth the rest of somebody's.
export function writeSettingsSection<Section extends 'budget' | 'workers' | 'browser'>(file: string, section: Section, fields: Partial<Settings[Section]>): void {
  const stored = storedSettings(file) ?? {};
  const kept = isRecord(stored[section]) ? stored[section] : {};
  const refusal = writeStored(file, { ...stored, [section]: { ...kept, ...fields } });
  if (refusal !== undefined) throw new ExpectedFailure(refusal.refused);
}

// The file as it is written, for the launch's check and for every writer: what it throws is why the file
// does not read. Null when it is not there.
export function storedSettings(file: string): Record<string, unknown> | null {
  const text = readText(file);
  if (text === null) return null;
  const read = settingsIn(text);
  if ('refused' in read) throw new ExpectedFailure(`${file} ${read.refused}; fix it, then try again`);
  return read.stored;
}

// Whether a text reads as a settings.json at all. The refusal goes after the file's name.
export function settingsIn(text: string): { stored: Record<string, unknown> } | Refused {
  let stored: unknown;
  try {
    stored = JSON.parse(text);
  } catch {
    return { refused: `does not read, ${jsonMistake(text)}` };
  }
  return isRecord(stored) ? { stored } : { refused: 'does not hold an object' };
}

export const writeStored = (file: string, stored: Record<string, unknown>): Refused | undefined => writePrivately(file, serialize(stored));

// What the app takes from the file when it changes on disk: `budget --cap`, or an edit by hand. Null
// leaves the app's settings as they are: a file that is gone (the app's own next write brings it back,
// and the host token with it) or that does not hold an object, as one half-saved in an editor does not,
// and one that says what the app already holds, as its own writes do.
export function adoptedSettings(file: string, current: Settings, isMac: boolean): Settings | null {
  let next: Settings;
  try {
    const stored = storedSettings(file);
    if (stored === null) return null;
    next = parseSettings(stored, isMac);
  } catch {
    return null;
  }
  // A file with no host token (reset to {}, or the host block deleted) keeps the live one: an empty
  // token would lock out the screen that holds it, as resetAll's keeping it avoids.
  if (next.host.token === '') next = { ...next, host: { ...next.host, token: current.host.token } };
  // Both parsed, so the key order a screen's copy was built in is not a change.
  return JSON.stringify(next) === JSON.stringify(parseSettings(current, isMac)) ? null : next;
}

import { readFileSync, readlinkSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { isRecord } from '../../shared/app/is-record';
import { parseSettings, withoutShipped, type Settings } from '../../shared/settings/settings';
import { readText } from '../app/missing-file';
import { replaceFile } from '../app/replace-file';
import { ExpectedFailure } from '../command/failure-line';

// Beside the .env file main already reads, not in Electron's userData directory. userData is
// ~/Library/Application Support/Dashboard on macOS, and the point of this file is that a person opens
// it in an editor — delete it, or empty it to {}, and everything is back to how it shipped. What
// gets written is the whole Settings object, every action's key included, so a line in there is
// not proof anyone chose it.
export function settingsFilePath(home: string, xdgConfigHome: string | undefined): string {
  const configHome = xdgConfigHome || path.join(home, '.config');
  return path.join(configHome, 'dashboard', 'settings.json');
}

// Like the session and recents files, reading and writing alike: a missing or damaged file means the
// defaults, and a write that fails must not take down whatever the caller was doing. Losing a settings
// change is a nuisance; losing the window is not.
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
// build left readable by every account on the machine.
function writePrivately(file: string, text: string): void {
  replaceFile(linkTarget(file), text, 0o600);
}

// browser.proxy is written by hand only, so a save puts back the file's own block as it was typed, not
// what parseSettings made of it: one with a typo in its server reads as null, the default, and the save
// would otherwise drop it, host list and all. A file that is not there or not JSON has no block to keep.
function withFileProxy(written: unknown, file: string): unknown {
  let stored: unknown;
  try {
    stored = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return written;
  }
  if (!isRecord(written) || !isRecord(stored)) return written;
  const browser = { ...(isRecord(written.browser) ? written.browser : {}) };
  delete browser.proxy;
  if (isRecord(stored.browser) && 'proxy' in stored.browser) browser.proxy = stored.browser.proxy;
  return { ...written, browser };
}

// isMac is here rather than at the call site because withoutShipped is not optional: a caller that
// forgot it would write this build's defaults into the file and freeze them, with nothing failing.
export function writeSettings(file: string, settings: Settings, isMac: boolean): void {
  try {
    writePrivately(file, serialize(withFileProxy(withoutShipped(settings, isMac), file)));
  } catch {
    // The change is live in this run; it just will not survive a restart.
  }
}

// The launch tidy: the file's own lines, minus the ones this build already ships. A file an older build
// wrote named every key and every colour, so nothing in it could ever follow a default that moved; this
// takes those lines back out and the next move reaches it.
// Only a file that is there and reads as JSON is touched. A damaged one is left exactly as it is —
// rewriting it would throw away the text whoever is fixing it is looking at. A file with nothing to
// take out is left alone too, down to its bytes: keep settings.json in a dotfiles repo and a launch
// must not show up there as a change.
export function tidySettingsFile(file: string, isMac: boolean): void {
  try {
    const stored = JSON.parse(readFileSync(file, 'utf8'));
    const tidied = withoutShipped(stored, isMac);
    if (JSON.stringify(tidied) !== JSON.stringify(stored)) writePrivately(file, serialize(tidied));
  } catch {
    // No file, nothing readable in it, or nowhere to write it back. All three mean: leave it alone.
  }
}

// The port of settings.cap and settings.pace (`budget --cap`, `budget --pace`), the file's second
// writer beside settings.write: the app need not be running, and a running one adopts the change when
// the file does (adoptedSettings). Only the given budget fields change; every other line is written
// back as it was. A file that does not read as an object is refused rather than replaced: the budget
// is not worth the rest of somebody's settings.
export function writeBudget(file: string, fields: Partial<Settings['budget']>): void {
  const text = readText(file);
  let stored: unknown;
  try {
    stored = JSON.parse(text ?? '{}');
  } catch {
    throw new ExpectedFailure(`${file} does not read as JSON; fix it, then set the budget again`);
  }
  if (!isRecord(stored)) throw new ExpectedFailure(`${file} does not hold an object; fix it, then set the budget again`);
  const budget = isRecord(stored.budget) ? stored.budget : {};
  writePrivately(file, serialize({ ...stored, budget: { ...budget, ...fields } }));
}

// Renamed over the file the link chain ends at, not a link in it, so a settings.json symlinked from a
// dotfiles repo, even through a second link, stays a link. A chain ending at nothing yet is followed
// hop by hop, so the write creates the file its last link names; 40 hops, the kernel's limit, stops a
// loop.
function linkTarget(file: string): string {
  try {
    return realpathSync(file);
  } catch {
    let target = file;
    for (let hop = 0; hop < 40; hop += 1) {
      try {
        target = path.resolve(path.dirname(target), readlinkSync(target));
      } catch {
        break;
      }
    }
    return target;
  }
}

// What the app takes from the file when it changes on disk: `budget --cap`, or an edit by hand. Null
// leaves the app's settings as they are: a file that is gone (the app's own next write brings it back,
// and the host token with it) or that does not parse, as one half-saved in an editor does, and one
// that says what the app already holds, as its own writes do.
export function adoptedSettings(file: string, current: Settings, isMac: boolean): Settings | null {
  let next: Settings;
  try {
    next = parseSettings(JSON.parse(readFileSync(file, 'utf8')), isMac);
  } catch {
    return null;
  }
  // A file with no host token (reset to {}, or the host block deleted) keeps the live one: an empty
  // token would lock out the screen that holds it, as resetAll's keeping it avoids.
  if (next.host.token === '') next = { ...next, host: { ...next.host, token: current.host.token } };
  // Both parsed, so the key order a screen's copy was built in is not a change.
  return JSON.stringify(next) === JSON.stringify(parseSettings(current, isMac)) ? null : next;
}

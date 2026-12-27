import path from 'node:path';
import { failureText } from '../../shared/errors/failure';
import { parseSettings, type Settings } from '../../shared/settings/settings';
import { replaceFileIfChanged } from '../app/replace-file';
import { SETTINGS_SCHEMA, SETTINGS_SCHEMA_FILE } from './settings-schema';
import { storedSettings } from './settings-store';

// settings.json as a launch finds it. One that is there and does not read stops the launch
// (settings-decision-5): read as empty, the launch's own save of the host token replaced the whole of it,
// and the rule that holds main to the sandbox went with it. No file is a new user. Answers what it read, so
// the launch never reads again a file that an editor may be halfway through saving by then.
export function settingsAtLaunch(file: string, isMac: boolean, stop: (title: string, detail: string) => never): Settings {
  // Before the check, so whoever corrects the file has the schema of the app that refused it.
  try {
    replaceFileIfChanged(path.join(path.dirname(file), SETTINGS_SCHEMA_FILE), `${JSON.stringify(SETTINGS_SCHEMA, null, 2)}\n`);
  } catch {
    // An editor then marks nothing, or by the last build's schema. The app itself never reads it.
  }
  try {
    return parseSettings(storedSettings(file) ?? {}, isMac);
  } catch (error: unknown) {
    return stop('Dashboard cannot read its settings', `${failureText(error)}.\n\nThe file has not been changed, and agents left running still are.`);
  }
}

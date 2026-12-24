import path from 'node:path';
import { DASHBOARD_FOLDER_NAME } from '../app/dashboard-folder';
import { realPath } from '../app/real-path';
import { userDataFolder } from '../command/app-address';

const RECORDS_FILE = 'dashboard.sqlite';

// Where this copy of the app keeps its records: ~/.dashboard for the installed app, and its own
// userData for any other copy (a demo, a test, a screenshot run), so none of them reaches the person's.
// Told by the folder and never by the --user-data-dir flag: a pane's command starts the installed app
// with that flag too, naming its own folder (start-app.ts).
//
// The installed app's folder is worked out with no environment, so XDG_CONFIG_HOME does not move it: two
// copies with one home and a config folder each are two userData folders, hold two single-instance
// locks, and would both open the file in ~/.dashboard. An app always run with it set keeps its records
// in its userData (records-decision-2).
export function recordsFile(userData: string, home: string, platform: string): string {
  const installed = realPath(userData) === realPath(userDataFolder(platform, {}, home));
  return path.join(installed ? path.join(home, DASHBOARD_FOLDER_NAME) : userData, RECORDS_FILE);
}

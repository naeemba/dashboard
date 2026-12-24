import path from 'node:path';
import { DASHBOARD_FOLDER_NAME } from '../app/dashboard-folder';
import { realPath } from '../app/real-path';
import { userDataFolder } from '../command/app-address';

const RECORDS_FILE = 'dashboard.sqlite';

// Where this copy of the app keeps its records: ~/.dashboard for the installed app, and its own
// userData for any other copy (a demo, a test, a screenshot run), so none of them reaches the person's.
// Told by the folder, never by the --user-data-dir flag, which a pane's command passes for the installed
// app too (start-app.ts). No environment is passed, so that XDG_CONFIG_HOME cannot make two copies both
// count as installed (records-decision-2).
export function recordsFile(userData: string, home: string, platform: string): string {
  const installed = realPath(userData) === realPath(userDataFolder(platform, {}, home));
  return path.join(installed ? path.join(home, DASHBOARD_FOLDER_NAME) : userData, RECORDS_FILE);
}

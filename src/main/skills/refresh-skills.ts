import { existsSync } from 'node:fs';
import path from 'node:path';
import { installSkills } from './install-skills';

// Writes this build's skills, a line logged for each it could not. The installed app only: every
// session on the machine runs that copy, and a dev run from a half-done branch would hand them its own.
// Nothing for a person with no Claude (skills-decision-6), who has neither ~/.claude nor `claudeFolder`:
// Claude makes it as it signs in. `claudeStarts` is a Claude session about to start: its hooks run the
// guard from ~/.claude, so that has to be there whatever the folder says.
export const skillRefresh = (app: { packaged: boolean; home: string; claudeFolder: string; userData: string }, buildFolder: string, warn: (message: string) => void) => (claudeStarts = false): void => {
  if (!app.packaged) return;
  if (claudeStarts || existsSync(path.join(app.home, '.claude')) || existsSync(app.claudeFolder)) installSkills(app.home, buildFolder, app.userData).forEach(warn);
};

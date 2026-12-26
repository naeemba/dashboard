import { existsSync } from 'node:fs';
import path from 'node:path';
import { installSkills } from './install-skills';

// Writes this build's skills, a line logged for each it could not. The installed app only: every
// session on the machine runs that copy, and a dev run from a half-done branch would hand them its own.
// Nothing for a person with no Claude (skills-decision-6), who has no ~/.claude: Claude makes it as it signs in.
export const skillRefresh = (app: { packaged: boolean; home: string; userData: string }, buildFolder: string, warn: (message: string) => void) => (): void => {
  if (app.packaged && existsSync(path.join(app.home, '.claude'))) installSkills(app.home, buildFolder, app.userData).forEach(warn);
};

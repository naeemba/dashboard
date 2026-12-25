import { installSkills } from './install-skills';

// Writes this build's skills, a line logged for each it could not. The installed app only: every
// session on the machine runs that copy, and a dev run from a half-done branch would hand them its own.
export const skillRefresh = (app: { packaged: boolean; home: string; userData: string }, buildFolder: string, warn: (message: string) => void) => (): void => {
  if (app.packaged) installSkills(app.home, buildFolder, app.userData).forEach(warn);
};

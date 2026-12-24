import { app } from 'electron';
import { installSkills } from './install-skills';

// Writes this build's skills, a line logged for each it could not. The installed app only: every
// session on the machine runs that copy, and a dev run from a half-done branch would hand them its own.
export const skillRefresh = (buildFolder: string, warn: (message: string) => void) => (): void => {
  if (app.isPackaged) installSkills(app.getPath('home'), buildFolder, app.getPath('userData')).forEach(warn);
};

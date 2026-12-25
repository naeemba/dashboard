import { WELCOME_CHANNELS, type FolderPick, type Repository, type WelcomeRead } from '../../shared/welcome/welcome';
import { folderDialogRefusal } from '../../shared/remote-host/screens';
import { bind, isRefused, registerActions } from '../actions/action';
import { settingsProfile } from '../actions/settings/profile';
import type { AskAgent } from '../agents/profiles/machine-choice';
import { RECIPES } from '../agents/recipes/recipes';
import type { Channels } from '../app/channels';
import { programOnPath } from '../app/node-on-path';
import { pickedFolder, projectFromPath } from '../app/projects';
import { writtenPath } from '../projects/projects-first';
import { realPath } from '../app/real-path';
import { ExpectedFailure } from '../command/failure-line';
import { missingSandbox } from '../sandbox/missing-sandbox';
import { storedSettings, writeStored } from '../settings/settings-store';
import { agentWatch } from './agent-watch';
import { everydayProfile, withEverydayProfile } from './everyday-profile';
import { recentRepositories } from './recent-repositories';

// The welcome screen's door to main (docs/welcome): what it reads, and the two things it sets that the
// settings screen has no row for.
export function registerWelcome(table: Channels, { isDue, settingsFile, home, searchPath, ask, openProjects, chooseFolder }: {
  // It opens by itself at this launch.
  isDue: boolean;
  settingsFile: string;
  home: string;
  searchPath(): Promise<string>;
  ask: AskAgent;
  // The paths of the projects open now.
  openProjects(): string[];
  chooseFolder(): Promise<string | null>;
}): void {
  const agents = agentWatch({
    recipes: RECIPES,
    isInstalled: async ({ program }) => programOnPath(await searchPath(), program) !== undefined,
    // As a start with nothing chosen asks: no model, and no switch turned.
    ask: (recipe) => ask(recipe, null, {}),
    now: Date.now,
  });
  // Null for a file somebody is still correcting.
  const stored = (): Record<string, unknown> | null => {
    try {
      return storedSettings(settingsFile);
    } catch (error: unknown) {
      if (error instanceof ExpectedFailure) return null;
      throw error;
    }
  };
  let due = isDue;
  table.handle(WELCOME_CHANNELS.due, (): boolean => {
    const answer = due;
    due = false;
    return answer;
  });
  table.handle(WELCOME_CHANNELS.read, async (): Promise<WelcomeRead> => ({
    agents: agents.read(),
    unprotected: missingSandbox(process.platform, await searchPath()) ?? agents.unprotected(),
    ...everydayProfile(stored() ?? {}),
  }));
  table.handle(WELCOME_CHANNELS.repositories, async (): Promise<Repository[]> => {
    const open = new Set(openProjects().map(realPath));
    return (await recentRepositories(home)).filter(({ path }) => !open.has(realPath(path)));
  });
  // The folder alone: the project opens when the person goes on.
  table.handle(WELCOME_CHANNELS.folder, async (screen): Promise<FolderPick> => {
    const refused = folderDialogRefusal(screen);
    if (refused !== null) return { refused };
    const chosen = await chooseFolder();
    if (chosen === null) return null;
    const folder = pickedFolder(chosen);
    return isRefused(folder) ? folder : { name: projectFromPath(folder.path).name, path: folder.path, place: writtenPath(folder.path, home) };
  });
  registerActions(table, [bind(settingsProfile, {
    agents: RECIPES.map(({ id }) => id),
    needModel: RECIPES.filter(({ needsModel }) => needsModel).map(({ id }) => id),
    writeFile(change) {
      const before = stored();
      if (before === null) return { refused: `${settingsFile} does not read as a set of settings. Correct it, then choose again.` };
      const written = withEverydayProfile(before, change, RECIPES[0].id);
      if (written === null) return undefined;
      return isRefused(written) ? written : writeStored(settingsFile, { ...before, ...written });
    },
  })]);
}

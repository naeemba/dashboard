import { AGENTS_CHANNEL, WELCOME_CHANNELS, type EverydayRead, type FolderPick, type Repository, type WelcomeRead } from '../../shared/welcome/welcome';
import type { Refused } from '../../shared/app/bridge';
import { failureText } from '../../shared/errors/failure';
import { bind, isRefused, registerActions } from '../actions/action';
import { folderFromDialog } from '../actions/project/project-actions';
import { settingsProfile } from '../actions/settings/profile';
import type { AskAgent } from '../agents/profiles/machine-choice';
import { RECIPES } from '../agents/recipes/recipes';
import type { Channels } from '../app/channels';
import { programOnPath } from '../app/node-on-path';
import { projectFromPath } from '../app/projects';
import { writtenPath } from '../projects/projects-first';
import { readWithCoolDown } from '../app/read-once';
import { realPath } from '../app/real-path';
import { ExpectedFailure } from '../command/failure-line';
import { missingSandbox } from '../sandbox/missing-sandbox';
import { storedSettings, writeStored } from '../settings/settings-store';
import { agentWatch } from './agent-watch';
import { everydayProfile, withEverydayProfile } from './everyday-profile';
import { recentRepositories } from './recent-repositories';

// With no Node on the login shell's PATH each try runs that shell's startup files to fail, and the screen looks
// every second.
const TRY_AGAIN_MS = 30_000;

// The welcome screen's door to main (docs/welcome): what it reads and what it sets. The Agent row of the
// settings and the menu of agents come through it too.
export function registerWelcome(table: Channels, { isDue, settingsFile, home, searchPath, ask, machineRefusal, openProjects, chooseFolder, profileWritten }: {
  // It opens by itself at this launch.
  isDue: boolean;
  settingsFile: string;
  home: string;
  searchPath(): Promise<string>;
  ask: AskAgent;
  // Why this machine holds no agent in the sandbox, found by trying it, or null when it does.
  machineRefusal(): Promise<string | null>;
  // The paths of the projects open now.
  openProjects(): string[];
  chooseFolder(): Promise<string | null>;
  // The rules may name another agent now.
  profileWritten(): void;
}): void {
  const agents = agentWatch({
    recipes: RECIPES,
    isInstalled: async ({ program }) => programOnPath(await searchPath(), program) !== undefined,
    // As a start with nothing chosen asks: no model, and no switch turned.
    ask: (recipe) => ask(recipe, null, {}),
    now: Date.now,
  });
  // Not waited for: the first try can have to start the runner.
  let refusal: string | null = null;
  const triedMachine = readWithCoolDown(() => machineRefusal().then((reason) => ({ ok: true, reason }), () => ({ ok: false, reason: null })), TRY_AGAIN_MS);
  const tryMachine = (): string | null => {
    void triedMachine().then(({ reason }) => { refusal = reason; });
    return refusal;
  };
  const stored = (): Record<string, unknown> | Refused => {
    try {
      return storedSettings(settingsFile) ?? {};
    } catch (error: unknown) {
      if (error instanceof ExpectedFailure) return { refused: failureText(error) };
      throw error;
    }
  };
  // A file somebody is still correcting by hand reads as empty.
  const everyday = (): ReturnType<typeof everydayProfile> => {
    const settings = stored();
    return everydayProfile(isRefused(settings) ? {} : settings);
  };
  let due = isDue;
  table.handle(WELCOME_CHANNELS.due, (): boolean => {
    const answer = due;
    due = false;
    return answer;
  });
  table.handle(WELCOME_CHANNELS.read, async (): Promise<WelcomeRead> => {
    return {
      agents: await agents.read(),
      unprotected: missingSandbox(process.platform, await searchPath()) ?? tryMachine(),
      ...everyday(),
    };
  });
  table.handle(WELCOME_CHANNELS.everyday, (): EverydayRead => {
    const read = everyday();
    return { ...read, agentName: RECIPES.find(({ id }) => id === read.profile?.agent)?.name ?? null };
  });
  table.handle(AGENTS_CHANNEL, () => agents.read());
  table.handle(WELCOME_CHANNELS.repositories, async (): Promise<Repository[]> => {
    const open = new Set(openProjects().map(realPath));
    return recentRepositories(home, (folder) => open.has(realPath(folder)));
  });
  // The folder alone: the project opens when the person goes on.
  table.handle(WELCOME_CHANNELS.folder, async (screen): Promise<FolderPick> => {
    const folder = await folderFromDialog(screen, chooseFolder);
    return folder === null || isRefused(folder) ? folder : { name: projectFromPath(folder.path).name, path: folder.path, place: writtenPath(folder.path, home) };
  });
  registerActions(table, [bind(settingsProfile, {
    agents: RECIPES,
    writeFile(change) {
      const before = stored();
      if (isRefused(before)) return before;
      const written = withEverydayProfile(before, change, RECIPES[0].id);
      if (written === null) return undefined;
      if (isRefused(written)) return written;
      const refused = writeStored(settingsFile, { ...before, ...written });
      if (refused === undefined) profileWritten();
      return refused;
    },
  })]);
}

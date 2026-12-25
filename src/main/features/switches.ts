import { homedir } from 'node:os';
import path from 'node:path';
import { isRecord } from '../../shared/app/is-record';
import { SWITCHED_FEATURES, type FeatureChoices } from '../../shared/features/feature-switches';
import { askedProject } from '../../shared/features/features';
import { featureSwitches, isFeatureOn, setFeatureSwitches } from '../../shared/features/is-feature-on';
import { parsedJson } from '../app/parsed-json';
import { realPath } from '../app/real-path';
import { watchFolder } from '../app/watch-folder';
import { projectFeatures, projectsFilePath, readProjectsFile } from '../projects/projects-file';
import { readSettings, settingsFilePath } from '../settings/settings-store';

// The feature switches of a main-side process, from settings.json's `features` and each project's in
// projects.yaml: read once by a command as it starts, and held up to date in the app.

const readProjectFeatures = (asked: readonly string[]) => projectFeatures(() => readProjectsFile().text, asked, homedir(), realPath);

// Parsing the file is a tenth of a short command's whole run, so one that never says the word is not.
function anyChooses(): boolean {
  try {
    return readProjectsFile().text?.includes('features') ?? false;
  } catch {
    return false;
  }
}

// What is on for the project of an agent of the runner's, in its environment: the sandbox hides the settings.
export const FEATURES_VARIABLE = 'DASHBOARD_FEATURES';
export const featuresFor = (project: string): string =>
  JSON.stringify(Object.fromEntries(SWITCHED_FEATURES.map((name) => [name, isFeatureOn(name, askedProject(project))])));

function featuresGiven(words: string | undefined): FeatureChoices | undefined {
  const given = parsedJson(words ?? '');
  return isRecord(given) && SWITCHED_FEATURES.every((name) => typeof given[name] === 'boolean') ? given as FeatureChoices : undefined;
}

// For a command, before it asks any door: `project` is the folder its pane's project is in, null
// outside one. An app that is running asks its own switches again (browser-requests.ts).
export function loadFeatureSwitches(project: string | null): void {
  const given = featuresGiven(process.env[FEATURES_VARIABLE]);
  if (given !== undefined) return setFeatureSwitches({ person: given, projects: {} });
  const person = readSettings(settingsFilePath(process.env, homedir()), process.platform === 'darwin').features;
  setFeatureSwitches({ person, projects: anyChooses() ? readProjectFeatures(project === null ? [] : [project]) ?? {} : {} });
}

// The app's: answers the refresh to call when the settings or the open projects may have moved.
// `changed` runs what a switch turned over takes down or puts back; `reread` is a project's own switch
// moved, whoever asked for the refresh, which the window hears of no other way. The person's it has
// already: told again, a save it has since made over would be put back.
export function appFeatureSwitches(main: {
  person(): FeatureChoices; openProjects(): readonly string[]; changed(): void; reread(): void;
}): () => void {
  setFeatureSwitches({ person: main.person(), projects: readProjectFeatures([]) ?? {} });
  function refresh(): void {
    const kept = featureSwitches();
    // A file that stops reading leaves what its entries last said.
    const next = { person: main.person(), projects: readProjectFeatures(main.openProjects()) ?? kept.projects };
    if (JSON.stringify(next) === JSON.stringify(kept)) return;
    setFeatureSwitches(next);
    main.changed();
    if (JSON.stringify(next.projects) !== JSON.stringify(kept.projects)) main.reread();
  }
  const file = projectsFilePath();
  try {
    watchFolder(path.dirname(file), (name) => name === path.basename(file), refresh);
  } catch {
    // No folder to watch: the next change of the settings, or the next launch, reads the file.
  }
  return refresh;
}

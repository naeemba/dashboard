import { homedir } from 'node:os';
import { isMap, isNode, isScalar, isSeq, LineCounter, parseDocument, type Node } from 'yaml';
import { ranked } from '../../shared/app/fuzzy';
import { dashboardPath } from '../app/dashboard-folder';
import { failureText } from '../../shared/errors/failure';
import { MANAGER_PROJECT } from '../../shared/manager/manager';
import { readText } from '../app/missing-file';
import { wholePath } from '../app/whole-path';
import { realPath } from '../app/real-path';
import { worktreeRoots, worktreesRefusal, worktreesRoot } from '../ship/worktree-roots';
import { SWITCHED_FEATURES, type FeatureChoices, type FeatureSwitches } from '../../shared/features/feature-switches';
import { AGENT_CAP_FIELDS, AGENT_CAP_TAKES, agentCap, RETIRED_AGENT_CAP_FIELD, type AgentCaps } from '../../shared/settings/agent-caps';

// ~/.dashboard/projects.yaml: every project the manager can be asked about, one entry each, written
// by hand. Read here, and only here, into Project values; the `project` command and whatever opens a
// project by name later both start from readProjects.
//
// The file is a list:
//
//   - name: new-crm
//     aka: [crm]
//     path: ~/Workspace/new-crm
//     site: https://crm.example.com
//     about: The sales team's CRM
//     deploy:
//       - name: new-raxel
//         role: test
//         address: https://test.example.com
//     bumpVersion: true
//     autoMerge: false
//     worktreeSetup: pnpm install --frozen-lockfile --prefer-offline
//     worktrees: .worktrees
//     agents:
//       memoryMaxGigabytes: 6
//     features:
//       browser: false
//     profiles:
//       careful: { agent: claude, model: opus, level: ask }
//     rules:
//       main: careful
//
// name and path are required, the rest optional. bumpVersion, false when left out, says whether a
// shipped card bumps the project's version (projects-decision-1). autoMerge, null when left out, says
// whether a review lands its pull request, over settings review.autoMerge (landsPullRequest).
// worktreeSetup, one shell line, runs in every worktree the app makes in place of its frozen install
// (worktreeSetupFor). worktrees, a folder relative to the project or absolute, is where the app makes
// the project's worktrees, in place of `<project>.worktrees` beside it (worktreesFor,
// projects-decision-3). agents,
// any of settings.json's `agents` fields, caps the project's agents' scopes over those settings
// (agentCapsFor, processes-decision-1). features turns a feature on or off for the project over
// settings.json's `features` (projectFeatures). profiles and rules say which agent does what here, over
// settings.json's own and never looser (agents-decision-9); a mistake inside them costs that profile and not the file, so they are kept as
// written and read by agents/profiles/profile.ts. A key the reader does not know is a problem rather
// than ignored, so a misspelt `alias:` is said out loud instead of quietly matching nothing.

export type Deploy = { name: string; role: string; address: string };

export type Project = {
  name: string;
  aka: string[];
  path: string;
  site: string;
  about: string;
  deploy: Deploy[];
  bumpVersion: boolean;
  // null: the entry says nothing, and settings review.autoMerge decides.
  autoMerge: boolean | null;
  // '' when left out: the app's frozen install runs instead.
  worktreeSetup: string;
  // '' when left out: worktrees go beside the project, in `<project>.worktrees`.
  worktrees: string;
  // Only the fields the entry gives; settings.json's `agents` gives the rest.
  agents: Partial<AgentCaps>;
  // Only the features the entry names; settings.json's `features` gives the rest.
  features: Partial<FeatureChoices>;
  // As written, {} when left out.
  profiles: unknown;
  rules: unknown;
};

export type ProjectsRead = { ok: true; projects: Project[] } | { ok: false; problems: string[] };

const PROJECT_KEYS = ['name', 'aka', 'path', 'site', 'about', 'deploy', 'bumpVersion', 'autoMerge', 'worktreeSetup', 'worktrees', 'agents', 'features', 'profiles', 'rules'];
const DEPLOY_KEYS = ['name', 'role', 'address'];

type Fields = Map<string, { value: unknown; line: number }>;

// Every problem in the file, each on its own line and each naming its line, so one pass fixes them
// all: `projects.yaml:4: aka must be a list of names`.
export function readProjects(text: string, fileName = 'projects.yaml', home = homedir()): ProjectsRead {
  const lineCounter = new LineCounter();
  const document = parseDocument(text, { lineCounter });
  const problems: string[] = [];
  const lineOf = (node: unknown): number => lineCounter.linePos((node as Node | null)?.range?.[0] ?? 0).line;
  const problem = (line: number, message: string): void => { problems.push(`${fileName}:${line}: ${message}`); };

  if (document.errors.length > 0) {
    for (const error of document.errors) problem(error.linePos?.[0].line ?? 1, error.message.split('\n')[0]);
    return { ok: false, problems };
  }

  const root = document.contents;
  if (root === null) return { ok: true, projects: [] };
  if (!isSeq(root)) {
    problem(lineOf(root), 'the file must be a list of projects, each starting with "- name:"');
    return { ok: false, problems };
  }

  // A key written with nothing after it (`site:`, `site: ~`) parses as a scalar holding null, and
  // reads the same as a key left out.
  const isEmpty = (value: unknown): boolean => value == null || (isScalar(value) && value.value === null);

  // A text field: absent is '', anything but a plain value on one line is a problem and null. A
  // number is taken as written, so `name: 0123` stays 0123 instead of becoming 123.
  const oneLine = (value: unknown, key: string, line: number): string | null => {
    if (isEmpty(value)) return '';
    // Trimmed before the check: a `>` or `|` block keeps its trailing newline even on one line.
    const written = isScalar(value) && typeof value.value === 'string' ? value.value.trim() : null;
    if (written !== null && !written.includes('\n')) return written;
    if (isScalar(value) && typeof value.value === 'number' && value.range) return text.slice(value.range[0], value.range[1]).trim();
    problem(line, `${key} must be one line of text`);
    return null;
  };

  // Each field's own line where it has one, the entry's otherwise. An `ignored` key is accepted and
  // dropped, and left out of the fields a refusal lists.
  const fields = (node: unknown, known: readonly string[], what: string, ignored: readonly string[] = []): Fields | null => {
    if (!isMap(node)) {
      problem(lineOf(node), `each ${what} must be a set of "key: value" lines`);
      return null;
    }
    const found: Fields = new Map();
    for (const pair of node.items) {
      const key = isScalar(pair.key) ? String(pair.key.value) : '';
      const line = lineOf(pair.key);
      if (ignored.includes(key)) continue;
      if (!known.includes(key)) problem(line, `${what} has no field "${key}" (it takes ${known.join(', ')})`);
      else found.set(key, { value: pair.value, line });
    }
    return found;
  };

  // null when the value was the wrong kind, already said, so required does not also say it is missing.
  const optional = (found: Fields, key: string): string | null => {
    const field = found.get(key);
    return field ? oneLine(field.value, key, field.line) : '';
  };

  const required = (found: Fields, key: string, entryLine: number, what: string): string => {
    const value = optional(found, key);
    if (value === '') problem(found.get(key)?.line ?? entryLine, `${what} has no ${key}`);
    return value ?? '';
  };

  // An optional true or false: absent is null, anything else a problem and false.
  const flag = (found: Fields, key: string): boolean | null => {
    const field = found.get(key);
    if (field === undefined || isEmpty(field.value)) return null;
    if (isScalar(field.value) && typeof field.value.value === 'boolean') return field.value.value;
    problem(field.line, `${key} must be true or false`);
    return false;
  };

  // An optional list: each item through `each`, anything but a list one problem on the field's line.
  const list = <T>(found: Fields, key: string, notAList: string, each: (item: unknown) => T | null): T[] => {
    const field = found.get(key);
    if (field == null || isEmpty(field.value)) return [];
    if (!isSeq(field.value)) {
      problem(field.line, notAList);
      return [];
    }
    return field.value.items.map(each).filter((item): item is T => item !== null);
  };

  // An optional map of agent caps: each field a figure its settings row would take, anything else a
  // problem and left out. The retired high mark is taken and dropped (RETIRED_AGENT_CAP_FIELD).
  const caps = (found: Fields): Partial<AgentCaps> => {
    const field = found.get('agents');
    if (field === undefined || isEmpty(field.value)) return {};
    const capFields = fields(field.value, AGENT_CAP_FIELDS, 'agents', [RETIRED_AGENT_CAP_FIELD]);
    if (capFields === null) return {};
    return Object.fromEntries([...capFields].flatMap(([key, { value, line }]) => {
      const capField = key as keyof AgentCaps;
      const figure = agentCap(capField, isScalar(value) ? value.value : undefined);
      if (figure === undefined) problem(line, `agents ${key} must be ${AGENT_CAP_TAKES[capField]}`);
      return figure === undefined ? [] : [[key, figure]];
    }));
  };

  // An optional map of features, each true or false.
  const choices = (found: Fields): Partial<FeatureChoices> => {
    const field = found.get('features');
    if (field === undefined || isEmpty(field.value)) return {};
    const named = fields(field.value, SWITCHED_FEATURES, 'features');
    if (named === null) return {};
    return Object.fromEntries(SWITCHED_FEATURES.flatMap((name) => {
      const chosen = flag(named, name);
      return chosen === null ? [] : [[name, chosen]];
    }));
  };

  const written = (found: Fields, key: string): unknown => {
    const field = found.get(key);
    if (field === undefined || !isNode(field.value)) return {};
    try {
      return field.value.toJS(document) ?? {};
    } catch (error: unknown) {
      // An alias to an anchor that is not there.
      problem(field.line, `${key} does not read: ${failureText(error)}`);
      return {};
    }
  };

  const projects: Project[] = [];
  const owner = new Map<string, { project: string; line: number }>();
  for (const entry of root.items) {
    const entryLine = lineOf(entry);
    const found = fields(entry, PROJECT_KEYS, 'project');
    if (found === null) continue;
    const name = required(found, 'name', entryLine, 'project');
    const path = required(found, 'path', entryLine, `project ${name || 'with no name'}`);
    const aka = list(found, 'aka', 'aka must be a list of names, like aka: [mandala]',
      (item) => oneLine(item, 'aka', lineOf(item)) || null);
    const deploy = list(found, 'deploy', 'deploy must be a list, each with name, role and address', (item): Deploy | null => {
      const deployFields = fields(item, DEPLOY_KEYS, 'deploy');
      if (deployFields === null) return null;
      const [deployName, role, address] = DEPLOY_KEYS.map((key) => required(deployFields, key, lineOf(item), 'deploy'));
      return { name: deployName, role, address };
    });

    // One word, one project: find would otherwise have to guess which one you meant. A word an entry
    // repeats itself (`name: crm`, `aka: [CRM]`) is no clash with anyone, so it is counted once.
    const words = new Map([name, ...aka].filter((word) => word !== '').map((word) => [word.toLowerCase(), word]));
    for (const [key, word] of words) {
      const earlier = owner.get(key);
      if (earlier) problem(entryLine, `"${word}" already names ${earlier.project ? `${earlier.project} (line ${earlier.line})` : `the project on line ${earlier.line}`}`);
      else owner.set(key, { project: name, line: entryLine });
    }

    const worktrees = optional(found, 'worktrees') ?? '';
    const folder = wholePath(path, home);
    const refusal = worktrees === '' || folder === undefined ? null : worktreesRefusal(folder, wholePath(worktrees, home) ?? worktrees);
    if (refusal !== null) problem(found.get('worktrees')?.line ?? entryLine, refusal);

    projects.push({
      name, aka, path, deploy, site: optional(found, 'site') ?? '', about: optional(found, 'about') ?? '',
      bumpVersion: flag(found, 'bumpVersion') ?? false, autoMerge: flag(found, 'autoMerge'), worktreeSetup: optional(found, 'worktreeSetup') ?? '',
      worktrees, agents: caps(found), features: choices(found), profiles: written(found, 'profiles'), rules: written(found, 'rules'),
    });
  }
  return problems.length > 0 ? { ok: false, problems } : { ok: true, projects };
}

// The entry naming the folder. A path written exactly as the folder skips the realpath call, which
// is the common case for an entry the app appended itself.
export function listedFolder<Listed extends { path: string }>(projects: readonly Listed[], folder: string, home: string, realPath: (folder: string) => string): Listed | undefined {
  const real = realPath(folder);
  return projects.find((project) => {
    const whole = wholePath(project.path, home);
    return whole !== undefined && (whole === folder || realPath(whole) === real);
  });
}

// Whether a card shipped in the folder bumps its version: its entry says `bumpVersion: true`. No file,
// a file that does not read, or a folder it does not list is false, the default, so a broken file
// never adds a version change a project's CI may refuse.
export function bumpsVersion(text: string | null, folder: string, home: string, realPath: (folder: string) => string): boolean {
  const listed = projectsListed(text, 'projects.yaml');
  return listed.ok && listedFolder(listed.projects, folder, home, realPath)?.bumpVersion === true;
}

// Whether a review of a card in the folder may land its pull request: the entry's `autoMerge` when it
// says one, settings review.autoMerge when it does not, when no entry lists the folder, or when there is
// no file at all — no file has no entry that could be saying false. A file that does not read, or cannot
// be read, is false whatever the setting says: the entry it cannot read may be the one saying false, and
// a merge nobody asked for cannot be taken back (#290 landed that way).
export function landsPullRequest(read: () => string | null, folder: string, home: string, realPath: (folder: string) => string, autoMerge: boolean): boolean {
  const entry = entryOf(read, folder, home, realPath);
  return entry === 'unreadable' ? false : entry?.autoMerge ?? autoMerge;
}

// The entry listing the folder, undefined for none or no file, 'unreadable' for a file that does not
// read or cannot be read. `read` is readProjectsFile's text, taken as a function so a read that throws
// answers here rather than failing the caller.
function entryOf(read: () => string | null, folder: string, home: string, realPath: (folder: string) => string): Project | undefined | 'unreadable' {
  const entries = entriesOf(read);
  return entries === 'unreadable' ? entries : listedFolder(entries, folder, home, realPath);
}

// Every entry, none for no file.
function entriesOf(read: () => string | null): Project[] | 'unreadable' {
  let text: string | null;
  try {
    text = read();
  } catch {
    return 'unreadable';
  }
  if (text === null) return [];
  const listed = projectsListed(text, 'projects.yaml');
  return listed.ok ? listed.projects : 'unreadable';
}

// The command a worktree made in the folder's project runs in place of the frozen install: its entry's
// worktreeSetup, '' for none. No file, a file that does not read, or a folder it does not list is '',
// so a broken file still installs the way a project with no entry does.
export function worktreeSetupFor(read: () => string | null, folder: string, home: string, realPath: (folder: string) => string): string {
  const entry = entryOf(read, folder, home, realPath);
  return entry === 'unreadable' ? '' : entry?.worktreeSetup ?? '';
}

// The folder's `worktrees` setting with `~` read as home, for worktreesRoot: '' for none, and for no
// file, a file that does not read, or a folder it does not list, so worktrees still go beside the
// project when the file is broken.
export function worktreesFor(read: () => string | null, folder: string, home: string, realPath: (folder: string) => string): string {
  const entry = entryOf(read, folder, home, realPath);
  const setting = entry === 'unreadable' ? '' : entry?.worktrees ?? '';
  return wholePath(setting, home) ?? setting;
}

// Where the project makes new worktrees, and every folder its worktrees may be in (worktreeRoots),
// from ~/.dashboard/projects.yaml as it is now: every door that is not handed the setting reads it here.
export function projectWorktreesRoot(projectPath: string): string {
  return worktreesRoot(projectPath, worktreesFor(() => readProjectsFile().text, projectPath, homedir(), realPath));
}

export function projectWorktreeRoots(projectPath: string): string[] {
  return worktreeRoots(projectPath, worktreesFor(() => readProjectsFile().text, projectPath, homedir(), realPath));
}

// The caps of an agent working in the folder: its entry's `agents` fields over `settings`, settings.json's
// own. No file, a file that does not read, or a folder it does not list is the settings whole: a broken
// file starts every agent under the caps the settings screen shows rather than refusing to start it.
export function agentCapsFor(read: () => string | null, folder: string, home: string, realPath: (folder: string) => string, settings: AgentCaps): AgentCaps {
  const entry = entryOf(read, folder, home, realPath);
  return entry === 'unreadable' ? settings : { ...settings, ...entry?.agents };
}

// What each project says of the features over settings.json's own, by folder: each listed one's as its
// entry writes the path and as it really is, and each of `asked`, folders a door asks with, that is a
// listed one by a third path. Null for a file that does not read or cannot be read, so the caller
// keeps what it last knew rather than turning back on what the file said is off.
export function projectFeatures(read: () => string | null, asked: readonly string[], home: string, realPath: (folder: string) => string): FeatureSwitches['projects'] | null {
  const entries = entriesOf(read);
  if (entries === 'unreadable') return null;
  const choosing = entries.filter(({ features }) => Object.keys(features).length > 0);
  return Object.fromEntries([
    ...choosing.flatMap(({ path, features }) => {
      const whole = wholePath(path, home) ?? path;
      return [[whole, features], [realPath(whole), features]];
    }),
    ...asked.flatMap((folder) => {
      const entry = listedFolder(choosing, folder, home, realPath);
      return entry === undefined ? [] : [[folder, entry.features]];
    }),
  ]);
}

// The projects a word finds, best first. Name and every aka are fuzzy-matched each on its own, so a
// word cannot match by picking letters out of two fields at once. About is a sentence, where almost
// any short word's letters turn up in order, so it matches only when it contains the word, after
// every name and aka match. A project shows once, at its best.
export function findProjects(projects: readonly Project[], word: string): Project[] {
  const texts = projects.flatMap((project) => [project.name, ...project.aka]
    .filter((text) => text !== '')
    .map((text) => ({ project, text })));
  const byAbout = projects.filter((project) => project.about.toLowerCase().includes(word.toLowerCase()));
  return [...new Set([...ranked(texts, (each) => each.text, word).map((each) => each.project), ...byAbout])];
}

// The last text that read, with its projects: finding a session's slot asks once per open project, and
// parsing each time held main. Kept by text, so a change by anyone is seen at the next read.
let lastRead: { text: string; projects: Project[] } | undefined;

// The file's projects, or what is wrong with it: missing, or every problem readProjects found. Every
// reader of the file starts here, so a missing or broken file is said the one way.
export function projectsListed(text: string | null, filePath: string): { ok: true; projects: Project[] } | { ok: false; message: string } {
  if (text === null) return { ok: false, message: `${filePath} does not exist yet; "dashboard project init" writes a first one from the open and recent projects` };
  if (lastRead?.text === text) return { ok: true, projects: lastRead.projects };
  const read = readProjects(text, filePath);
  if (!read.ok) return { ok: false, message: read.problems.join('\n') };
  lastRead = { text, projects: read.projects };
  return read;
}

export const projectsFilePath = (): string => dashboardPath(MANAGER_PROJECT.path, 'projects.yaml');

// ~/.dashboard/projects.yaml's text, or null when there is none. The `project` command and
// projectNamedInFile both read it here. A file that cannot be read for any other reason throws.
export function readProjectsFile(): { text: string | null; filePath: string } {
  const filePath = projectsFilePath();
  return { text: readText(filePath), filePath };
}

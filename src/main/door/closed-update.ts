import { existsSync } from 'node:fs';
import path from 'node:path';
import { NO_HOOKS, SAFE_GIT } from '../app/git';
import type { SandboxRequest } from '../sandbox/sandbox-request';
import { startInSandbox } from '../sandbox/start-in-sandbox';
import { everythingAt, heldToPlan, identityOf, planOf, shownChanges, touchedBy, type Files, type Plan, type Place } from './closed-files';
import type { DoorReply, Update } from './door-protocol';
import { frame } from './frames';
import { answerOf, followed, type Caller } from './run-outside';

// A git command that changes files closed to the agent, run by the app once the person has seen the lines and
// said yes (rule 7 in docs/research/v3-trial.md). In a sandbox of its own, with those files open and the
// keys hidden: an agent can leave a link in its part of `.git`, and git then writes where it leads.

export type UpdatePorts = {
  place: Place;
  // The agent's own, which this run's is made from.
  sandbox: SandboxRequest;
  runtimeFile: string;
  // What node runs in the update's sandbox to put a file right (agent-helper-cli-entry.ts).
  helperFile: string;
  // A folder no agent sees.
  own: string;
  // The person's yes or no. Undefined when the helper that waited has gone.
  ask(question: { title: string; description: string; command: string }, caller: Caller): Promise<boolean | undefined>;
  // What was closed by these names was replaced, and the agent that runs could write there now: all of it as
  // the command left it.
  opened(names: string[], files: Files): void;
};

const HASH = /^([0-9a-f]{40}|[0-9a-f]{64})$/;
const VERBS = ['merge', 'rebase', 'reset', 'switch', 'cherry-pick', 'revert'];

// Git's own words for it, from what the request names and nothing else of the agent's.
export function updateWords(update: Update): string[] {
  switch (update.verb) {
    case 'merge': return ['merge', '-q', '--no-edit', '-m', update.message, ...(update.fastForward === 'only' ? ['--ff-only'] : update.fastForward === 'never' ? ['--no-ff'] : []), update.commit];
    case 'rebase': return ['rebase', '-q', update.commit];
    case 'reset': return ['reset', '-q', '--hard', update.commit];
    // Without -q it lists local changes at the end, and looks into any repository the agent made for that.
    case 'switch': return ['switch', '-q', ...(update.branch === null ? ['--detach', update.commit] : update.isNew ? ['--no-track', '-c', update.branch, update.commit] : [update.branch])];
    case 'cherry-pick': return ['cherry-pick', ...update.commits];
    case 'revert': return ['revert', '--no-edit', ...update.commits];
  }
}

const saidOf = (update: Update): string => ['git', ...updateWords(update).filter((word, at, words) => word !== '-m' && words[at - 1] !== '-m' && word !== '-q')].join(' ');

const UNDER_WAY = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply', 'sequencer'];

async function refusalOf(update: Update, { folder, environment }: Place): Promise<string | null> {
  if (!VERBS.includes(update.verb)) return 'this is no command the app runs for an agent';
  const commits = 'commits' in update ? update.commits : [update.commit];
  if (commits.length === 0 || !commits.every((commit) => HASH.test(commit))) return 'the commits were not named by their hashes';
  const ask = (...words: string[]): Promise<string | null> => answerOf('git', [...SAFE_GIT, ...words], { cwd: folder, environment }).then((answer) => answer.trim(), () => null);
  const own = await ask('rev-parse', '--absolute-git-dir');
  if (own === null) return 'this is no git repository';
  // A half-done one holds a list of commands that the agent can write.
  if (UNDER_WAY.some((name) => existsSync(path.join(own, name)))) return 'a merge or a rebase is under way here. Finish it or stop it first';
  if (update.verb === 'switch' && update.branch !== null) {
    if (await ask('check-ref-format', '--branch', update.branch) !== update.branch) return `${update.branch} is no name of a branch`;
    if (!update.isNew && await ask('rev-parse', '--verify', `refs/heads/${update.branch}`) !== update.commit) return `${update.branch} is no longer at ${update.commit}`;
  }
  return null;
}

const UNSCOPED = { file: '', args: [], unit: null };
// What the agent's own hides, and more: nothing here needs the network or a shared /tmp.
const SWITCHES = { sandbox: true, pushing: false, readableKeys: false, docker: false, sharedTemporaryFolder: false, localServers: false, agentSettings: false, internet: [] };

async function runIt(run: { program: string; programArguments: string[]; input?: string }, open: string[], { sandbox, runtimeFile }: UpdatePorts, caller: Caller): Promise<DoorReply> {
  const { recipe } = sandbox;
  const request: SandboxRequest = {
    ...sandbox, readOnly: false, moreFolders: [], switches: { ...sandbox.switches, ...SWITCHES },
    recipe: { ...recipe, folders: [], projectSettings: recipe.projectSettings.filter((one) => !open.includes(path.normalize(one.path))) },
    environment: { ...sandbox.environment, GIT_EDITOR: 'true', GIT_TERMINAL_PROMPT: '0' },
  };
  const started = await startInSandbox(request, run, { runtimeFile, scope: UNSCOPED });
  if ('refused' in started) return started;
  started.process.stdin?.on('error', () => undefined).end(run.input);
  // Not stopped when the helper goes: half an update is worse than one nobody waits for.
  const code = await followed(started.process, { ...caller, gone: new Promise(() => undefined) });
  await started.ended;
  return { code };
}

const NO = 'The person said no to this update, so nothing was changed';
const plural = (names: string[]): string => names.join(', ');

export async function updateClosed(update: Update, ports: UpdatePorts, caller: Caller): Promise<DoorReply> {
  const { place, own, ask, opened } = ports;
  const tell = (text: string): void => { if (!caller.outgoing.destroyed) caller.outgoing.write(frame('error', `${text}\n`)); };
  let plan: Plan;
  for (;;) {
    const refusal = await refusalOf(update, place);
    if (refusal !== null) return { refused: refusal };
    const found = await planOf(place, update);
    if ('refused' in found) return found;
    plan = found;
    if (plan.changes.length === 0) break;
    const names = plan.changes.map(({ name }) => name);
    const shown = await shownChanges(plan, own, place.environment);
    tell(`This changes ${plural(names)}, which only the person can allow. They are asked now, and this waits for the answer.`);
    // The commit it starts from is part of the question: a yes is for these lines and no others.
    const answer = await ask({
      title: `Let a git command change ${names.length === 1 ? 'a file' : `${names.length} files`} closed to agents?`,
      description: shown, command: `${saidOf(update)}   (from ${plan.head})`,
    }, caller);
    if (answer === undefined) return { code: 1 };
    if (!answer) return { refused: NO };
    // The branch or a file may have moved while the question was open.
    const now = await planOf(place, update);
    if (!('refused' in now) && now.head === plan.head && await shownChanges(now, own, place.environment) === shown) break;
  }
  const touched = touchedBy(plan, place.closed);
  const identities = touched.map((name) => identityOf(path.join(place.folder, name)));
  const reply = await runIt({ program: 'git', programArguments: [...SAFE_GIT, ...NO_HOOKS, ...updateWords(update)] }, touched, ports, caller);
  const wrong = await heldToPlan(place, plan);
  if (wrong.length > 0) {
    // In the same kind of sandbox: the agent runs meanwhile, and can put a link in the way at any moment.
    const input = JSON.stringify(wrong.map(({ name, found }) => ({ name, found: found && { mode: found.mode, text: found.text.toString('base64') } })));
    await runIt({ program: process.execPath, programArguments: [ports.helperFile, place.folder, 'put'], input }, touched, ports, caller);
    const left = await heldToPlan(place, plan);
    tell(`${plural(wrong.map(({ name }) => name))} did not hold what the person agreed to afterwards, and ${left.length === 0 ? 'was put right' : 'could not all be put right'}.`);
  }
  const replaced = touched.filter((name, at) => identityOf(path.join(place.folder, name)) !== identities[at]);
  if (replaced.length > 0) {
    opened(replaced, everythingAt(place.folder, replaced));
    tell(`${plural(replaced)} was replaced, so this agent is started again after its turn.`);
  }
  return reply;
}

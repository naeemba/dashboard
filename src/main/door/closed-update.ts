import { existsSync } from 'node:fs';
import path from 'node:path';
import { failureText } from '../../shared/errors/failure';
import { namedFiles } from '../../shared/ship/named-files';
import { NO_HOOKS, SAFE_GIT } from '../app/git';
import { isInside } from '../panes/shell-directory';
import type { SandboxRequest } from '../sandbox/sandbox-request';
import { startInSandbox } from '../sandbox/start-in-sandbox';
import { copiesOf, heldToPlan, holds, identityOf, isSamePlan, planOf, shownChanges, closedAbove, unplanned, type Expected, type Plan, type Place } from './closed-files';
import { HASH, type DoorReply, type Update } from './door-protocol';
import { frame } from './frames';
import type { PersonAsked } from './person-asked';
import { answerOf, type Caller } from './run-outside';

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
  ask: PersonAsked['ask'];
  // It has run. What was closed by the names in `replaced` is another file or folder now, and the agent that
  // runs could write there.
  // In a folder that is still the same one, only the files that could not be put right are named.
  // `expected`: what each file the command was about has to hold. `copies`: where a copy is of what stood in a
  // file beside them that was put right, by name.
  updated(replaced: string[], expected: Expected[], copies: Map<string, string>): void;
  // Settled once the agent is gone, and how long a run may still take from then on.
  agentGone: Promise<void>;
  afterAgentMs: number;
};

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

// A git that hangs, on a pipe the agent left in its way, would keep what it wrote from ever being looked at.
const LONGEST_MS = 10 * 60_000;
const NO_RENAMES = ['-c', 'merge.renames=false', '-c', 'merge.directoryRenames=false'];
const UNSCOPED = { file: '', args: [], unit: null };
// What the agent's own hides, and more: nothing here needs the network or a shared /tmp.
const SWITCHES = { sandbox: true, pushing: false, workerMerging: false, readableKeys: false, docker: false, sharedTemporaryFolder: false, localServers: false, agentSettings: false, internet: [] };

async function runIt(run: { program: string; programArguments: string[]; input?: string }, { opened, kept }: { opened: string[]; kept: string[] }, { sandbox, runtimeFile, agentGone, afterAgentMs }: UpdatePorts, caller: Caller): Promise<DoorReply> {
  const { recipe } = sandbox;
  const request: SandboxRequest = {
    ...sandbox, readOnly: false, moreFolders: [], switches: { ...sandbox.switches, ...SWITCHES },
    recipe: { ...recipe, folders: [], projectSettings: [
      ...recipe.projectSettings.filter((one) => !opened.includes(path.normalize(one.path))),
      ...kept.map((name) => ({ path: name, kind: 'file' as const, text: '' })),
    ] },
    environment: { ...sandbox.environment, GIT_EDITOR: 'true', GIT_TERMINAL_PROMPT: '0' },
  };
  const started = await startInSandbox(request, run, { runtimeFile, scope: UNSCOPED });
  if ('refused' in started) return started;
  started.process.stdin?.on('error', () => undefined).end(run.input);
  // Neither stopped nor held up when the helper goes or stops listening: half an update is worse than one
  // nobody waits for, and what it opened to the agent has to be noted after it. It says little, with -q.
  for (const [from, kind] of [[started.process.stdout, 'output'], [started.process.stderr, 'error']] as const) {
    from?.on('data', (piece: Buffer) => { if (!caller.outgoing.destroyed) caller.outgoing.write(frame(kind, piece)); });
  }
  const stopAfter = (time: number): void => void setTimeout(() => started.process.kill('SIGKILL'), time).unref();
  stopAfter(LONGEST_MS);
  void agentGone.then(() => { stopAfter(afterAgentMs); });
  const { code } = await started.ended;
  return { code: code ?? 1 };
}

const NO = 'The person said no to this update, so nothing was changed';

export async function updateClosed(update: Update, ports: UpdatePorts, caller: Caller): Promise<DoorReply> {
  const { place, own, ask, updated } = ports;
  const tell = (text: string): void => { if (!caller.outgoing.destroyed) caller.outgoing.write(frame('error', `${text}\n`)); };
  let plan: Plan;
  let agreed: Plan | undefined;
  for (;;) {
    const refusal = await refusalOf(update, place);
    if (refusal !== null) return { refused: refusal };
    const found = await planOf(place, update);
    if ('refused' in found) return found;
    plan = found;
    // Worked out again after a yes: the branch or a file may have moved while the question was open.
    if (plan.changes.length === 0 || (agreed !== undefined && isSamePlan(agreed, plan))) break;
    const names = plan.changes.map(({ name }) => name);
    tell(`This changes ${namedFiles(names)}, which only the person can allow. They are asked now, and this waits for the answer.`);
    // The commit it starts from is part of the question: a yes is for these lines and no others.
    const answer = await ask({
      title: `Let a git command change ${names.length === 1 ? 'a file' : `${names.length} files`} closed to agents?`,
      description: await shownChanges(plan, own, place.environment), command: `${saidOf(update)}   (from ${plan.head})`, yes: 'Yes, change them',
    }, caller);
    if (answer === undefined) return { code: 1 };
    if (!answer) return { refused: NO };
    agreed = plan;
  }
  const touched = closedAbove([...plan.changes, ...plan.passing], place.closed);
  const files = { opened: touched, kept: plan.kept };
  const identities = touched.map((name) => identityOf(path.join(place.folder, name)));
  const reply = await runIt({ program: 'git', programArguments: [...SAFE_GIT, ...NO_HOOKS, ...(plan.isMoving ? NO_RENAMES : []), ...updateWords(update)] }, files, ports, caller)
    .catch((error: unknown): DoorReply => ({ refused: failureText(error) }));
  // Git may have replaced a file by now. So whatever fails from here on, what is open to the agent is noted
  // below: an agent can break the index that is read here.
  const replacedNow = (): string[] => touched.filter((name, at) => identityOf(path.join(place.folder, name)) !== identities[at]);
  let copies = new Map<string, string>();
  const isWrong = ({ name, found }: Expected): boolean => !holds(place.folder, name, found);
  let expected = [...plan.changes, ...plan.passing].map(({ name, before, after }): Expected => ({ name, found: holds(place.folder, name, after) ? after : before }));
  try {
    expected = await heldToPlan(place, plan);
    const wrong = expected.filter(isWrong);
    if (wrong.length > 0) {
      // A file beside the ones the person agreed to can hold what they wrote meanwhile. One in a replaced folder
      // is the agent's to swap, and is looked at once that is gone.
      const open = replacedNow();
      const beside = wrong.map(({ name }) => name).filter((name) => plan.passing.some((one) => one.name === name) && !open.some((one) => isInside(name, one)));
      copies = copiesOf(place.folder, beside, own);
      const writable = wrong.filter(({ name }) => copies.has(name) || !beside.includes(name));
      // In the same kind of sandbox: the agent runs meanwhile, and can put a link in the way at any moment.
      const input = JSON.stringify(writable.map(({ name, found }) => ({ name, found: found && { mode: found.mode, text: found.text.toString('base64') } })));
      await runIt({ program: process.execPath, programArguments: [ports.helperFile, place.folder, 'put'], input }, files, ports, caller);
      tell(`${namedFiles(wrong.map(({ name }) => name))} did not hold what it had to afterwards, and ${wrong.some(isWrong) ? 'could not all be put right' : 'was put right'}.`);
    }
  } catch (error: unknown) {
    tell(`What the command left could not be looked at: ${failureText(error)}`);
  }
  const replaced = replacedNow();
  // One that could not be put right is put back once the agent is gone, and the person is told.
  // By its own name: what else is in a folder that was not replaced is the person's.
  // A file nobody was shown is one of them, and is not deleted here: the person may have just written it.
  const unseen = unplanned(place, plan, touched);
  const stillWrong = [...expected.filter(isWrong).map(({ name }) => name), ...unseen].filter((name) => !replaced.some((one) => isInside(name, one)));
  updated([...replaced, ...stillWrong], expected, new Map([...copies].filter(([name]) => !stillWrong.includes(name))));
  if (unseen.length > 0) tell(`${namedFiles(unseen)} came to stand in a closed folder and was in no lines the person saw, so this agent is stopped after its turn and the file is moved away. A message starts the agent again.`);
  if (replaced.length > 0) tell(`${namedFiles(replaced)} was replaced, so this agent is stopped after its turn. A message starts it again.`);
  return reply;
}

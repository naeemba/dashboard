import { chmodSync, mkdirSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import { homedir, userInfo } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { failureText } from '../../shared/errors/failure';
import { posixQuoted } from '../../shared/panes/shell';
import { SAFE_GIT } from '../app/git';
import { orMissing } from '../app/missing-file';
import { programOnPath } from '../app/node-on-path';
import { processAlive } from '../app/process-alive';
import { readOnce } from '../app/read-once';
import { realPath, realPlace } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { outsideEveryAgent } from '../sandbox/outside-programs';
import { realRequest } from '../sandbox/real-request';
import { heldSwitches, workingFolder, type SandboxRequest } from '../sandbox/sandbox-request';
import { agentVariables, sandboxRules } from '../sandbox/sandbox-rules';
import { putBack, type Expected, type Files } from './closed-files';
import { updateClosed } from './closed-update';
import { factsIn, OTHER_SSH, PUSHING_OFF, socketIn, type DoorFacts, type DoorReply, type DoorRequest } from './door-protocol';
import { mayMergeFor } from './forge-command';
import { frame, frames } from './frames';
import { runGh } from './gh-outside';
import { BEFORE_WITH_VALUE, PUSH, WRITES_FILES } from './git-words';
import { runGlab } from './glab-outside';
import { outsideRepository, type OutsideRepository } from './outside-repository';
import { personAsked, type AgentPorts, type Asked } from './person-asked';
import { pushesToFor } from './pushed-refs';
import { reachOf } from './reach';
import { answerOf, listen, type Caller } from './run-outside';
import { branchOf } from './real-git';
import { carryLfs, lfsSettings } from './lfs-outside';
import { overHttp, overSsh } from './transport';
import { recordUpstream } from './upstream';

// The one way out of an agent's sandbox for what needs the person's sign-in or a file closed to the agent: a
// socket in a folder that only this agent sees, with the helpers that use it (docs/sandbox/README.md#the-door).
// It lives as long as its agent.

type Notice = { title: string; description: string };
export type Door = {
  // For the sandbox to show, and to put first on the agent's path.
  folder: string;
  // Git settings the helpers need, for the sandbox to add.
  settings: [string, string][];
  // For the person, of what does not work for this agent.
  notes: string[];
  // The agent's session, once there is one to ask in. A request waits for it.
  attach(ports: AgentPorts & {
    // A file closed to the agent was replaced, and is open to it until it is started anew.
    stopAfterTurn(): void;
    // The person's answer to a question it was stopped at.
    answered?: { question: Asked; isYes: boolean };
  }): void;
  // Once the agent is gone. Answers what the person has to be told, however often it is called: what the agent
  // had changed in files that had become open to it. Waits for an update that still runs: what it brings has to
  // be looked at too.
  close(): Promise<Notice[]>;
};

export type DoorPorts = {
  // The runner's own folder, which no agent sees.
  own: string;
  // What the helpers run, and the sandbox's thread (start-in-sandbox.ts), as files node can run.
  helperFile: string;
  runtimeFile: string;
  // How long an update may still run once the agent is gone.
  afterAgentMs?: number;
};
const AFTER_AGENT_MS = 30_000;
const LONGEST_SETTINGS_MS = 5_000;

const LFS_IS_OFF = 'The project\'s git settings could not be read as this agent started, so files of Git LFS go without your sign-in until it is started again.';

const OPEN_NOW = 'a file closed to agents was just replaced, so the next update of one waits until this agent was started again. That is once its turn is over and it gets a message';

const folderName = /^(?:door|outside|shown)-(\d+)-/;
let doors = 0;

// The ones of a runner that was killed.
export function removeDoorsLeftBehind(own: string): void {
  for (const name of orMissing(() => readdirSync(own)) ?? []) {
    const pid = folderName.exec(name)?.[1];
    if (pid !== undefined && !processAlive(Number(pid))) rmSync(path.join(own, name), { recursive: true, force: true });
  }
}

// Which git commands go to the helper: a push, and the ones that change the working folder's files. Any other,
// and any in a folder that is not the agent's, is the real git at once: a test suite runs thousands.
const helpedIn = ({ closed }: DoorFacts): string => [PUSH, ...(closed.length === 0 ? [] : WRITES_FILES)].join('|');
const CHANGE_PLACE = ['-C', '--git-dir', '--work-tree'];
const TAKES_VALUE = BEFORE_WITH_VALUE.filter((option) => !CHANGE_PLACE.includes(option)).join('|');

const SSH_HELPER = 'git-ssh';
const GIT_PROGRAMS = 'git-programs';
const LFS_HELPER = 'git-lfs-files';

// Its first lines put the helpers in the place of what git starts for a connection, for this git and every one it
// starts: the environment reaches the one inside `git submodule`, and a git setting would stay in a new clone.
const gitHelper = (run: string, folder: string, facts: DoorFacts): string => `#!/bin/sh
ssh_helper=${posixQuoted(posixQuoted(path.join(folder, SSH_HELPER)))}
[ "$GIT_SSH_COMMAND" = "$ssh_helper" ] || export ${OTHER_SSH}="$GIT_SSH_COMMAND"
export GIT_SSH_COMMAND="$ssh_helper" GIT_SSH_VARIANT=ssh GIT_EXEC_PATH=${posixQuoted(path.join(folder, GIT_PROGRAMS))}
takes_value=
may_be_here=
for word do
  if [ -n "$takes_value" ]; then takes_value=; continue; fi
  case $word in
    ${CHANGE_PLACE.join('|')}) takes_value=1; may_be_here=1 ;;
    ${TAKES_VALUE}) takes_value=1 ;;
    --git-dir=*|--work-tree=*) may_be_here=1 ;;
    -*) ;;
    ${helpedIn(facts)})
      case "$(pwd -P)/" in ${posixQuoted(`${facts.folder}/`)}*) may_be_here=1 ;; esac
      [ -n "$may_be_here" ] && exec ${run} git "$@"
      break ;;
    *) break ;;
  esac
done
exec ${posixQuoted(facts.git)} "$@"
`;

function writeHelpers(folder: string, helperFile: string, facts: DoorFacts): void {
  // The runner's own node, by where it really is: a version manager's link can be in a hidden folder.
  const run = [realPath(process.execPath), helperFile, folder].map(posixQuoted).join(' ');
  // Git looks for its own programs in one folder, so this one has all of them, with ours for http.
  mkdirSync(path.join(folder, GIT_PROGRAMS));
  const http = ['git-remote-http', 'git-remote-https'];
  for (const name of readdirSync(facts.gitPrograms)) if (!http.includes(name)) symlinkSync(path.join(facts.gitPrograms, name), path.join(folder, GIT_PROGRAMS, name));
  const programs = {
    git: gitHelper(run, folder, facts),
    gh: `#!/bin/sh\nexec ${run} gh "$@"\n`,
    glab: `#!/bin/sh\nexec ${run} glab "$@"\n`,
    [LFS_HELPER]: `#!/bin/sh\nexec ${run} lfs\n`,
    [SSH_HELPER]: `#!/bin/sh\nexec ${run} ssh "$@"\n`,
    ...Object.fromEntries(http.map((name) => [path.join(GIT_PROGRAMS, name), `#!/bin/sh\nexec ${run} http "$@"\n`])),
  };
  for (const [name, text] of Object.entries(programs)) {
    writeFileSync(path.join(folder, name), text);
    chmodSync(path.join(folder, name), 0o755);
  }
  writeFileSync(factsIn(folder), JSON.stringify(facts));
}

// Null where there is nothing for one to do: the agent works in no repository, or the machine has no git.
export async function openDoor(sandbox: SandboxRequest, { own, helperFile, runtimeFile, afterAgentMs = AFTER_AGENT_MS }: DoorPorts): Promise<Door | null> {
  const { environment, recipe } = sandbox;
  const switches = heldSwitches(sandbox);
  // One that is refused does not start either, and says why.
  const real = realRequest(sandbox, homedir());
  if (sandbox.gitFolder === null || 'refused' in real) return null;
  // What runs outside is looked up where no agent of any project can put a program. The agent gets that git too, as
  // it is asked here where its own programs are.
  const { searchPath, find } = outsideEveryAgent(real.request, environment.PATH ?? '');
  const git = find('git');
  if (git === undefined) return null;
  const folder = realPlace(workingFolder(sandbox));
  const gitFolder = realPlace(sandbox.gitFolder);
  const closed = switches.agentSettings || sandbox.readOnly ? [] : recipe.projectSettings.map((one) => path.normalize(one.path));
  const { pushing } = switches;
  doors += 1;
  const door = path.join(own, `door-${process.pid}-${doors}`);
  mkdirSync(door, { recursive: true, mode: 0o700 });
  // The person's own, less the settings of git that are about one repository.
  const outside: Record<string, string> = {
    ...Object.fromEntries(Object.entries(environment).filter(([name]) => !name.startsWith('GIT_') || /^GIT_(SSH|ASKPASS|SSL|PROXY|HTTP)/.test(name))),
    PATH: searchPath, GIT_TERMINAL_PROMPT: '0',
  };
  const gitPrograms = (await answerOf(git, ['--exec-path'], { cwd: door, environment: outside })).trimEnd();
  writeHelpers(door, helperFile, { git: realPath(git), gh: programOnPath(environment.PATH ?? '', 'gh') ?? null, glab: programOnPath(environment.PATH ?? '', 'glab') ?? null, folder, gitFolder, gitPrograms, pushing, isGitOpen: switches.gitSettings, closed });

  // Asked before the agent runs: the branch it is on later is only its word.
  const startBranch = sandbox.role !== 'worker' ? null : await answerOf('git', [...SAFE_GIT, 'symbolic-ref', '-q', 'HEAD'], { cwd: folder, environment: outside }).then(branchOf, () => null);
  const mayMerge = mayMergeFor(sandbox.role, switches.workerMerging, startBranch);
  const pushesTo = pushesToFor(sandbox.role, pushing, startBranch);

  const attached = Promise.withResolvers<Parameters<Door['attach']>[0]>();
  const person = personAsked({
    ask: async (question) => (await attached.promise).ask(question),
    tell: (text) => void attached.promise.then(({ tell }) => tell(text)),
  });
  // The names that are open to the agent since an update, and what the files there have to hold.
  let opened: string[] = [];
  let held: Files = new Map();
  const copies: string[] = [];
  function updated(replaced: string[], expected: Expected[], copied: Map<string, string>): void {
    opened = replaced;
    copies.push(...[...copied].map(([name, where]) => `${name}: ${where}`));
    if (replaced.length > 0) void attached.promise.then(({ stopAfterTurn }) => stopAfterTurn());
    // Nothing else is read from there: the agent can have written it already. Git takes a folder away only when
    // no other file is in it.
    held = new Map(expected.filter(({ name, found }) => found !== null && replaced.some((one) => isInside(name, one))).map(({ name, found }) => [name, found]));
  }

  const { hidden } = sandboxRules(real.request, { home: homedir(), userId: userInfo().uid, git: null });
  async function withRepository<Answer>(use: (repository: OutsideRepository) => Promise<Answer>, objectsOf?: string): Promise<Answer> {
    const repository = await outsideRepository({ folder, gitFolder, objectsOf, hidden, isGitOpen: switches.gitSettings, environment: outside, own });
    try {
      return await use(repository);
    } finally {
      repository.remove();
    }
  }

  // Settings that cannot be read hold up no agent. git's own connections read them again each time, git-lfs has only these.
  const settings = find('git-lfs') === undefined ? [] : await Promise.race([
    withRepository((repository) => lfsSettings(repository, path.join(door, LFS_HELPER))).catch(() => null),
    delay(LONGEST_SETTINGS_MS, null, { ref: false }),
  ]);

  // One update at a time: two would each count with the files as they were.
  let updating: Promise<unknown> = Promise.resolve();
  const agentGone = Promise.withResolvers<void>();
  let isClosing = false;
  async function answer(request: DoorRequest, caller: Caller): Promise<DoorReply> {
    if (!['ssh', 'http', 'lfs'].includes(request.type)) listen(caller);
    switch (request.type) {
      case 'place': return withRepository(async (repository) => {
        const { mayRead, mayPush } = await reachOf(request.at, repository);
        return { code: mayRead || mayPush ? 0 : 1 };
      });
      case 'ssh': return withRepository((repository) => overSsh(request, repository, { pushesTo }, caller));
      case 'http': {
        // Only the agent's word: any other folder could be one it cannot see.
        const from = typeof request.gitFolder === 'string' ? realPlace(request.gitFolder) : null;
        const objectsOf = from !== null && [folder, gitFolder].some((one) => isInside(from, one)) ? from : undefined;
        return withRepository((repository) => overHttp(request, repository, { pushesTo, hasObjects: objectsOf !== undefined }, caller), objectsOf);
      }
      case 'lfs': return withRepository((repository) => carryLfs(request, repository, { pushesTo }, caller));
      case 'gh':
      case 'glab': {
        const { type } = request;
        if (find(type) === undefined) return { refused: `${type} is not installed, or only where an agent could have put it` };
        const run = type === 'gh' ? runGh : runGlab;
        return withRepository((repository) => run(request, { repository, environment, known: { ...agentVariables(environment, switches), PATH: searchPath }, pushing, isGitOpen: switches.gitSettings, mayMerge }, caller));
      }
      case 'upstream':
        if (!pushing) return { refused: PUSHING_OFF };
        return withRepository((repository) => recordUpstream(request, gitFolder, repository));
      case 'update': {
        if (closed.length === 0) return { refused: 'no file here is closed to this agent' };
        // What stands in an opened file by now can be the agent's own, and would count as what was there before.
        const update = updating.then((): Promise<DoorReply> | DoorReply => (isClosing ? { refused: 'the agent is gone' } : opened.length > 0 ? { refused: OPEN_NOW } : updateClosed(request.update, {
          // An object that is missing is not fetched: git would start the program that a file the config includes
          // names for it, and an agent can have written that file and taken the object away.
          place: { folder, closed, environment: { ...outside, GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '' } },
          sandbox, runtimeFile, helperFile, own, updated, afterAgentMs, agentGone: agentGone.promise,
          ask: async (question, asker) => {
            // What it was started with is known by then. An agent that never came up attaches nothing.
            await Promise.race([attached.promise, asker.gone]);
            return person.ask(question, asker);
          },
        }, caller)));
        updating = update.catch(() => undefined);
        return update;
      }
      default: return { refused: 'the app does not know this request' };
    }
  }

  const connections = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    connections.add(socket);
    const gone = new Promise<void>((resolve) => { socket.once('close', () => { connections.delete(socket); resolve(); }); });
    // The helper went in the middle of something: `gone` says so.
    socket.on('error', () => undefined);
    void (async () => {
      const incoming = frames(socket);
      let reply: DoorReply;
      try {
        const first = (await incoming.next()).value;
        if (first?.kind !== 'request') throw new Error('Nothing was asked');
        reply = await answer(JSON.parse(first.data.toString()) as DoorRequest, { incoming, outgoing: socket, gone });
      } catch (error: unknown) {
        reply = { refused: failureText(error) };
      }
      // Left for the helper to close: one that is still sending when the app hangs up loses the reply.
      socket.write(frame('reply', JSON.stringify(reply)));
    })();
  });
  await new Promise<void>((resolve, reject) => { server.once('error', reject).listen(socketIn(door), resolve); });

  const close = readOnce(async (): Promise<Notice[]> => {
    isClosing = true;
    server.close();
    for (const socket of connections) socket.destroy();
    rmSync(door, { recursive: true, force: true });
    agentGone.resolve();
    await updating;
    return [
      ...copies.map((description) => ({ title: 'A file closed to the agent changed while an update ran, and was put back', description })),
      ...putBack(folder, opened, held, own)
        .map(({ description, isBack }) => ({ title: `A file closed to the agent was changed after the update you agreed to, and ${isBack ? 'was' : 'could not be'} put back`, description })),
    ];
  });

  return {
    folder: door,
    settings: settings ?? [],
    notes: settings === null ? [LFS_IS_OFF] : [],
    attach(ports) {
      if (ports.answered !== undefined) person.remember(ports.answered.question, ports.answered.isYes);
      attached.resolve(ports);
    },
    close,
  };
}

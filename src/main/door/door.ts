import { chmodSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import { homedir } from 'node:os';
import path from 'node:path';
import { failureText } from '../../shared/errors/failure';
import { posixQuoted } from '../../shared/panes/shell';
import { orMissing } from '../app/missing-file';
import { programOnPath } from '../app/node-on-path';
import { processAlive } from '../app/process-alive';
import { realPath, realPlace } from '../app/real-path';
import { wholePath } from '../app/whole-path';
import { outsidePrograms } from '../sandbox/outside-programs';
import { workingFolder, type SandboxRequest } from '../sandbox/sandbox-request';
import { TEMPORARY_FOLDERS } from '../sandbox/sandbox-rules';
import { putBack, type Files } from './closed-files';
import { updateClosed } from './closed-update';
import { factsIn, PUSHING_OFF, REMOTE_HELPER, socketIn, type DoorFacts, type DoorReply, type DoorRequest } from './door-protocol';
import { frame, frames } from './frames';
import { runGh } from './gh-outside';
import { outsideRepository, type OutsideRepository } from './outside-repository';
import { personAsked, type AgentPorts } from './person-asked';
import { listen, type Caller } from './run-outside';
import { overHttp, overSsh } from './transport';
import { recordUpstream } from './upstream';

// The one way out of an agent's sandbox for what needs the person's sign-in or a file closed to the agent: a
// socket in a folder that only this agent sees, with the helpers that use it (docs/sandbox/README.md#the-door).
// It lives as long as its agent.

export type Door = {
  // For the sandbox to show, and to put first on the agent's path.
  folder: string;
  // The agent's session, once there is one to ask in. A request waits for it.
  attach(ports: AgentPorts & {
    // The agent has to be started again: a file closed to it was replaced, and is open to it.
    restart(): void;
  }): void;
  // Once the agent is gone. Answers what it had changed in files that had become open to it.
  close(): string[];
};

export type DoorPorts = {
  // The runner's own folder, which no agent sees.
  own: string;
  // What the helpers run, and the sandbox's thread (start-in-sandbox.ts), as files node can run.
  helperFile: string;
  runtimeFile: string;
};

const folderName = /^(?:door|outside|shown)-(\d+)-/;
let doors = 0;

// The ones of a runner that was killed.
export function removeDoorsLeftBehind(own: string): void {
  for (const name of orMissing(() => readdirSync(own)) ?? []) {
    const pid = folderName.exec(name)?.[1];
    if (pid !== undefined && !processAlive(Number(pid))) rmSync(path.join(own, name), { recursive: true, force: true });
  }
}

// Which git commands go to the helper: the ones that reach a remote or change the working folder's files. Any
// other, and any in a folder that is not the agent's, is the real git at once: a test suite runs thousands.
const HELPED = 'push|fetch|pull|ls-remote|remote|merge|rebase|switch|checkout|reset|cherry-pick|revert';

const gitHelper = (run: string, git: string, folder: string): string => `#!/bin/sh
takes_value=
elsewhere=
for word do
  if [ -n "$takes_value" ]; then takes_value=; continue; fi
  case $word in
    -C|--git-dir|--work-tree) takes_value=1; elsewhere=1 ;;
    -c|--namespace|--config-env|--attr-source) takes_value=1 ;;
    --git-dir=*|--work-tree=*) elsewhere=1 ;;
    -*) ;;
    ${HELPED})
      case "$(pwd -P)/" in ${posixQuoted(`${folder}/`)}*) elsewhere=1 ;; esac
      [ -n "$elsewhere" ] && exec ${run} git "$@"
      break ;;
    *) break ;;
  esac
done
exec ${posixQuoted(git)} "$@"
`;

function writeHelpers(folder: string, helperFile: string, facts: DoorFacts): void {
  // The runner's own node, by where it really is: a version manager's link can be in a hidden folder.
  const run = [realPath(process.execPath), helperFile, folder].map(posixQuoted).join(' ');
  const programs = {
    git: gitHelper(run, facts.git, facts.folder),
    gh: `#!/bin/sh\nexec ${run} gh "$@"\n`,
    [`git-remote-${REMOTE_HELPER}`]: `#!/bin/sh\nexec ${run} remote "$@"\n`,
  };
  for (const [name, text] of Object.entries(programs)) {
    writeFileSync(path.join(folder, name), text);
    chmodSync(path.join(folder, name), 0o755);
  }
  writeFileSync(factsIn(folder), JSON.stringify(facts));
}

// Null where there is nothing for one to do: the agent works in no repository, or the machine has no git.
export async function openDoor(sandbox: SandboxRequest, { own, helperFile, runtimeFile }: DoorPorts): Promise<Door | null> {
  const { environment, switches, recipe } = sandbox;
  const git = programOnPath(environment.PATH ?? '', 'git');
  if (sandbox.gitFolder === null || git === undefined) return null;
  const folder = realPlace(workingFolder(sandbox));
  const gitFolder = realPlace(sandbox.gitFolder);
  const closed = switches.agentSettings || sandbox.readOnly ? [] : recipe.projectSettings.map((one) => path.normalize(one.path));
  const pushing = switches.pushing && !sandbox.readOnly;
  doors += 1;
  const door = path.join(own, `door-${process.pid}-${doors}`);
  mkdirSync(door, { recursive: true, mode: 0o700 });
  writeHelpers(door, helperFile, { git: realPath(git), gh: programOnPath(environment.PATH ?? '', 'gh') ?? null, folder, gitFolder, pushing, isGitOpen: switches.gitSettings, closed });

  // What runs outside is looked up where no agent of any project can put a program.
  const { searchPath, find } = outsidePrograms(environment.PATH ?? '', [
    folder, gitFolder, ...sandbox.agentFolders, ...sandbox.moreFolders, sandbox.cacheFolder,
    ...recipe.folders.map((name) => wholePath(name, homedir()) ?? name), ...TEMPORARY_FOLDERS,
  ]);
  // The person's own, less the settings of git that are about one repository.
  const outside: Record<string, string> = {
    ...Object.fromEntries(Object.entries(environment).filter(([name]) => !name.startsWith('GIT_') || /^GIT_(SSH|ASKPASS|SSL|PROXY|HTTP)/.test(name))),
    PATH: searchPath, GIT_TERMINAL_PROMPT: '0',
  };

  const attached = Promise.withResolvers<Parameters<Door['attach']>[0]>();
  const asked = personAsked({
    ask: async (question) => (await attached.promise).ask(question),
    tell: (text) => void attached.promise.then(({ tell }) => tell(text)),
  });
  const replaced: { names: string[]; files: Files }[] = [];

  async function withRepository(use: (repository: OutsideRepository) => Promise<DoorReply>): Promise<DoorReply> {
    const repository = await outsideRepository({ folder, gitFolder, isGitOpen: switches.gitSettings, environment: outside, own });
    try {
      return await use(repository);
    } finally {
      repository.remove();
    }
  }

  // One update at a time: two would each count with the files as they were.
  let updating: Promise<unknown> = Promise.resolve();
  async function answer(request: DoorRequest, caller: Caller): Promise<DoorReply> {
    if (request.type !== 'ssh' && request.type !== 'http') listen(caller);
    switch (request.type) {
      case 'ssh': return withRepository((repository) => overSsh(request, repository, { pushing }, caller));
      case 'http': return withRepository((repository) => overHttp(request, repository, { pushing }, caller));
      case 'gh':
        if (find('gh') === undefined) return { refused: 'gh is not installed, or only where an agent could have put it' };
        return withRepository((repository) => runGh(request, { repository, environment: { ...environment, PATH: searchPath }, pushing, mayMerge: sandbox.role !== 'worker' }, caller));
      case 'upstream':
        if (!pushing) return { refused: PUSHING_OFF };
        return withRepository((repository) => recordUpstream(request, gitFolder, repository));
      case 'update': {
        if (closed.length === 0) return { refused: 'no file here is closed to this agent' };
        const update = updating.then(() => updateClosed(request.update, {
          // An object that is missing is not fetched: git would start the program that a file the config includes
          // names for it, and an agent can have written that file and taken the object away.
          place: { folder, gitFolder, closed, environment: { ...outside, GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '' } },
          sandbox, runtimeFile, helperFile, own, ask: asked,
          opened(names, files) {
            replaced.push({ names, files });
            void attached.promise.then(({ restart }) => restart());
          },
        }, caller));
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

  return {
    folder: door,
    attach: attached.resolve,
    close() {
      server.close();
      for (const socket of connections) socket.destroy();
      rmSync(door, { recursive: true, force: true });
      return replaced.flatMap(({ names, files }) => putBack(folder, names, files, own));
    },
  };
}

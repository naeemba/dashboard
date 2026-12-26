import net from 'node:net';
import path from 'node:path';
import { removeDoorsLeftBehind } from '../door/door';
import { acceptApps, claimHostSocket } from '../panes/host-socket';
import { stopScope } from '../processes/launch-scopes';
import { removeClosedPathsLeftBehind } from '../sandbox/closed-paths';
import { endDeadHostAt, forgetHost, recordHost } from '../workers/dead-host';
import { isNodeTooOld, NODE_TOO_OLD_EXIT } from './runner-node';
import type { ToRunner } from './runner-protocol';
import { runnerServer } from './runner-server';
import { runSandboxedJob } from './sandboxed-job';
import { agentStarter } from './start-agent';

// The runner: a node process the app starts detached, so an agent's turn goes on while the app is closed
// (docs/agents/README.md#the-runner). runner-server.ts holds what it does; this is its socket. Run as
// `node runner-entry.mjs <socket>`, with the longest a turn may go on after the app went and the longest
// an agent may take to open a session, in milliseconds, after it for a test. `--job <file>` is another
// program in the same bundle: it needs the same sandbox beside it.
const [socketPath, finishLimit, openLimit] = process.argv.slice(2);
// Before anything an older node may not have.
if (socketPath !== '--job' && isNodeTooOld(process.version)) process.exit(NODE_TOO_OLD_EXIT);
const runtimeFile = path.join(import.meta.dirname, 'sandbox-runtime-worker.mjs');
if (socketPath === '--job') process.exit(await runSandboxedJob(finishLimit, runtimeFile));

const folder = path.dirname(socketPath);
const HELLO_WAIT_MS = 60_000;

if (!(await claimHostSocket(process.platform, socketPath, () => endDeadHostAt(socketPath)))) process.exit(0);
// The sandbox's library closes some paths by itself in and below the folder the process stands in: one
// that is no project's.
process.chdir(folder);
removeClosedPathsLeftBehind(folder);
removeDoorsLeftBehind(folder);

const server = runnerServer({
  folder,
  ...agentStarter(folder, {
    runtimeFile, helperFile: path.join(import.meta.dirname, 'agent-helper-cli-entry.js'),
  }),
  app: { name: 'dashboard', version: __BUILD_VERSION__ },
  idle: () => {
    forgetHost(socketPath);
    process.exit(0);
  },
  stopScope,
  ...(finishLimit !== undefined && { finishLimitMs: Number(finishLimit) }),
  ...(openLimit !== undefined && { openLimitMs: Number(openLimit) }),
});

net.createServer(acceptApps<ToRunner>(server))
  // A path too long for a socket, or a folder it cannot write: the app hears no runner, and says so.
  .on('error', () => process.exit(1))
  .listen(socketPath, () => recordHost(socketPath));
setTimeout(() => server.leaveIfAlone(), HELLO_WAIT_MS).unref();

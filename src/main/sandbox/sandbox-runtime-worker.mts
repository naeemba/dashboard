import { execFile, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { BlockList, isIP } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { parentPort, workerData } from 'node:worker_threads';
import { SandboxManager, type SandboxRuntimeConfig } from '@anthropic-ai/sandbox-runtime';
import type { NetworkRules } from './sandbox-rules';

// The only file that knows the library that makes the sandbox (sandbox-decision-1). It turns our lists
// into one command line and stays while the program runs, since the proxy lives here.
//
// A thread for each program, because the library keeps one network policy per copy of itself, and two
// agents can have different ones. It imports nothing of ours but types, so node runs it as it is.

export type RuntimeRequest = {
  command: string;
  mayWrite: string[];
  closed: string[];
  hidden: string[];
  shown: string[];
  network: NetworkRules;
  temporaryFolder: string;
  // What runs outside the sandbox (outside-programs.ts): where to look, and the two the command line names.
  searchPath: string;
  bwrapPath?: string;
  socatPath?: string;
};
// `failed` is the error itself: this file can import nothing that words one.
export type RuntimeReply = { command: string } | { refused: string } | { failed: unknown };

type Range = { address: string; prefix: number };

// Every address of this machine, and of its containers: a bridge counts with its whole network. From
// `ip`, since Node's own list leaves out a bridge no container is on.
async function machineRanges(): Promise<Range[]> {
  const own: Range[] = [{ address: '127.0.0.0', prefix: 8 }, { address: '0.0.0.0', prefix: 8 }, { address: '::', prefix: 128 }, { address: '::1', prefix: 128 }];
  try {
    const { stdout } = await promisify(execFile)('ip', ['-json', '-details', 'address']);
    const links = JSON.parse(stdout) as { linkinfo?: { info_kind?: string }; addr_info?: { family: string; local?: string; prefixlen: number }[] }[];
    return [...own, ...links.flatMap((link) => (link.addr_info ?? []).flatMap(({ family, local, prefixlen }) =>
      local === undefined ? [] : [{ address: local, prefix: link.linkinfo?.info_kind === 'bridge' ? prefixlen : family === 'inet6' ? 128 : 32 }]))];
  } catch {
    // No `ip`: a Mac, or a small Linux.
    return [...own, ...Object.values(networkInterfaces()).flatMap((addresses) => (addresses ?? []).map(({ address, family }) => ({ address, prefix: family === 'IPv6' ? 128 : 32 })))];
  }
}

const familyOf = (address: string): 'ipv4' | 'ipv6' => (isIP(address) === 6 ? 'ipv6' : 'ipv4');

function isOnMachine(host: string, ranges: Range[]): boolean {
  // `127.1` and `2130706433` are addresses too, and a URL spells them the usual way.
  const url = `http://${isIP(host) === 6 ? `[${host}]` : host}`;
  const spelled = URL.canParse(url) ? new URL(url).hostname.replace(/^\[|\]$/g, '') : host;
  if (/(^|\.)localhost\.?$/i.test(spelled)) return true;
  if (isIP(spelled) === 0) return false;
  const list = new BlockList();
  for (const { address, prefix } of ranges) list.addSubnet(address, prefix, familyOf(address));
  return list.check(spelled, familyOf(spelled));
}

// The library names its proxy's socket after the process and a count that begins again in each thread, so
// two agents started at once would ask for the same one. A thread has its own copy of the environment.
const ownFolder = mkdtempSync(path.join(tmpdir(), 'sandbox-'));
process.env.TMPDIR = ownFolder;

async function initialize({ network, temporaryFolder, bwrapPath, socatPath }: RuntimeRequest): Promise<void> {
  // The library puts a temporary folder of its own over the program's, unless this names one.
  process.env.CLAUDE_CODE_TMPDIR = temporaryFolder;
  const filesystem = { denyRead: [], allowWrite: [], denyWrite: [] };
  // Sockets are all or nothing here, and many test suites make one: the folders that hold the
  // desktop's are hidden instead.
  const common = { deniedDomains: [], allowAllUnixSockets: true };
  // The library closes some paths by itself, in and below the folder the app runs in, which is no
  // agent's: our own lists do that, so it need not search there.
  const shared = { filesystem, mandatoryDenySearchDepth: 1, bwrapPath, socatPath };
  if (network.kind === 'machine') {
    // With no list of hosts the library leaves the machine's network in place and still holds the
    // paths. Its type asks for the list; the code that reads it (`hasNetworkConfig`) does not.
    await SandboxManager.initialize({ network: common, ...shared } as unknown as SandboxRuntimeConfig);
    return;
  }
  const { hosts, localServers, appAddress } = network;
  const configurationFor = (ranges: Range[]): SandboxRuntimeConfig => ({
    network: {
      ...common,
      allowedDomains: [
        ...(hosts === 'any' ? [] : hosts), ...(appAddress === undefined ? [] : [appAddress]),
        // Without these a name that leads to this machine is refused whatever the question below answers.
        ...(localServers ? ['127.0.0.1', '[::1]'] : []),
      ],
      // Set where the lists decide alone; otherwise what they do not name is asked below.
      strictAllowlist: hosts !== 'any' && !localServers,
      allowLocalBinding: localServers,
      // The question below names a host, not what it leads to.
      deniedResolvedAddresses: localServers ? [] : ranges.map(({ address, prefix }) => `${address}/${prefix}`),
    },
    ...shared,
  });
  await SandboxManager.initialize(configurationFor(await machineRanges()), async ({ host }) => {
    // Read at each question: a container's network can appear while the agent runs.
    const ranges = await machineRanges();
    SandboxManager.updateConfig(configurationFor(ranges));
    // Either every site but this machine, or this machine beside the listed sites.
    return isOnMachine(host, ranges) === localServers;
  });
}

// Runs `true` under the very rules the program gets, so a system that forbids the sandbox, or a path it
// cannot mount, is found before the program starts.
function failureOf(command: string): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, { shell: true, stdio: ['ignore', 'ignore', 'pipe'] });
    let output = '';
    child.stderr.on('data', (chunk: Buffer) => { output += chunk.toString(); });
    child.on('error', reject);
    child.on('close', (code) => resolve(code === 0 ? null : output.trim() || `it stopped with exit code ${code}`));
  });
}

async function answer(request: RuntimeRequest): Promise<RuntimeReply> {
  process.env.PATH = request.searchPath;
  if (!SandboxManager.isSupportedPlatform()) return { refused: 'this system has none.' };
  const { errors } = SandboxManager.checkDependencies();
  if (errors.length > 0) return { refused: `${errors.join(', ')}.` };
  await initialize(request);
  const literal = (names: string[]) => names.filter((name) => existsSync(name)).map((name) => ({ path: name, literal: true as const }));
  // The proxy's socket is in this thread's folder, which a hidden /tmp takes with it.
  const shown = [...request.shown, ...(request.network.kind === 'proxy' ? [ownFolder] : [])];
  const wrap = (command: string): Promise<string> => SandboxManager.wrapWithSandbox(command, undefined, {
    filesystem: { allowWrite: literal(request.mayWrite), denyWrite: literal(request.closed), denyRead: literal(request.hidden), allowRead: literal(shown) },
  });
  const failure = await failureOf(await wrap('true'));
  SandboxManager.cleanupAfterCommand();
  if (failure !== null) return { refused: `${failure}.` };
  return { command: await wrap(request.command) };
}

const reply = (message: RuntimeReply): void => parentPort?.postMessage(message);
answer(workerData as RuntimeRequest).then(reply, (error: unknown) => reply({ failed: error }));

// Any message means the program has ended.
parentPort?.once('message', () => {
  SandboxManager.cleanupAfterCommand();
  void SandboxManager.reset().finally(() => {
    rmSync(ownFolder, { recursive: true, force: true });
    process.exit(0);
  });
});

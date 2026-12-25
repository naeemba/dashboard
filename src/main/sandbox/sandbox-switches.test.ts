import { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import net, { type AddressInfo } from 'node:net';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { afterAll, expect, it } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { describeInSandbox, makeWorld, ran, start, tried, write, type World } from './sandbox-fixture';
import { openedFileNote } from './sandbox-rules';
import { SWITCHED_OFF } from './start-in-sandbox';

// Each switch both ways, by what a small command can then do.
useGitTestEnvironment();

const servers: net.Server[] = [];
afterAll(() => {
  for (const server of servers.splice(0)) server.close();
});
async function listen<Server extends net.Server>(server: Server, where: net.ListenOptions): Promise<number> {
  servers.push(server);
  await new Promise<void>((resolve) => { server.listen(where, resolve); });
  return (server.address() as AddressInfo).port;
}
const website = (host: string): Promise<number> => listen(http.createServer((_, response) => response.end('hello')), { port: 0, host });

// A request sent through the sandbox's proxy on purpose, as the app's own command does: the library
// tells programs not to use it for this machine.
const PROXIED = `const proxy = new URL(process.env.HTTP_PROXY);
const authorization = 'Basic ' + Buffer.from(decodeURIComponent(proxy.username) + ':' + proxy.password).toString('base64');
require('node:http').get({ host: proxy.hostname, port: proxy.port, path: 'http://' + process.argv[2] + '/', headers: { host: process.argv[2], 'proxy-authorization': authorization } },
  (response) => process.exit(response.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(2));`;
const connects = (port: number): string => `node -e 'require("node:net").connect(${port}, "127.0.0.1").on("connect", () => process.exit(0)).on("error", () => process.exit(1))'`;
const proxied = (world: World, address: string): string => {
  write(path.join(world.home, 'proxied.cjs'), PROXIED);
  return `node ${world.home}/proxied.cjs ${address}`;
};

describeInSandbox('the sandbox\'s switches', () => {
  it('sandbox: off, the program has the person\'s full rights and the answer says so', async () => {
    const world = makeWorld();
    const started = await start(world, world.request('worker', { sandbox: false }), 'sh', '-c', `echo x > ${world.otherProject}/x`);
    expect(started).toMatchObject({ isProtected: false, reason: SWITCHED_OFF });
    expect((await started.ended).code).toBe(0);
    expect(readFileSync(path.join(world.otherProject, 'x'), 'utf8')).toBe('x\n');
    await expect(start(world, world.request('worker', { sandbox: false }), 'no-such-program')).rejects.toThrow('ENOENT');
    const inside = await start(world, world.request('worker'), 'true');
    expect(inside.isProtected).toBe(true);
    await inside.ended;
  });

  it('localServers: open, both sides reach each other; closed, neither does', async () => {
    const world = makeWorld();
    const database = await listen(net.createServer((socket) => socket.end()), { port: 0, host: '127.0.0.1' });
    const serve = 'const server = require("node:http").createServer((_, response) => response.end("from the agent")); server.listen(0, "127.0.0.1", () => console.log(server.address().port))';
    const reach = async (localServers: boolean): Promise<string> => {
      const agent = await start(world, world.request('worker', { localServers }), 'node', '-e', serve);
      const port = await new Promise((resolve) => { agent.process.stdout?.once('data', (chunk: Buffer) => resolve(chunk.toString().trim())); });
      const answer = await fetch(`http://127.0.0.1:${String(port)}/`).then((response) => response.text(), () => 'refused');
      agent.process.kill();
      await agent.ended;
      return answer;
    };
    expect(await tried(world, world.request('worker'), { database: connects(database) })).toEqual({ database: true });
    expect(await tried(world, world.request('worker', { localServers: false }), { database: connects(database) })).toEqual({ database: false });
    expect(await reach(true)).toBe('from the agent');
    expect(await reach(false)).toBe('refused');
  });

  it('localServers: closed, the proxy refuses this machine under every address, but for the app', async () => {
    const world = makeWorld();
    const [app, other] = [await website('127.0.0.1'), await website('0.0.0.0')];
    const network = Object.values(networkInterfaces()).flat().find((address) => address?.family === 'IPv4' && !address.internal)?.address;
    const addresses = [`127.0.0.1:${other}`, `localhost:${other}`, `127.1:${other}`, `0.0.0.0:${other}`, `[::1]:${other}`, ...(network === undefined ? [] : [`${network}:${other}`])];
    const commands = Object.fromEntries([`127.0.0.1:${app}`, ...addresses].map((address) => [address, proxied(world, address)]));
    expect(await tried(world, world.request('worker', { localServers: false }, { appAddress: `127.0.0.1:${app}` }), commands))
      .toEqual({ [`127.0.0.1:${app}`]: true, ...Object.fromEntries(addresses.map((address) => [address, false])) });
  });

  it('internet: a list lets those sites through and no other', async () => {
    const world = makeWorld();
    // A site of the test's own, so no run depends on the real internet.
    const [listed, unlisted] = [await website('127.0.0.1'), await website('127.0.0.1')];
    const commands = { listed: proxied(world, `127.0.0.1:${listed}`), unlisted: proxied(world, `127.0.0.1:${unlisted}`), direct: connects(listed) };
    expect(await tried(world, world.request('worker', { localServers: false, internet: [`127.0.0.1:${listed}`] }), commands)).toEqual({ listed: true, unlisted: false, direct: false });
    // With local servers open as well they answer through the proxy only; sandbox-rules.test.ts has the note.
    const both = world.request('worker', { internet: ['example.com'] });
    expect(await tried(world, both, commands)).toEqual({ listed: true, unlisted: true, direct: false });
  });

  it('two programs behind the proxy start at once from one app', async () => {
    const world = makeWorld();
    const port = await website('127.0.0.1');
    const request = world.request('worker', { localServers: false, internet: [`127.0.0.1:${port}`] });
    const reach = (): Promise<{ reach: boolean }> => tried(world, request, { reach: proxied(world, `127.0.0.1:${port}`) });
    expect(await Promise.all([reach(), reach()])).toEqual([{ reach: true }, { reach: true }]);
  });

  it('sharedTemporaryFolder: closed, /tmp is an empty one of its own', async () => {
    const world = makeWorld();
    const file = `/tmp/dashboard-sandbox-test-${process.pid}`;
    writeFileSync(file, 'the person\'s\n');
    try {
      const commands = { see: `cat ${file}`, change: `echo x >> ${file}`, own: 'echo x > /tmp/own && echo x > "$TMPDIR/own" && echo x > "$TMP/own" && echo x > "$TEMP/own"' };
      expect(await tried(world, world.request('worker', { sharedTemporaryFolder: false }), commands)).toEqual({ see: false, change: true, own: true });
      expect(readFileSync(file, 'utf8')).toBe('the person\'s\n');
      expect(await tried(world, world.request('worker'), { see: commands.see, change: commands.change })).toEqual({ see: true, change: true });
      expect(readFileSync(file, 'utf8')).toBe('the person\'s\nx\n');
    } finally {
      rmSync(file);
    }
  });

  it('every limit at once still lets a listed site through', async () => {
    const world = makeWorld();
    const port = await website('127.0.0.1');
    const limits = { localServers: false, sharedTemporaryFolder: false, submoduleCommits: false, pushing: false, internet: [`127.0.0.1:${port}`] };
    expect(await tried(world, world.request('worker', limits), { listed: proxied(world, `127.0.0.1:${port}`), commit: 'echo x > x && git add x && git commit -qm work' })).toEqual({ listed: true, commit: true });
  });

  it('submoduleCommits', async () => {
    const world = makeWorld();
    git(world.worktree, '-c', 'protocol.file.allow=always', 'submodule', '--quiet', 'add', world.remote, 'module');
    git(world.worktree, 'commit', '--quiet', '-m', 'module');
    const commands = { commit: 'cd module && echo x > y && git add y && git commit -qm inside', hook: 'echo x > "$(git -C module rev-parse --absolute-git-dir)/hooks/pre-commit"', beside: 'echo x > z && git add z && git commit -qm beside' };
    expect(await tried(world, world.request('worker', { submoduleCommits: false }), commands)).toEqual({ commit: false, hook: false, beside: true });
    expect(await tried(world, world.request('worker'), { commit: commands.commit })).toEqual({ commit: true });
  });

  it('pushing', async () => {
    const world = makeWorld();
    const more = { moreFolders: [world.remote], environment: { ...world.request('worker').environment, SSH_AUTH_SOCK: '/nowhere', GH_TOKEN: 'secret' } };
    // Its sign-in stays hidden even with the keys readable: a git setting alone is easily passed over.
    const commands = { push: 'git push -q origin one', key: 'cat ~/.ssh/id_test', token: 'test -n "$GH_TOKEN$SSH_AUTH_SOCK"' };
    const closed = world.request('worker', { pushing: false, readableKeys: true }, more);
    expect(await tried(world, closed, commands)).toEqual({ push: false, key: false, token: false });
    expect((await ran(world, closed, 'git push origin one')).output).toContain('pushing-is-off');
    // A push address of the remote's own wins over the setting that covers every other.
    git(world.project, 'config', 'remote.origin.pushurl', world.remote);
    expect((await ran(world, closed, 'git push origin one')).output).toContain('pushing-is-off');
    expect(git(world.remote, 'branch', '--list', 'one')).toBe('');
    expect(await tried(world, world.request('worker', {}, more), { push: commands.push })).toEqual({ push: true });
    expect(git(world.remote, 'branch', '--list', 'one')).toBe('one');
  });

  it('agentSettings', async () => {
    const world = makeWorld();
    const commands = { home: 'echo 1 > ~/.agent/settings.json', project: 'mkdir -p .agent && echo 1 > .agent/settings.json && echo 1 > .agent.json' };
    expect(await tried(world, world.request('worker'), commands)).toEqual({ home: false, project: false });
    expect(await tried(world, world.request('worker', { agentSettings: true }), commands)).toEqual({ home: true, project: true });
  });

  it('agentSettings: open, one is replaced in the agent\'s folder, and written outside it, there or not', async () => {
    const world = makeWorld();
    const request = world.request('worker', { agentSettings: true });
    request.recipe.settings.push({ path: '~/.agent.json', kind: 'file', text: '{}\n' });
    const outside = path.join(world.home, '.agent.json');
    await (await start(world, request, 'true')).ended;
    expect(existsSync(outside)).toBe(false);
    const commands = { replace: 'echo 1 > ~/.agent/new && mv ~/.agent/new ~/.agent/settings.json', outside: 'echo 1 > ~/.agent.json' };
    expect(await tried(world, request, commands)).toEqual({ replace: true, outside: true });
    expect(readFileSync(outside, 'utf8')).toBe('1\n');
  });

  it('agentSettings: open, one that is a link to a file not there yet is written where it leads', async () => {
    const world = makeWorld();
    const request = world.request('worker', { agentSettings: true });
    request.recipe.settings.push({ path: '~/.agent.json', kind: 'file', text: '{}\n' });
    const target = path.join(world.home, 'dotfiles.json');
    symlinkSync('dotfiles.json', path.join(world.home, '.agent.json'));
    const { code, notes } = await ran(world, request, 'echo 1 > ~/.agent.json');
    expect(code).toBe(0);
    expect(notes).toEqual([openedFileNote(target)]);
    expect(readFileSync(target, 'utf8')).toBe('1\n');
  });

  it('gitSettings', async () => {
    const world = makeWorld();
    const commands = { setting: 'git config test.setting x', hook: 'echo x > "$(git rev-parse --git-common-dir)/hooks/test"' };
    for (const role of ['worker', 'main'] as const) {
      expect(await tried(world, world.request(role), commands)).toEqual({ setting: false, hook: false });
      expect(await tried(world, world.request(role, { gitSettings: true }), commands)).toEqual({ setting: true, hook: true });
    }
  });

  it('docker', async () => {
    const world = makeWorld();
    // In the system's temporary folder: the world's path is longer than a socket's may be.
    const socket = path.join(temporaryFolder('docker-'), 'docker.sock');
    await listen(net.createServer((client) => client.end()), { path: socket });
    const more = { environment: { ...world.request('worker').environment, DOCKER_HOST: `unix://${socket}` } };
    const connect = `node -e 'require("node:net").connect("${socket}").on("connect", () => process.exit(0)).on("error", () => process.exit(1))'`;
    expect(await tried(world, world.request('worker', {}, more), { connect })).toEqual({ connect: false });
    expect(await tried(world, world.request('worker', { docker: true }, more), { connect })).toEqual({ connect: true });
  });

  it('readableKeys', async () => {
    const world = makeWorld();
    mkdirSync(path.join(world.home, '.aws'));
    write(path.join(world.home, '.aws/credentials'), 'secret\n');
    write(path.join(world.home, '.gh-work/hosts.yml'), 'secret\n');
    write(path.join(world.home, '.glab/config.yml'), 'secret\n');
    write(path.join(world.home, 'clusters/work.yaml'), 'secret\n');
    const more = { environment: {
      ...world.request('worker').environment, GH_CONFIG_DIR: path.join(world.home, '.gh-work'), GLAB_CONFIG_DIR: path.join(world.home, '.glab'),
      KUBECONFIG: path.join(world.home, 'clusters/work.yaml'),
    } };
    const commands = { ssh: 'cat ~/.ssh/id_test', aws: 'cat ~/.aws/credentials', gh: 'cat "$GH_CONFIG_DIR/hosts.yml"', glab: 'cat "$GLAB_CONFIG_DIR/config.yml"', kube: 'cat "$KUBECONFIG"' };
    expect(await tried(world, world.request('worker', {}, more), commands)).toEqual({ ssh: false, aws: false, gh: false, glab: false, kube: false });
    expect(await tried(world, world.request('worker', { readableKeys: true }, more), commands)).toEqual({ ssh: true, aws: true, gh: true, glab: true, kube: true });
  });
});

// A pull request's pictures of the app in one command: stages the screenshot demo (stage-screenshots.sh)
// in a new folder, runs it on a headless weston, presses the keys given, shoots the window under the
// default theme and Catppuccin Mocha, optionally pushes the pictures to the orphan branch
// screenshots/<name>, and tears down only what it started. Never the installed app (workflow-rule-1):
// the demo has its own HOME, user data, compositor and ports, and it refuses to start while anything
// answers on the demo's ports. docs/performance/README.md has the details.
// usage: node scripts/performance/screenshot.mjs <out.png> [key ...] [--theme default|mocha|both]
//          [--settle <seconds>] [--push <name>]
/* global process, console, setTimeout, Buffer, URL */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { connect as socketConnect } from 'node:net';
import path from 'node:path';
import { connectMain, connectRenderer, keys, killDemo, retry, wait } from './demo-instance.mjs';
import { MOCHA, parseArguments, rawUrl, shotFiles, treeLines } from './screenshot-plan.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const repository = path.resolve(here, '../..');
const WAYLAND_SOCKET = 'wl-perf';

let options;
try { options = parseArguments(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exit(2); }
if (!existsSync(path.join(repository, '.vite/build/main.cjs'))) {
  console.error('No build in .vite/: run `pnpm run package` first (a job in a session the app started).');
  process.exit(1);
}
for (const connection of [connectRenderer, connectMain]) {
  if (await connection().then((target) => (target.close(), true), () => false)) {
    console.error('Something already answers on the demo port 9433 or 9434 (an earlier demo?); stop it first.');
    process.exit(1);
  }
}

// /tmp, not TMPDIR: a pane's TMPDIR is long, and the pane host's socket under the demo folder stops
// listening past about a hundred bytes (docs/performance/README.md).
const demo = `/tmp/dashboard-shot-${process.pid}`;
const socketPath = path.join(process.env.XDG_RUNTIME_DIR ?? '/tmp', WAYLAND_SOCKET);
const answers = (file) => new Promise((resolve) => {
  const socket = socketConnect(file, () => { socket.end(); resolve(true); });
  socket.on('error', () => resolve(false));
});

let weston;
let group;
let page;
let tornDown = false;
async function tearDown() {
  if (tornDown) return;
  tornDown = true;
  page?.close();
  if (group) await killDemo(demo, group);
  weston?.kill();
  rmSync(demo, { recursive: true, force: true });
}
const interrupted = () => { void tearDown().finally(() => process.exit(130)); };
process.once('SIGINT', interrupted);
process.once('SIGTERM', interrupted);

try {
  // A weston already on the socket, a measurement's, is used and left running; only ours is stopped.
  if (!(await answers(socketPath))) {
    weston = spawn('weston', ['--backend=headless', '--renderer=gl', '--width=1920', '--height=1080', `--socket=${WAYLAND_SOCKET}`, '--idle-time=0'], { stdio: 'ignore' });
    await retry(async () => { if (!(await answers(socketPath))) throw new Error('weston did not start'); }, 10000, 100);
  }
  const stage = spawn(path.join(here, 'stage-screenshots.sh'), [demo], { stdio: 'ignore', detached: true });
  stage.unref();
  group = stage.pid;
  page = await retry(connectRenderer, 60000, 200);
  await wait(options.settle * 1000);
  await keys(page, ...options.chords);
  await wait(1000);
  const settingsFile = path.join(demo, 'home/.config/dashboard/settings.json');
  for (const { theme, file } of shotFiles(options.out, options.themes)) {
    if (theme === 'mocha') {
      // The app watches its settings folder, so the window re-themes in place, keys and all.
      writeFileSync(settingsFile, JSON.stringify({ ...JSON.parse(readFileSync(settingsFile, 'utf8')), theme: MOCHA }));
      await wait(1500);
    }
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    writeFileSync(file, Buffer.from(data, 'base64'));
    console.log(`wrote ${file}`);
  }
} finally {
  await tearDown();
  process.off('SIGINT', interrupted);
  process.off('SIGTERM', interrupted);
}

if (options.push) push(options.push, shotFiles(options.out, options.themes).map((shot) => shot.file));

// Onto screenshots/<name>, a branch with no history of main's, through git's plumbing so neither the
// worktree nor its index changes: the branch's files so far, these added or replaced at its top.
function push(name, files) {
  const branch = `screenshots/${name}`;
  const git = (...argv) => execFileSync('git', argv, { cwd: repository, encoding: 'utf8' }).trim();
  const parent = git('ls-remote', 'origin', `refs/heads/${branch}`).split('\t')[0];
  if (parent) git('fetch', '-q', 'origin', parent);
  const existing = parent ? git('ls-tree', parent).split('\n') : [];
  const added = files.map((file) => ({ name: path.basename(file), blob: git('hash-object', '-w', file) }));
  const tree = execFileSync('git', ['mktree'], { cwd: repository, input: treeLines(existing, added).join('\n') + '\n', encoding: 'utf8' }).trim();
  const commit = git('commit-tree', tree, ...(parent ? ['-p', parent] : []), '-m', `Screenshots: ${name}`);
  git('push', '-q', 'origin', `${commit}:refs/heads/${branch}`);
  const remote = git('remote', 'get-url', 'origin');
  for (const { name: file } of added) {
    const url = rawUrl(remote, branch, file);
    console.log(url ? `![${file.replace(/\.png$/, '')}](${url})` : `pushed ${file} to ${branch}`);
  }
}

// Exits even if a socket the protocol client opened is still closing.
setTimeout(() => process.exit(0), 100).unref();

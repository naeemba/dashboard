// A pull request's pictures of the app in one command: stages the screenshot demo (stage-screenshots.sh)
// in a new folder, runs it on a headless weston, runs the steps given (keys, typed text, waits), shoots
// the window under the default theme, Catppuccin Mocha or GitHub Light, optionally pushes the pictures to the orphan
// branch screenshots/<name>, and tears down only what it started. Never the installed app
// (workflow-rule-1): the demo has its own HOME, user data, compositor and ports, the ports picked per
// run, so runs in several worktrees go at once. docs/performance/README.md has the details.
/* global process, console, setTimeout, Buffer, URL */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { press, retry, wait, withInstance } from './demo-instance.mjs';
import { parseArguments, rawUrl, shotFiles, treeLines } from './screenshot-plan.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const repository = path.resolve(here, '../..');
// Each built-in theme's id, and its background, which says the window has taken it. The default is what
// the demo starts in.
const CHOSEN = { mocha: { id: 'catppuccin-mocha', background: '#1e1e2e' }, light: { id: 'github-light', background: '#ffffff' } };

let options;
try { options = parseArguments(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exit(2); }
if (!existsSync(path.join(repository, '.vite/build/main.cjs'))) {
  console.error('No build in .vite/: run `pnpm run package` first (a job in a session the app started).');
  process.exit(1);
}
// /tmp, not TMPDIR: a pane's TMPDIR is long, and the pane host's socket under the demo folder stops
// listening past about a hundred bytes (docs/performance/README.md). stage-screenshots.sh deletes the
// folder when it exits; this covers a kill it could not answer, since the folder holds a login.
const demo = `/tmp/dashboard-shot-${process.pid}`;
process.once('exit', () => rmSync(demo, { recursive: true, force: true }));
const shots = shotFiles(options.out, options.themes);

try {
  await withInstance(demo, { launcher: 'stage-screenshots.sh', session: null, chats: null, settle: options.settle * 1000 }, async ({ page }) => {
    // Weston's window is always 1920 wide; the page is laid out narrower instead, and 0 keeps the
    // window's own height and scale.
    if (options.width) await page.send('Emulation.setDeviceMetricsOverride', { width: options.width, height: 0, deviceScaleFactor: 0, mobile: false });
    const settingsFile = path.join(demo, 'home/.config/dashboard/settings.json');
    // The app watches its settings folder, so the window changes in place, keys and all.
    const changeSettings = (changed) => writeFileSync(settingsFile, JSON.stringify({ ...JSON.parse(readFileSync(settingsFile, 'utf8')), ...changed }));
    // Before the steps: a screen opens in the look that is on.
    if (options.look === 'v3') {
      changeSettings({ appearance: { v3: true } });
      await retry(async () => {
        if (!await page.evaluate(`document.documentElement.classList.contains('v3')`)) throw new Error('the demo did not take the v3 look');
      }, 10000, 100);
    }
    for (const step of options.steps) {
      if ('wait' in step) { await wait(step.wait * 1000); continue; }
      if ('press' in step) await press(page, step.press);
      else await page.send('Input.insertText', { text: step.type });
      await wait(300);
    }
    await wait(500);
    for (const { theme, file } of shots) {
      const chosen = CHOSEN[theme];
      if (chosen) {
        changeSettings({ theme: chosen.id });
        await retry(async () => {
          const background = await page.evaluate(`document.documentElement.style.getPropertyValue('--background')`);
          if (background !== chosen.background) throw new Error(`the demo did not take the ${theme} theme`);
        }, 10000, 100);
        await wait(300);
      }
      const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
      mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(`wrote ${file}`);
    }
  });
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

if (options.push) push(options.push, shots.map((shot) => shot.file));

// Onto screenshots/<name>, a branch with no history of main's, through git's plumbing so neither the
// worktree nor its index changes: the branch's files so far, these added or replaced at its top.
function push(name, files) {
  const branch = `screenshots/${name}`;
  const git = (argv, input) => execFileSync('git', argv, { cwd: repository, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'ignore'] }).trim();
  // No such branch yet fails the fetch; so does a network that is down, which the push then reports.
  let parent;
  try { git(['fetch', '-q', 'origin', `refs/heads/${branch}`]); parent = git(['rev-parse', 'FETCH_HEAD']); } catch { parent = undefined; }
  const existing = parent ? git(['ls-tree', parent]).split('\n') : [];
  const added = files.map((file) => ({ name: path.basename(file), blob: git(['hash-object', '-w', path.resolve(file)]) }));
  const tree = git(['mktree'], treeLines(existing, added).join('\n') + '\n');
  const commit = git(['commit-tree', tree, ...(parent ? ['-p', parent] : []), '-m', `Screenshots: ${name}`]);
  execFileSync('git', ['push', '-q', 'origin', `${commit}:refs/heads/${branch}`], { cwd: repository, stdio: 'inherit' });
  const remote = git(['remote', 'get-url', 'origin']);
  for (const { name: file } of added) {
    const url = rawUrl(remote, branch, file);
    console.log(url ? `![${file.replace(/\.png$/, '')}](${url})` : `pushed ${file} to ${branch}`);
  }
}

// Exits even if a socket the protocol client opened is still closing.
setTimeout(() => process.exit(0), 100).unref();

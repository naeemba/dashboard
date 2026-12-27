// Uses the installed app as a new person would, on the clean machine of Dockerfile: the first launch, a chat,
// a worker, the manager, a quit and a reopen, all on the stand-in agent. Then looks for anything of Claude's.
// Everything is done by keys, in the window over Chromium's DevTools port. Exits 1 at the first thing that
// is not as it should be, with a picture and the text of the window in /results.
/* global process, console, Buffer */
import { execFileSync, spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { connect, press, retry, run as enter } from '../performance/demo-instance.mjs';

const PORT = 9222;
const RESULTS = '/results';
const home = homedir();
const version = process.env.ACP_VERSION;
const project = path.join(home, 'Code', 'first-project');
const git = (...words) => execFileSync('git', ['-C', project, ...words], { encoding: 'utf8' }).trim();
const say = (line) => console.log(`[ACP ${version}] ${line}`);

let page;
let app;

// --- the window ------------------------------------------------------------------------------------

const windowText = async () => page.evaluate('document.body.innerText');
// The conversation in front: the one that has the keyboard.
const CHAT = `(document.activeElement?.closest('.chat'))`;
const chatText = () => page.evaluate(`${CHAT}?.querySelector('.chat-log')?.innerText ?? ''`);

async function until(what, holds, timeoutMs = 20000) {
  await retry(async () => { if (!await holds()) throw new Error(`Not seen: ${what}`); }, timeoutMs, 100);
}

const sees = (text, timeoutMs) => until(`"${text}" in the window`, async () => (await windowText()).includes(text), timeoutMs);

// Says it in the chat that has the keyboard, and waits for the answer.
async function ask(prompt, answer, timeoutMs = 30000) {
  await until('a message box with the keyboard', () => page.evaluate(`document.activeElement?.classList.contains('chat-prompt') === true`));
  const count = (text) => text.split(answer).length;
  const before = count(await chatText());
  await enter(page, prompt);
  await until(`"${answer}" as the answer to "${prompt}"`, async () => count(await chatText()) > before, timeoutMs);
}

async function picture(name) {
  const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(path.join(RESULTS, `${name}.png`), Buffer.from(data, 'base64'));
}

// --- the app ---------------------------------------------------------------------------------------

async function launch() {
  app = spawn('dashboard', [`--remote-debugging-port=${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [app.stdout, app.stderr]) stream.on('data', (chunk) => appendFileSync(path.join(RESULTS, 'app.log'), chunk));
  page = await retry(() => connect(PORT, (target) => target.type === 'page'), 30000, 100);
}

const processes = () => readdirSync('/proc').filter((entry) => /^\d+$/.test(entry)).flatMap((pid) => {
  try { return [readFileSync(`/proc/${pid}/cmdline`, 'utf8').replaceAll('\0', ' ')]; } catch { return []; }
});

const activeWindow = () => execFileSync('xdotool', ['getactivewindow'], { encoding: 'utf8' }).trim();

// By the system's own key for closing a window: a page that closes itself is not asked. The question is a
// window of the system's, which the page knows nothing of.
async function quit() {
  const before = activeWindow();
  execFileSync('xdotool', ['key', 'alt+F4']);
  await until('the question before a quit', () => app.exitCode === null && activeWindow() !== before);
  execFileSync('import', ['-window', 'root', path.join(RESULTS, 'quit.png')]);
  // From Cancel, where it opens, to Quit.
  execFileSync('xdotool', ['key', 'Tab', 'Return']);
  await until('the app gone after the answer', () => app.exitCode !== null);
  page.close();
}

// --- the test --------------------------------------------------------------------------------------

const steps = [];
const step = (name, run) => steps.push({ name, run });

step('a machine with no Claude', () => {
  if (processes().some((line) => /claude/i.test(line))) throw new Error('Claude runs here before the app does');
  for (const name of ['.claude', '.claude.json']) if (existsSync(path.join(home, name))) throw new Error(`~/${name} is here before the app was started`);
  mkdirSync(project, { recursive: true });
  writeFileSync(path.join(home, 'acp-version'), version);
  git('init', '--quiet', '--initial-branch=main');
  git('config', '--global', 'user.name', 'New Person');
  git('config', '--global', 'user.email', 'person@example.com');
  writeFileSync(path.join(project, 'README.md'), '# First project\n');
  git('add', '.');
  git('commit', '--quiet', '--message=Start');
  // A worker's branch starts from the remote's.
  const remote = path.join(home, 'first-project.git');
  git('clone', '--quiet', '--bare', project, remote);
  git('remote', 'add', 'origin', remote);
  git('fetch', '--quiet');
  git('remote', 'set-head', 'origin', 'main');
});

step('first launch: the seven steps of the welcome screen', async () => {
  await launch();
  await sees('1 of 7', 30000);
  await press(page, 'Enter');
  await until('OpenCode as installed', async () => /OpenCode[\s\S]*Installed/.test(await windowText()), 30000);
  if (!/Claude[\s\S]*Not installed/.test(await windowText())) throw new Error('Claude is not said to be missing');
  await press(page, 'Enter');
  await sees('stand-in/careful');
  await press(page, 'ArrowDown');
  await sees('Continue with this model');
  await press(page, 'Enter');
  await sees('Continue with first-project');
  await press(page, 'Enter');
  await sees('4 of 7');
  await picture('freedom');
  // A machine whose sandbox does not work has two choices, and this is not one of them.
  if (!(await windowText()).includes('Protected')) throw new Error('The sandbox does not work here');
  for (const next of ['5 of 7', '6 of 7', '7 of 7']) {
    await press(page, 'Enter');
    await sees(next);
  }
  await press(page, 'Enter');
});

step('a chat with the project\'s main', async () => {
  await ask('hello', 'Hello there');
  await ask('shell echo inside > made-by-main; cat made-by-main', 'code 0');
  await ask('shell echo outside > ~/made-by-main', 'code 2');
  if (existsSync(path.join(home, 'made-by-main'))) throw new Error('The sandbox let main write in the home folder');
  await picture('main');
});

step('a worker that main starts, in a worktree of its own', async () => {
  // The app adds lines of its own to the task, which are no words for a shell: hence the exit.
  await ask('shell node "$DASHBOARD_COMMAND" pane start --worktree "shell pwd; echo worker > made-by-worker; exit"', 'code 0', 60000);
  await until('a second worktree with the worker\'s file', () => git('worktree', 'list', '--porcelain').split('\n')
    .filter((line) => line.startsWith('worktree ')).some((line) => existsSync(path.join(line.slice('worktree '.length), 'made-by-worker'))), 60000);
  if (existsSync(path.join(project, 'made-by-worker'))) throw new Error('The worker wrote in the project\'s own folder');
  await picture('worker');
});

step('a chat with the manager', async () => {
  await press(page, 'Ctrl+1');
  await press(page, 'Ctrl+T');
  await ask('hello', 'Hello there');
  await picture('manager');
  await press(page, 'Ctrl+2');
});

step('quit', quit);

step('opened again: no welcome screen, and the same conversation goes on', async () => {
  await launch();
  await sees('Hello there', 30000);
  if ((await windowText()).includes('1 of 7')) throw new Error('The welcome screen came back');
  await ask('hello', 'Hello there');
  await until('the worker back, with what it said', () => page.evaluate(`[...document.querySelectorAll('.chat')].some((chat) => chat !== ${CHAT}
    && chat.querySelector('.chat-log')?.innerText.includes('first-project.worktrees/'))`));
  await sees('has finished its turn');
  await picture('reopened');
  await quit();
});

step('nothing of Claude\'s was made, and no agent is left', async () => {
  await until('the runner gone', () => !processes().some((line) => line.includes('runner-entry')), 10000);
  // The project's folder and the worker's are in it too.
  const made = execFileSync('find', [home, '-name', '.claude*', '-o', '-name', '.mcp.json'], { encoding: 'utf8' });
  if (made !== '') throw new Error(`Made in the home folder:\n${made}`);
});

// For the keyboard: without a window manager no window of the system's has it.
const manager = spawn('openbox', { stdio: 'ignore' });
let ending = 0;
for (const { name, run } of steps) {
  const began = Date.now();
  try {
    await run();
    // The app brings Claude's program with it, for the screens of a person who has Claude.
    const claude = processes().find((line) => line.includes('claude-agent-sdk'));
    if (claude !== undefined) throw new Error(`Claude runs: ${claude}`);
    say(`ok      ${name} (${((Date.now() - began) / 1000).toFixed(1)} s)`);
  } catch (error) {
    ending = 1;
    say(`FAILED  ${name}: ${error.message}`);
    await picture('failed').catch(() => undefined);
    execFileSync('import', ['-window', 'root', path.join(RESULTS, 'failed-screen.png')]);
    const shown = await windowText().catch(() => 'no window');
    writeFileSync(path.join(RESULTS, 'failed.txt'), `${shown}\n\n${processes().join('\n')}\n`);
    say(`The window said:\n${shown}`);
    break;
  }
}
app?.kill('SIGKILL');
manager.kill();
process.exit(ending);

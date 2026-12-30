// What every measurement in measure.mjs is built from: launching the demo instance, talking to it over the
// DevTools protocol, pressing keys in it, and reading CPU and private memory per process from /proc.
// docs/performance/README.md says how the demo is staged and why it never touches the installed app.
/* global process, fetch, WebSocket, setTimeout, URL */
import { spawn } from 'node:child_process';
import { copyFileSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { connect as socketConnect } from 'node:net';
import path from 'node:path';
import { debuggerPorts, isDemoProcess, keyEvent, landing, programTotals, spread } from './calculations.mjs';

// The running demo's DevTools ports, read off its stderr (debuggerPorts). Chosen by the system per run,
// never fixed, so demos in other worktrees and the installed app's own ports are never probed.
let ports = {};
export const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const here = path.dirname(new URL(import.meta.url).pathname);

// --- the DevTools protocol -------------------------------------------------------------------------

export async function connect(port, pick = (target) => target.type === 'page' || target.type === 'node') {
  if (!port) throw new Error('no DevTools port: the demo names it on stderr ("DevTools listening on" for the renderer, "Debugger listening on" for main)');
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = targets.find(pick);
  if (!target) throw new Error(`no target on port ${port}`);
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let next = 1;
  const waiting = new Map();
  const listeners = new Map();
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    const handler = message.method && listeners.get(message.method);
    if (typeof handler === 'function') handler(message.params);
    const pending = waiting.get(message.id);
    if (!pending) return;
    waiting.delete(message.id);
    if (message.error) pending.reject(new Error(JSON.stringify(message.error)));
    else pending.resolve(message.result);
  };
  // A socket that is gone answers nothing and refuses nothing: without these two a run whose app has quit or
  // crashed would wait for ever.
  const gone = (method) => new Error(`${method}: the DevTools connection is closed`);
  socket.onclose = () => {
    for (const { method, reject } of waiting.values()) reject(gone(method));
    waiting.clear();
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    if (socket.readyState !== WebSocket.OPEN) { reject(gone(method)); return; }
    const id = next++;
    waiting.set(id, { method, resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails).slice(0, 800));
    return result.result.value;
  };
  // One handler per event method, such as the chunks a heap snapshot arrives in; it returns the off switch.
  const on = (method, handler) => { listeners.set(method, handler); return () => listeners.delete(method); };
  return { send, evaluate, on, close: () => socket.close() };
}

export const connectRenderer = () => connect(ports.renderer, (target) => target.type === 'page');
export const connectMain = () => connect(ports.main);

// Ends the target's CPU profile and leaves it in the demo folder, for `measure.mjs profile`.
export const saveProfile = async (target, demo, name) => writeFileSync(path.join(demo, `${name}.cpuprofile`), JSON.stringify((await target.send('Profiler.stop')).profile));

// The renderer's running totals, by name.
const rendererMetrics = async (page) => Object.fromEntries((await page.send('Performance.getMetrics')).metrics.map((metric) => [metric.name, metric.value]));

// --- the demo instance -----------------------------------------------------------------------------

// Tries `attempt` until it succeeds, or throws once `timeoutMs` has gone by.
export async function retry(attempt, timeoutMs = 30000, everyMs = 20) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try { return await attempt(); } catch (error) { if (Date.now() > deadline) throw error; await wait(everyMs); }
  }
}

// Every process of the demo: the instance's process group (Electron's main writes its process title over
// both its command line and its environment, so only the group finds it), anything carrying
// `--user-data-dir=<demo>/userdata`, and the panes, which run in sessions of their own (setsid) but inherit
// the HOME launch-demo.sh set. No unrelated process has that HOME.
export function demoProcesses(demo, group) {
  const marks = { group, home: path.resolve(demo, 'home'), userData: path.resolve(demo, 'userdata') };
  const read = (pid, file) => { try { return readFileSync(`/proc/${pid}/${file}`, 'utf8'); } catch { return ''; } };
  return readdirSync('/proc').filter((entry) => /^\d+$/.test(entry) && Number(entry) !== process.pid)
    .filter((pid) => {
      let processGroup;
      try { processGroup = Number(statFields(pid)[2]); } catch { return false; }
      return isDemoProcess({ processGroup, commandLine: read(pid, 'cmdline'), environment: read(pid, 'environ') }, marks);
    }).map(Number);
}

export async function killDemo(demo, group) {
  for (const signal of ['SIGTERM', 'SIGKILL']) {
    for (const pid of demoProcesses(demo, group)) { try { process.kill(pid, signal); } catch { /* already gone */ } }
    const deadline = Date.now() + 5000;
    while (demoProcesses(demo, group).length > 0 && Date.now() < deadline) await wait(100);
    if (demoProcesses(demo, group).length === 0) return;
  }
}

// The headless compositor launch-demo.sh puts the demo on, its socket name returned. One already
// listening on wl-perf, started by hand as README.md says, is used and left running; otherwise one is
// started here once per process, on a socket named for this process so a run in another worktree
// neither uses it nor loses it when this one ends. setpriv's parent-death signal stops it when this
// process ends however it dies, a default-handled signal included, which emits no `exit`, so none is
// left behind for good. Stopping it after each run would let the next run's readiness check find the
// old one on the same socket still exiting (weston answers for some milliseconds after SIGTERM) and
// launch onto a display that is gone.
let westonStarted;
async function ensureWeston() {
  const listening = (name) => new Promise((resolve) => {
    const socket = socketConnect(path.join(process.env.XDG_RUNTIME_DIR ?? '/tmp', name), () => { socket.end(); resolve(true); });
    socket.on('error', () => resolve(false));
  });
  if (await listening('wl-perf')) return 'wl-perf';
  const name = `wl-perf-${process.pid}`;
  spawn('setpriv', ['--pdeathsig', 'SIGTERM', 'weston', '--backend=headless', '--renderer=gl', '--width=1920', '--height=1080', `--socket=${name}`, '--idle-time=0'], { stdio: 'ignore' }).unref();
  await retry(async () => { if (!(await listening(name))) throw new Error('weston did not start'); }, 10000, 100);
  return name;
}

// Starts the demo from the staged folder with the layout and remembered chats given, waits for the
// window, runs `measure(instance)`, and always tears the whole demo down after, Ctrl+C included.
// `launcher` is the script beside this file that runs the demo in the foreground:
// stage-screenshots.sh stages its own folder first, so it takes no `session` or `chats` (null).
export async function withInstance(demo, options, measure) {
  const { launcher = 'launch-demo.sh', session = 'session-5.json', chats = 'chat-sessions-long.json', settle = 15000, onSpawn } = options;
  ports = {};
  // The app reads these two files in once (records-decision-6), so a run after the first starts on new
  // records, or it would come up on the layout the run before it left.
  if (session || chats) for (const file of readdirSync(path.join(demo, 'userdata'))) if (file.startsWith('dashboard.sqlite')) rmSync(path.join(demo, 'userdata', file));
  if (session) copyFileSync(path.join(demo, session), path.join(demo, 'userdata', 'session.json'));
  if (chats) copyFileSync(path.join(demo, chats), path.join(demo, 'userdata', 'chat-sessions.json'));
  const display = await (westonStarted ??= ensureWeston());
  let group;
  const interrupted = () => { void killDemo(demo, group).finally(() => process.exit(130)); };
  process.once('SIGINT', interrupted);
  process.once('SIGTERM', interrupted);
  const startedAt = Date.now();
  const child = spawn(path.join(here, launcher), [demo], {
    stdio: ['ignore', 'ignore', 'pipe'], detached: true, env: { ...process.env, DEMO_WAYLAND_DISPLAY: display },
  });
  child.unref();
  group = child.pid;
  // The launcher's last words, for the error when it exits before the window opens.
  let errors = '';
  let heard = '';
  child.stderr.on('data', (chunk) => {
    errors = (errors + chunk).slice(-2000);
    if (ports.main && ports.renderer) return;
    heard += chunk;
    ports = debuggerPorts(heard);
  });
  child.stderr.unref?.();
  const exited = new Promise((resolve, reject) => child.once('exit', (code, signal) => reject(new Error(
    `${launcher} exited with ${code ?? signal} before the window opened${errors ? `:\n${errors.trim()}` : ''}`))));
  exited.catch(() => {});
  let page;
  try {
    // Awaited together, so a rejection from onSpawn reaches the finally instead of crashing the run
    // with the demo left up. A minute: stage-screenshots.sh stages before it launches.
    const spawned = onSpawn?.(startedAt);
    [page] = await Promise.all([Promise.race([retry(connectRenderer, 60000), exited]), spawned]);
    await wait(settle);
    return await measure({ page, startedAt });
  } finally {
    page?.close();
    await killDemo(demo, group);
    process.off('SIGINT', interrupted);
    process.off('SIGTERM', interrupted);
  }
}

// --- keys ------------------------------------------------------------------------------------------

// One chord, `Ctrl+Shift+T`, `Alt+2`, `ArrowDown`, `x`, as the window would get it from a keyboard.
export async function press(page, chord) {
  const { base, text } = keyEvent(chord);
  await page.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, ...(text ? { text, unmodifiedText: text } : {}) });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}

export async function keys(page, ...chords) {
  for (const chord of chords) { await press(page, chord); await wait(300); }
}

// Types a command into the focused pane and runs it.
export async function run(page, command) {
  await page.send('Input.insertText', { text: command });
  await press(page, 'Enter');
  await wait(300);
}

// <count> new workers on the page in front, the first of them focused.
export async function openWorkers(page, count = 1) {
  await keys(page, 'Ctrl+T', ...Array(count).fill('Ctrl+Shift+T'));
  await wait(1500);
  await keys(page, 'Alt+2');
}

// --- CPU and memory from /proc ---------------------------------------------------------------------

const CLOCK_TICKS = 100;
// /proc/<pid>/stat after the command name, which is in parentheses and may hold spaces: state, ppid, ...
function statFields(pid) {
  const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
  return stat.slice(stat.lastIndexOf(')') + 2).split(' ');
}
const cpuTicks = (pid) => { const fields = statFields(pid); return Number(fields[11]) + Number(fields[12]); };

// Private memory is what a process holds alone; summed RSS counts every shared page once per process.
export function privateMemory(pid) {
  try {
    const rollup = readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8');
    const field = (name) => Number(rollup.match(new RegExp(`^${name}:\\s+(\\d+)`, 'm'))?.[1] ?? 0);
    return { privateMB: +((field('Private_Clean') + field('Private_Dirty')) / 1024).toFixed(1), pssMB: +(field('Pss') / 1024).toFixed(1) };
  } catch {
    return { privateMB: 0, pssMB: 0 };
  }
}

// Electron's own processes, named the way app.getAppMetrics names them. Pids and names only: reading
// memory walks each process's page tables, which a CPU window should not pay for.
async function electronPids() {
  const main = await connectMain();
  const metrics = await main.evaluate(`process.mainModule.require('electron').app.getAppMetrics().map((m) => ({ pid: m.pid, type: m.type, service: m.serviceName }))`);
  main.close();
  return metrics.map((metric) => ({ ...metric, name: metric.service || metric.type }));
}

// Everything main has started, grouped: the Agent SDK's claude CLI per page, shells, what runs in them.
function childProcesses(mainPid, skip) {
  const all = readdirSync('/proc').filter((entry) => /^\d+$/.test(entry)).flatMap((pid) => {
    try {
      return [{ pid: Number(pid), parent: Number(statFields(pid)[1]), command: readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0')[0] }];
    } catch { return []; }
  });
  const children = new Map();
  for (const entry of all) children.set(entry.parent, [...(children.get(entry.parent) ?? []), entry]);
  const found = [];
  const walk = (pid) => { for (const child of children.get(pid) ?? []) { if (!skip.has(child.pid)) found.push(child); walk(child.pid); } };
  walk(mainPid);
  const kind = (command) => command.includes('claude-agent-sdk') ? 'agent-sdk claude CLI' : /(^|\/)(zsh|bash|sh)$/.test(command) ? 'shell' : path.basename(command);
  const groups = new Map();
  for (const child of found) {
    const name = kind(child.command);
    const group = groups.get(name) ?? { name, count: 0, privateMB: 0 };
    group.count++; group.privateMB = +(group.privateMB + privateMemory(child.pid).privateMB).toFixed(1);
    groups.set(name, group);
  }
  return [...groups.values()];
}

export async function memory() {
  const electron = (await electronPids()).map((entry) => ({ ...entry, ...privateMemory(entry.pid) }));
  const main = electron.find((entry) => entry.type === 'Browser');
  return { electron, children: childProcesses(main.pid, new Set(electron.map((entry) => entry.pid))) };
}

// Every process of the demo by program, its workers and the runner's agents too, which are no children of
// main: how many, their private memory, and their CPU % over <seconds>.
export async function programs(demo, seconds) {
  const main = await connectMain();
  const mainPid = await main.evaluate('process.pid');
  main.close();
  const pids = [...new Set([mainPid, ...demoProcesses(demo, -1)])];
  const ticks = (pid) => { try { return cpuTicks(pid); } catch { return undefined; } };
  const before = new Map(pids.map((pid) => [pid, ticks(pid)]));
  await wait(seconds * 1000);
  return programTotals([...before].flatMap(([pid, at]) => {
    const after = ticks(pid);
    if (at === undefined || after === undefined) return [];
    try {
      const words = readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0');
      return [{ isMain: pid === mainPid, words, privateMB: privateMemory(pid).privateMB, cpuPercent: 100 * (after - at) / CLOCK_TICKS / seconds }];
    } catch { return []; }
  }));
}

// The folder the demo's pane host listens in: src/main/panes/pane-host-protocol.ts's paneHostSocket.
export const paneHostFolder = (demo) => path.resolve(demo, 'userdata', 'pane-host');

// The demo's pane host, the node process outside Electron that runs the worker panes' ptys
// (docs/panes, panes-decision-1), or nothing when this run has none.
export function paneHostPids(demo) {
  const socketFolder = paneHostFolder(demo);
  return readdirSync('/proc').filter((entry) => /^\d+$/.test(entry)).flatMap((pid) => {
    try {
      const [, entry, socket] = readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0');
      return entry?.endsWith('/pane-host-entry.js') && path.dirname(socket ?? '') === socketFolder ? [{ pid: Number(pid), name: 'pane-host' }] : [];
    } catch { return []; }
  });
}

// CPU % per Electron process over a window, with the renderer's own split of where its time went.
// `others` are processes outside Electron to count beside them, such as the pane host.
export async function cpuWindow(seconds, others = []) {
  const processes = [...(await electronPids()), ...others];
  const page = await connectRenderer();
  await page.send('Performance.enable');
  await page.evaluate(`window.__longTasks = []; window.__longTaskObserver?.disconnect(); window.__longTaskObserver = new PerformanceObserver((list) => { for (const entry of list.getEntries()) window.__longTasks.push(Math.round(entry.duration)); }); window.__longTaskObserver.observe({ type: 'longtask' }); true`);
  const ticksBefore = processes.map((entry) => cpuTicks(entry.pid));
  const before = await rendererMetrics(page);
  await wait(seconds * 1000);
  const ticksAfter = processes.map((entry) => cpuTicks(entry.pid));
  const after = await rendererMetrics(page);
  const longTasks = await page.evaluate('window.__longTasks');
  page.close();
  const share = (name) => +(100 * (after[name] - before[name]) / seconds).toFixed(1);
  return {
    cpuPercent: Object.fromEntries(processes.map((entry, index) => [entry.name, +(100 * (ticksAfter[index] - ticksBefore[index]) / CLOCK_TICKS / seconds).toFixed(1)])),
    renderer: {
      taskPercent: share('TaskDuration'), scriptPercent: share('ScriptDuration'), layoutPercent: share('LayoutDuration'), stylePercent: share('RecalcStyleDuration'),
      layouts: after.LayoutCount - before.LayoutCount, styleRecalculations: after.RecalcStyleCount - before.RecalcStyleCount,
      longTasks: longTasks.length, longestTask: Math.max(0, ...longTasks), heapMB: +(after.JSHeapUsedSize / 1048576).toFixed(1), nodes: after.Nodes,
    },
  };
}

// --- latency ---------------------------------------------------------------------------------------

// Keystroke to the first frame after the focused pane's rows change: the echo's whole trip, renderer to
// main to the pty to the shell and back.
const ECHO_PROBE = `(() => {
  window.__echo = [];
  if (window.__echoInstalled) return true;
  window.__echoInstalled = true;
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'x' && event.key !== 'Backspace') return;
    const start = event.timeStamp;
    const rows = document.activeElement?.closest('.xterm')?.querySelector('.xterm-rows');
    if (!rows) return;
    const observer = new MutationObserver(() => {
      observer.disconnect();
      requestAnimationFrame((frame) => window.__echo.push(Math.round(frame - start)));
    });
    observer.observe(rows, { childList: true, subtree: true, characterData: true });
    setTimeout(() => observer.disconnect(), 2000);
  }, true);
  return true;
})()`;

export async function echoLatency(page, samples = 20) {
  await page.evaluate(ECHO_PROBE);
  for (let index = 0; index < samples; index++) {
    await press(page, index % 2 ? 'Backspace' : 'x');
    await wait(250);
  }
  return spread(await page.evaluate('window.__echo'));
}

// Input to next paint per key press, from the Event Timing API: the handler plus the render up to the
// frame that shows it. Only presses over 16 ms are reported by the browser, so a fast one is "<16".
export async function keyToPaint(page, chords) {
  await page.evaluate(`window.__keyEvents = []; window.__keyObserver?.disconnect(); window.__keyObserver = new PerformanceObserver((list) => { for (const entry of list.getEntries()) if (entry.name === 'keydown') window.__keyEvents.push({ duration: Math.round(entry.duration), handler: Math.round(entry.processingEnd - entry.processingStart) }); }); window.__keyObserver.observe({ type: 'event', durationThreshold: 16 }); true`);
  for (const chord of chords) { await press(page, chord); await wait(400); }
  await wait(500);
  const events = await page.evaluate('window.__keyEvents');
  return { presses: chords.length, over16ms: events.length, ...spread(events.map((event) => event.duration)), inOrder: events.map((event) => event.duration), handler: events.map((event) => event.handler) };
}

// One key that lands on a page, and what the landing cost over the <watchMs> after it, or until its
// frame came if that took longer: `paint` is input to the next frame (Event Timing), null when the browser
// reported none in ENTRY_MS more, as for a frame under 16 ms; `settled` when the page in front last changed,
// `late` the long tasks after the key in milliseconds, and layout, style and script are the renderer's own
// totals. A press with no entry covers <watchMs> alone. The page needs Performance.enable first.
const ENTRY_MS = 3000;
export async function arrival(page, chord, watchMs = 1000) {
  await page.evaluate(`(() => {
    window.__arrival?.stop();
    const seen = { entry: null, changed: 0, late: [] };
    const events = new PerformanceObserver((list) => { for (const entry of list.getEntries()) if (entry.name === 'keydown') seen.entry ??= { start: entry.startTime, paint: entry.duration, handler: entry.processingEnd - entry.processingStart }; });
    events.observe({ type: 'event', durationThreshold: 16 });
    const tasks = new PerformanceObserver((list) => { for (const entry of list.getEntries()) seen.late.push([entry.startTime, entry.duration]); });
    tasks.observe({ type: 'longtask' });
    const changes = new MutationObserver((records) => { if (records.some((record) => record.target.parentElement?.closest('.page:not([hidden])'))) seen.changed = performance.now(); });
    changes.observe(document.getElementById('pages'), { childList: true, subtree: true, characterData: true });
    seen.stop = () => { events.disconnect(); tasks.disconnect(); changes.disconnect(); };
    window.__arrival = seen;
    return true;
  })()`);
  const before = await rendererMetrics(page);
  await press(page, chord);
  await wait(watchMs);
  const framed = () => page.evaluate('window.__arrival.entry !== null');
  const deadline = Date.now() + ENTRY_MS;
  let came = await framed();
  let after = await rendererMetrics(page);
  // Read again only for a frame that came late: a press with no entry must not be charged for the whole wait.
  while (!came && Date.now() < deadline) {
    await wait(50);
    came = await framed();
    if (came) after = await rendererMetrics(page);
  }
  const seen = await page.evaluate('({ ...window.__arrival, stop: undefined })');
  const spent = (name) => Math.round(1000 * (after[name] - before[name]));
  return { ...landing(seen), layout: spent('LayoutDuration'), style: spent('RecalcStyleDuration'), script: spent('ScriptDuration') };
}

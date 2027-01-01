// The measurements of measure.mjs that need a day's worth of projects and agents: stage-day.mjs stages the demo
// they run on. Kept apart from measure.mjs, whose measurements run on the small demo of stage-demo.sh.
/* global process, performance, URL */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { callTotals, spread } from './calculations.mjs';
import { arrival, connectMain, cpuWindow, keys, memory, openWorkers, press, privateMemory, programs, run, saveProfile, wait, withInstance } from './demo-instance.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);

// What a measurement stages for itself in the demo's HOME. Cleared before each one as well as after: a run
// that was interrupted leaves its own behind, and the next would measure that instead.
const appSettings = (demo) => path.join(demo, 'home', '.config', 'dashboard', 'settings.json');
const managerPages = (demo) => path.join(demo, 'home', '.dashboard', 'pages');
const clearStaged = (demo) => { for (const each of [appSettings(demo), managerPages(demo)]) rmSync(each, { recursive: true, force: true }); };

async function onDay(demo, options, measure, stage = () => {}) {
  clearStaged(demo);
  try { stage(); return await withInstance(demo, options, measure); } finally { clearStaged(demo); }
}

// The stand-in model, once it listens. setpriv's parent-death signal ends it however this process does.
async function startModel(port) {
  const model = spawn('setpriv', ['--pdeathsig', 'SIGTERM', process.execPath, path.join(here, 'stand-in-model.mjs'), port], { stdio: ['ignore', 'pipe', 'pipe'] });
  let errors = '';
  model.stderr.on('data', (chunk) => { errors = (errors + chunk).slice(-2000); });
  await new Promise((resolve, reject) => {
    model.stdout.once('data', resolve);
    model.once('error', reject);
    model.once('close', (code) => reject(new Error(`the stand-in model did not start on port ${port} (exit ${code}):\n${errors.trim()}`)));
  });
  return model;
}

// The same with the model the staged sessions talk to up for as long as it runs, on the port stage-day.mjs
// wrote into the demo's settings.
async function onDayWithModel(demo, options, measure, agent = 'claude') {
  const address = JSON.parse(readFileSync(path.join(demo, 'home', '.claude', 'settings.json'), 'utf8')).env.ANTHROPIC_BASE_URL;
  const model = await startModel(new URL(address).port);
  try { return await onDay(demo, options, measure, () => { if (agent === 'opencode') writeOpenCode(demo, address); }); } finally { model.kill(); }
}

// The person's settings that send every worker to OpenCode, and OpenCode's that send it to the stand-in model.
function writeOpenCode(demo, address) {
  const folder = path.join(demo, 'home', '.config', 'opencode');
  for (const each of [folder, path.dirname(appSettings(demo))]) mkdirSync(each, { recursive: true });
  writeFileSync(path.join(folder, 'opencode.json'), JSON.stringify({ autoupdate: false, provider: { stand: { npm: '@ai-sdk/anthropic', name: 'Stand-in', options: { baseURL: `${address}/v1`, apiKey: 'stand-in' }, models: { in: { name: 'Stand-in' } } } } }));
  writeFileSync(appSettings(demo), JSON.stringify({ profiles: { stand: { agent: 'opencode', model: 'stand/in' } }, rules: { worker: 'stand' } }));
}

// <count> agents at work on the page in front, started by the `pane start` a main would use.
async function startAgents(page, count, words = '') {
  await openWorkers(page);
  await run(page, `for i in $(seq ${count}); do node "$DASHBOARD_COMMAND" pane start --name "agent $i" ${words} "work on part $i"; done`);
  await wait(5000);
}

// What main did, counted from inside it: each child process with how long its start held main (its whole
// run, for one started synchronously), each synchronous file call, and every time a 5 ms timer fired over 40 ms late.
const COUNT_WORK = `(() => {
  const load = process.mainModule.require; const programs = load('node:child_process'); const { ChildProcess } = programs; const fs = load('node:fs');
  const work = globalThis.__work = { spawns: [], files: {}, holds: [] };
  const spawn = ChildProcess.prototype.spawn;
  ChildProcess.prototype.spawn = function (options) { const at = performance.now(); const answer = spawn.call(this, options); work.spawns.push([(options.args ?? [options.file]).join(' '), performance.now() - at]); return answer; };
  // The program helper's starts, by what main asks of it: main is held only for the asking. It is known from its first answer.
  const { EventEmitter } = load('node:events'); const emit = EventEmitter.prototype.emit;
  EventEmitter.prototype.emit = function (event, message, ...rest) {
    if (event === 'message' && message?.answer !== undefined && !Object.hasOwn(this, 'postMessage')) {
      const post = this.postMessage;
      this.postMessage = function (request) { const at = performance.now(); post.call(this, request); work.spawns.push([[request.call.file, ...request.call.args].join(' '), performance.now() - at]); };
    }
    return emit.call(this, event, message, ...rest);
  };
  for (const name of ['execFileSync', 'spawnSync', 'execSync']) {
    const own = programs[name];
    programs[name] = function (file, ...values) { const at = performance.now(); try { return own.call(this, file, ...values); } finally { work.spawns.push([[file, ...(Array.isArray(values[0]) ? values[0] : [])].join(' '), performance.now() - at]); } };
  }
  for (const name of ['readFileSync', 'readdirSync', 'statSync', 'existsSync', 'realpathSync', 'writeFileSync', 'renameSync', 'fsyncSync', 'openSync']) {
    const own = fs[name];
    fs[name] = Object.assign(function (...values) { const at = performance.now(); try { return own.apply(this, values); } finally { const entry = work.files[name + ' ' + values[0]] ??= [0, 0]; entry[0]++; entry[1] += performance.now() - at; } }, own);
  }
  let last = performance.now();
  setInterval(() => { const now = performance.now(); if (now - last > 45) work.holds.push(Math.round(now - last - 5)); last = now; }, 5);
  return true;
})()`;
const TAKE_WORK = '(() => { const work = globalThis.__work; const taken = { spawns: work.spawns, files: work.files, holds: work.holds }; work.spawns = []; work.files = {}; work.holds = []; return taken; })()';

// Main's side of a long reply written into alpha's own screen, 600 characters a second in messages of 4,000, and of
// six agents listed over its box, one of which says how far it is every 150 ms. No model is asked.
const WRITE_TO_MAIN = `(() => {
  const { BrowserWindow } = process.mainModule.require('electron');
  const { webContents } = BrowserWindow.getAllWindows()[0];
  const send = (message) => webContents.send('chat:receive', 0, { kind: 'message', message });
  const streamed = (event) => send({ type: 'stream_event', event });
  const text = 'The rows are built **once** and then \`patched\`, so a row that did not change stays.\\n\\n- one row a card\\n- the column last\\n\\n'.repeat(40).slice(0, 4000);
  for (let index = 0; index < 6; index++) send({ type: 'system', subtype: 'task_started', task_id: 'measured-' + index, task_type: 'local_agent', subagent_type: 'reader', description: 'Read part ' + index });
  let at = 0; let written = 0; let steps = 0;
  setInterval(() => {
    if (at === 0) streamed({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
    streamed({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: text.slice(at, at + 12) } });
    at += 12;
    if (at < text.length) return;
    at = 0; written++;
    send({ type: 'assistant', uuid: 'measured-reply-' + written, message: { id: 'measured-' + written, role: 'assistant', content: [{ type: 'text', text }] } });
  }, 20);
  setInterval(() => { steps++; send({ type: 'system', subtype: 'task_progress', task_id: 'measured-' + steps % 6, usage: { total_tokens: 1000 * steps, tool_uses: steps, duration_ms: 150 * steps } }); }, 150);
  return true;
})()`;

// What the window's updates cost, counted from inside it: how long each of a chat log's delayed paints held it
// (each is a timer of 80 ms, PAINT_MS, and the frame it asks for: a build may paint in either), and the strip rows
// put on the page.
const COUNT_UPDATES = `(() => {
  const seen = window.__updates = { paints: [], rowsAdded: 0 };
  const setTimer = window.setTimeout; const askFrame = window.requestAnimationFrame;
  let paint = null;
  const timed = (index, callback, ...values) => { const start = performance.now(); callback(...values); seen.paints[index] += performance.now() - start; };
  window.requestAnimationFrame = (callback) => { const index = paint; return askFrame(index === null ? callback : (at) => timed(index, callback, at)); };
  window.setTimeout = (callback, delay, ...rest) => setTimer(delay !== 80 ? callback : () => {
    paint = seen.paints.push(0) - 1;
    timed(paint, callback, ...rest);
    paint = null;
  }, delay, ...rest);
  new MutationObserver((records) => { for (const { addedNodes } of records) for (const node of addedNodes) if (node.classList?.contains('chat-task')) seen.rowsAdded++; }).observe(document.getElementById('pages'), { childList: true, subtree: true });
  return true;
})()`;
const LOGS_SHOWN = `[...document.querySelectorAll('.page:not([hidden]) .chat-log')].filter((log) => log.clientHeight > 0)`;

export function dayMeasurements(demo, print) {
  const projects = path.join(demo, 'home', 'projects');
  async function takeWork(main, step, seconds) {
    const { spawns, files, holds } = await main.evaluate(TAKE_WORK);
    const calls = Object.entries(files).map(([name, [count, ms]]) => [name, count, ms]);
    print(step, {
      seconds, mainPrivateMB: Math.round(privateMemory(await main.evaluate('process.pid')).privateMB), processes: spawns.length, medianSpawnMs: +(spawns.map(([, ms]) => ms).sort((one, other) => one - other)[spawns.length >> 1] ?? 0).toFixed(1), longestSpawnMs: Math.round(Math.max(0, ...spawns.map(([, ms]) => ms))), spawnHeldMs: Math.round(spawns.reduce((sum, [, ms]) => sum + ms, 0)), fileCalls: calls.reduce((sum, [, count]) => sum + count, 0), fileMs: Math.round(calls.reduce((sum, [,, ms]) => sum + ms, 0)),
      holds: holds.length, longestHold: Math.max(0, ...holds), heldMs: holds.reduce((sum, ms) => sum + ms, 0),
      spawned: callTotals(spawns.map(([name, ms]) => [name, 1, ms]), projects), files: callTotals(calls, projects),
    });
  }

  // <each> cards moved to Ship on alpha and on beta, a worktree each, and the wait until no process was started for
  // a sweep and a half.
  async function shipCards(page, main, each) {
    let commented;
    for (const [chord, project] of [['Ctrl+3', 'beta'], ['Ctrl+2', 'alpha']]) {
      const folder = path.join(projects, project, '.dashboard', 'board', 'cards');
      const ids = readdirSync(folder).map((file) => /^id: *"?([0-9a-f-]{36})/m.exec(readFileSync(path.join(folder, file), 'utf8'))?.[1]).filter(Boolean).slice(0, Number(each));
      commented = ids[0];
      await keys(page, chord); await openWorkers(page);
      await run(page, `for card in ${ids.join(' ')}; do node "$DASHBOARD_BOARD" move $card Ship; done`);
    }
    const started = Date.now();
    for (let quiet = 0; quiet < 3 && Date.now() - started < 30000;) { await wait(1000); quiet = await main.evaluate('(() => { const { spawns } = globalThis.__work; const none = spawns.length === 0; spawns.length = 0; return none; })()') ? quiet + 1 : 0; }
    return { commented, started };
  }

  return {
  // Switching between projects as a day's use does it: every page visited for the first time, then rounds over
  // all of them on their terminals, then on their boards, then each to the manager and back. One line per
  // press, with what the frame cost and when the page stopped changing. The last round is profiled.
  switch: (rounds = '2', chats = 'chat-sessions-long.json', session = 'session-5.json') => onDay(demo, { chats, session, settle: 10000 }, async ({ page }) => {
    const count = JSON.parse(readFileSync(path.join(demo, session), 'utf8')).pages.length;
    const visited = Array.from({ length: Math.min(count, 8) }, (_, index) => `Ctrl+${index + 2}`);
    const others = [...visited.slice(1), visited[0]];
    // A first visit is watched longer: it reads a conversation, a later one only shows what is there.
    const pressed = async (step, chords, watchMs = 500) => { for (const chord of chords) print(step, { chord, ...(await arrival(page, chord, watchMs)) }); };
    await page.send('Performance.enable');
    await pressed('first-visit', others, 1500);
    for (let round = 0; round < Number(rounds); round++) await pressed('terminals', others);
    for (const chord of others) await keys(page, chord, 'Ctrl+B');
    await wait(2000);
    for (let round = 0; round < Number(rounds); round++) await pressed('boards', others);
    await pressed('manager-first', ['Ctrl+1'], 1500);
    for (const chord of visited) await pressed('manager-round', [chord, 'Ctrl+1']);
    await page.send('Profiler.enable'); await page.send('Profiler.start');
    for (const chord of others) { await press(page, chord); await wait(400); }
    await saveProfile(page, demo, 'switch-renderer');
    print('page', { projects: count, nodes: await page.evaluate('document.querySelectorAll("*").length'), entries: await page.evaluate('document.querySelectorAll(".chat-entry").length'), terminals: await page.evaluate('document.querySelectorAll(".xterm").length') });
  }),

  // Arriving on the manager once its boards have gone stale (BOARD_STALE_MS), beside every time main was held
  // meanwhile: a window's frame waits for main, so a hold is a switch that hangs. Profiled into stale-main.
  stale: (rounds = '4') => onDay(demo, { settle: 9000 }, async ({ page }) => {
    const main = await connectMain();
    await main.evaluate(`(() => { globalThis.__holds = []; let last = Date.now(); setInterval(() => { const now = Date.now(); if (now - last > 40) globalThis.__holds.push([last, now - last]); last = now; }, 5); return true; })()`);
    await page.send('Performance.enable'); await main.send('Profiler.enable'); await main.send('Profiler.start');
    for (let round = 0; round < Number(rounds); round++) {
      await press(page, `Ctrl+${2 + round % 8}`); await wait(6000);
      const at = Date.now();
      const cost = await arrival(page, 'Ctrl+1', 2500);
      print('manager-stale', { chord: 'Ctrl+1', ...cost, mainHolds: await main.evaluate(`globalThis.__holds.filter(([start, held]) => start + held > ${at} && start < ${at} + 2500).map(([start, held]) => [start - ${at}, held])`) });
    }
    await saveProfile(main, demo, 'stale-main');
    main.close();
  }),

  // Agents at work: CPU with their page shown, then hidden behind another project, a main and a renderer
  // profile, then switches between projects while they work. With `opencode` for <agent> they are OpenCode's,
  // on the runner and each in its sandbox, instead of Claude's screens.
  day: (agents = '3', agent = 'claude') => onDayWithModel(demo, { settle: 6000 }, async ({ page }) => {
    await page.send('Performance.enable');
    // In a worktree each: a sandbox that only reads hides /tmp, and with it this demo's home.
    await startAgents(page, agents, agent === 'opencode' ? `--worktree agent-${Date.now()}-$i` : '');
    print('working', { screens: await page.evaluate(`[...document.querySelectorAll('.page:not([hidden]) .workers .chat-log')].map((log) => log.childElementCount)`) });
    print('agents-shown', await cpuWindow(8));
    print('programs', await programs(demo, 8));
    await press(page, 'Ctrl+5'); await wait(1500);
    print('agents-hidden', await cpuWindow(8));
    const main = await connectMain();
    await main.send('Profiler.enable'); await main.send('Profiler.start');
    await wait(8000);
    await saveProfile(main, demo, 'day-main');
    main.close();
    for (const chord of ['Ctrl+2', 'Ctrl+5', 'Ctrl+2', 'Ctrl+6', 'Ctrl+1', 'Ctrl+2']) print('switch-while-working', { chord, ...(await arrival(page, chord, 800)) });
  }, agent),

  // Several chats writing at once: <agents> workers beside a main with a long conversation that gets a reply and
  // task progress too. Layout and style are the whole window's, as a read moved out of the paint would only move
  // them; `fromEnd` is how far each log on screen stands from its end, 0 for one that followed it. The window's
  // profile goes into updates-renderer.
  updates: (agents = '4', seconds = '30') => onDayWithModel(demo, { settle: 8000 }, async ({ page }) => {
    await startAgents(page, agents);
    const main = await connectMain();
    await main.evaluate(WRITE_TO_MAIN);
    await wait(3000);
    await page.evaluate(COUNT_UPDATES);
    const { renderer } = await cpuWindow(Number(seconds));
    const { paints, rowsAdded } = await page.evaluate('window.__updates');
    print('updates', { seconds: Number(seconds), paints: { totalMs: Math.round(paints.reduce((sum, ms) => sum + ms, 0)), ...spread(paints.map((ms) => +ms.toFixed(2))) }, rowsAdded, ...renderer, fromEnd: await page.evaluate(`${LOGS_SHOWN}.map((log) => Math.round(log.scrollHeight - log.scrollTop - log.clientHeight))`) });
    await page.send('Profiler.enable'); await page.send('Profiler.start');
    await wait(8000);
    await saveProfile(page, demo, 'updates-renderer');
    main.close();
  }),

  // What main does, counted: idle on a project, on the manager twice, whose first window also
  // measures every worktree's folder, then on a project while agents work there.
  work: (agents = '3', seconds = '11') => onDayWithModel(demo, { settle: 6000 }, async ({ page }) => {
    const main = await connectMain();
    await main.evaluate(COUNT_WORK);
    await wait(Number(seconds) * 1000); await takeWork(main, 'idle-project', seconds);
    await press(page, 'Ctrl+1'); await wait(Number(seconds) * 1000); await takeWork(main, 'manager-first', seconds);
    await wait(Number(seconds) * 1000); await takeWork(main, 'manager', seconds);
    await press(page, 'Ctrl+2'); await wait(500);
    await startAgents(page, agents); await main.evaluate(TAKE_WORK);
    await wait(Number(seconds) * 1000); await takeWork(main, 'agents-working', seconds);
    main.close();
  }),

  // Cards in flight whose agents have ended their turn with no pull request yet: <each> cards moved to Ship on
  // alpha and on beta, a worktree each. What main does once they stand still, what one comment on a card sets
  // off, and switches between two other projects pressed quiet and right after a comment.
  cards: (each = '4', seconds = '11') => onDayWithModel(demo, { settle: 4000 }, async ({ page }) => {
    const main = await connectMain();
    await main.evaluate(COUNT_WORK);
    const { commented, started } = await shipCards(page, main, each);
    print('in-flight', { worktrees: readdirSync(projects).filter((name) => name.endsWith('.worktrees')).flatMap((name) => readdirSync(path.join(projects, name))).length, settledSeconds: Math.round((Date.now() - started) / 1000) });
    await page.send('Performance.enable');
    await main.evaluate(TAKE_WORK);
    await wait(Number(seconds) * 1000); await takeWork(main, 'cards-standing-still', seconds);
    // A comment by a program outside the app, as an agent's is. `$DASHBOARD_BOARD` is set in the pane.
    const comment = (text) => run(page, `node "$DASHBOARD_BOARD" comment ${commented} "${text}"`);
    await main.send('Profiler.enable'); await main.send('Profiler.start');
    await comment('one'); await wait(5000);
    await saveProfile(main, demo, 'comment-main');
    await takeWork(main, 'one-comment', 5);
    for (const chord of ['Ctrl+6', 'Ctrl+7']) print('switch-quiet', { chord, ...(await arrival(page, chord, 700)) });
    await keys(page, 'Ctrl+2', 'Alt+2'); await comment('two');
    for (const chord of ['Ctrl+6', 'Ctrl+7', 'Ctrl+6', 'Ctrl+7']) print('switch-after-comment', { chord, ...(await arrival(page, chord, 350)) });
    main.close();
  }),

  // The programs main starts with cards in flight and the manager on screen, and how long each start holds it.
  // <ballast> MB are held in main first: a start takes longer the bigger main is, and a demo's main is small.
  starts: (each = '4', seconds = '120', ballast = '300') => onDayWithModel(demo, { settle: 4000 }, async ({ page }) => {
    const main = await connectMain();
    await main.evaluate(COUNT_WORK);
    await shipCards(page, main, each);
    await main.evaluate(`(() => { globalThis.__ballast = Buffer.alloc(${Number(ballast)} * 1024 * 1024, 1); return true; })()`);
    await press(page, 'Ctrl+1'); await wait(2000);
    await main.evaluate(TAKE_WORK);
    await wait(Number(seconds) * 1000); await takeWork(main, 'starts', seconds);
    main.close();
  }),

  // A manager page with charts: demo-page.mdoc with <charts> copies of its chart, each with data of its own.
  // Its first draw, which loads vega, then project to page and back.
  pages: (charts = '6') => {
    const folder = managerPages(demo);
    const [before, chart, after] = readFileSync(path.join(here, 'demo-page.mdoc'), 'utf8').split(/(```vega-lite[^]*?```)/);
    const stage = () => {
      mkdirSync(folder, { recursive: true });
      writeFileSync(path.join(folder, 'general.md'), [before, ...Array.from({ length: Number(charts) }, (_, index) => `${chart.replace('"merged": 3', `"merged": ${index + 1}`)}\n\n`), after].join(''));
    };
    return onDay(demo, { settle: 6000 }, async ({ page }) => {
      const heldMB = async () => (await memory()).electron.find((entry) => entry.type === 'Tab')?.privateMB;
      await page.send('Performance.enable');
      // The manager opens on the pages, so the first arrival is the first draw.
      const heldBefore = await heldMB();
      print('page-first', await arrival(page, 'Ctrl+1', 2500));
      print('page', { charts: await page.evaluate(`document.querySelectorAll('.page-chart svg, .page-chart canvas').length`), rendererMB: [heldBefore, await heldMB()] });
      for (let round = 0; round < 3; round++) { await press(page, 'Ctrl+2'); await wait(400); print('page-again', await arrival(page, 'Ctrl+1', 600)); }
      print('page-idle', await cpuWindow(6));
    }, stage);
  },

  // No demo instance: what main pays to read this repository's board from <count> folders with nothing changed,
  // the app's own peekBoard loaded through vite. Every folder is a link to the one board, so nothing is
  // copied; <demo> is where the links go.
  boards: async (...counts) => {
    const { createServer } = await import('vite');
    const root = path.join(here, '..', '..');
    const server = await createServer({ configFile: false, root, logLevel: 'error', server: { middlewareMode: true, hmr: false } });
    const { peekBoard } = await server.ssrLoadModule('/src/main/board/board-store.ts');
    await server.close();
    for (const count of counts.length === 0 ? [1, 4, 8, 9, 12, 16] : counts.map(Number)) {
      const folders = Array.from({ length: count }, () => mkdtempSync(path.join(demo, 'board-')));
      try {
        for (const folder of folders) { symlinkSync(path.join(root, '.dashboard'), path.join(folder, '.dashboard')); peekBoard(folder); }
        const rounds = Array.from({ length: 7 }, () => { const at = performance.now(); for (const folder of folders) peekBoard(folder); return performance.now() - at; }).sort((one, other) => one - other);
        print('boards', { folders: count, cards: peekBoard(folders[0]).columns.reduce((sum, column) => sum + column.cards.length, 0), oneRoundMs: Math.round(rounds[3]), msPerFolder: +(rounds[3] / count).toFixed(1) });
      } finally { for (const folder of folders) rmSync(folder, { recursive: true }); }
    }
  },
  };
}

// The measurements of measure.mjs that need a day's worth of projects and agents: stage-day.mjs stages the demo
// they run on. Kept apart from measure.mjs, whose measurements run on the small demo of stage-demo.sh.
/* global process, URL */
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { arrival, connectMain, cpuWindow, keys, press, run, wait, withInstance } from './demo-instance.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);

// The model the staged sessions talk to, up for as long as `measure` runs. Its port is the one stage-day.mjs
// wrote into the demo's settings.
async function withModel(demo, measure) {
  const settings = JSON.parse(readFileSync(path.join(demo, 'home', '.claude', 'settings.json'), 'utf8'));
  const model = spawn(process.execPath, [path.join(here, 'stand-in-model.mjs'), new URL(settings.env.ANTHROPIC_BASE_URL).port], { stdio: 'ignore' });
  try { return await measure(); } finally { model.kill(); }
}

// <count> agents at work on the page in front, started by the `pane start` a main would use.
async function startAgents(page, count) {
  await keys(page, 'Ctrl+Shift+T'); await wait(1200); await keys(page, 'Alt+2');
  await run(page, `for i in $(seq ${count}); do node "$DASHBOARD_COMMAND" pane start --name "agent $i" "work on part $i"; done`);
  await wait(5000);
}

// What main did, counted from inside it: each child process with how long its start held main, each synchronous
// file call, and every time a 5 ms timer fired over 40 ms late.
const COUNT_WORK = `(() => {
  const load = process.mainModule.require; const { ChildProcess } = load('node:child_process'); const fs = load('node:fs');
  const work = globalThis.__work = { spawns: [], files: {}, holds: [] };
  const spawn = ChildProcess.prototype.spawn;
  ChildProcess.prototype.spawn = function (options) { const at = performance.now(); const answer = spawn.call(this, options); work.spawns.push([(options.args ?? [options.file]).join(' '), performance.now() - at]); return answer; };
  for (const name of ['readFileSync', 'readdirSync', 'statSync', 'existsSync', 'realpathSync', 'writeFileSync', 'renameSync', 'fsyncSync', 'openSync']) {
    const own = fs[name];
    fs[name] = Object.assign(function (...values) { const at = performance.now(); try { return own.apply(this, values); } finally { const entry = work.files[name + ' ' + values[0]] ??= [0, 0]; entry[0]++; entry[1] += performance.now() - at; } }, own);
  }
  let last = performance.now();
  setInterval(() => { const now = performance.now(); if (now - last > 45) work.holds.push(Math.round(now - last - 5)); last = now; }, 5);
  return true;
})()`;
const TAKE_WORK = '(() => { const work = globalThis.__work; const taken = { spawns: work.spawns, files: work.files, holds: work.holds }; work.spawns = []; work.files = {}; work.holds = []; return taken; })()';

export function dayMeasurements(demo, print) {
  // The same work under one name whichever project it was for.
  const shared = (text) => text.replaceAll(path.join(demo, 'home', 'projects'), '*').replace(/\*\/[a-z]+/g, '*').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '<id>').replace(/cards\/.*|archive\/.*/, 'board cards').slice(0, 100);
  function totals(entries) {
    const sums = new Map();
    for (const [name, count, ms] of entries) { const sum = sums.get(shared(name)) ?? [0, 0]; sums.set(shared(name), [sum[0] + count, sum[1] + ms]); }
    return Object.fromEntries([...sums].sort((one, other) => other[1][1] - one[1][1]).slice(0, 10).map(([name, [count, ms]]) => [name, `${count}x ${Math.round(ms)}ms`]));
  }
  async function takeWork(main, step, seconds) {
    const { spawns, files, holds } = await main.evaluate(TAKE_WORK);
    const calls = Object.entries(files).map(([name, [count, ms]]) => [name, count, ms]);
    print(step, {
      seconds, processes: spawns.length, spawnHeldMs: Math.round(spawns.reduce((sum, [, ms]) => sum + ms, 0)), fileCalls: calls.reduce((sum, [, count]) => sum + count, 0), fileMs: Math.round(calls.reduce((sum, [,, ms]) => sum + ms, 0)),
      holds: holds.length, longestHold: Math.max(0, ...holds), heldMs: holds.reduce((sum, ms) => sum + ms, 0),
      spawned: totals(spawns.map(([name, ms]) => [name, 1, ms])), files: totals(calls),
    });
  }

  return {
  // Switching between projects as a day's use does it: every page visited for the first time, then rounds over
  // all of them on their terminals, then on their boards, then each to the manager and back. One line per
  // press, with what the frame cost and when the page stopped changing. The last round is profiled.
  switch: (rounds = '2', chats = 'chat-sessions-long.json', session = 'session-5.json') => withInstance(demo, { chats, session, settle: 10000 }, async ({ page }) => {
    const count = JSON.parse(readFileSync(path.join(demo, session), 'utf8')).pages.length;
    const projects = Array.from({ length: Math.min(count, 8) }, (_, index) => `Ctrl+${index + 2}`);
    const others = [...projects.slice(1), projects[0]];
    // A first visit is watched longer: it reads a conversation, a later one only shows what is there.
    const pressed = async (step, chords, watchMs = 500) => { for (const chord of chords) print(step, { chord, ...(await arrival(page, chord, watchMs)) }); };
    await page.send('Performance.enable');
    await pressed('first-visit', others, 1500);
    for (let round = 0; round < Number(rounds); round++) await pressed('terminals', others);
    for (const chord of others) await keys(page, chord, 'Ctrl+B');
    await wait(2000);
    for (let round = 0; round < Number(rounds); round++) await pressed('boards', others);
    await pressed('manager-first', ['Ctrl+1'], 1500);
    for (const chord of projects) await pressed('manager-round', [chord, 'Ctrl+1']);
    await page.send('Profiler.enable'); await page.send('Profiler.start');
    for (const chord of others) { await press(page, chord); await wait(400); }
    writeFileSync(path.join(demo, 'switch-renderer.cpuprofile'), JSON.stringify((await page.send('Profiler.stop')).profile));
    print('page', { projects: count, nodes: await page.evaluate('document.querySelectorAll("*").length'), entries: await page.evaluate('document.querySelectorAll(".chat-entry").length'), terminals: await page.evaluate('document.querySelectorAll(".xterm").length') });
  }),

  // Agents at work: CPU with their page shown, then hidden behind another project, a main and a renderer
  // profile, then switches between projects while they work.
  day: (agents = '3') => withModel(demo, () => withInstance(demo, { settle: 6000 }, async ({ page }) => {
    await page.send('Performance.enable');
    await startAgents(page, agents);
    print('agents-shown', await cpuWindow(8));
    await press(page, 'Ctrl+5'); await wait(1500);
    print('agents-hidden', await cpuWindow(8));
    const main = await connectMain();
    await main.send('Profiler.enable'); await main.send('Profiler.start');
    await wait(8000);
    writeFileSync(path.join(demo, 'day-main.cpuprofile'), JSON.stringify((await main.send('Profiler.stop')).profile));
    main.close();
    for (const chord of ['Ctrl+2', 'Ctrl+5', 'Ctrl+2', 'Ctrl+6', 'Ctrl+1', 'Ctrl+2']) print('switch-while-working', { chord, ...(await arrival(page, chord, 800)) });
  })),

  // What main does, counted: idle on a project, idle on the manager, then on a project while agents work there.
  work: (agents = '3', seconds = '11') => withModel(demo, () => withInstance(demo, { settle: 6000 }, async ({ page }) => {
    const main = await connectMain();
    await main.evaluate(COUNT_WORK);
    await wait(Number(seconds) * 1000); await takeWork(main, 'idle-project', seconds);
    await press(page, 'Ctrl+1'); await wait(Number(seconds) * 1000); await takeWork(main, 'manager', seconds);
    await press(page, 'Ctrl+2'); await wait(500);
    await startAgents(page, agents); await main.evaluate(TAKE_WORK);
    await wait(Number(seconds) * 1000); await takeWork(main, 'agents-working', seconds);
    main.close();
  })),

  // Cards in flight whose agents have ended their turn with no pull request yet: <each> cards moved to Ship on
  // alpha and on beta, a worktree each. What main does once they stand still, what one comment on a card sets
  // off, and switches between two other projects pressed quiet and right after a comment.
  cards: (each = '4', seconds = '11') => withModel(demo, () => withInstance(demo, { settle: 4000 }, async ({ page }) => {
    const main = await connectMain();
    await main.evaluate(COUNT_WORK);
    let commented;
    for (const [chord, project] of [['Ctrl+3', 'beta'], ['Ctrl+2', 'alpha']]) {
      const folder = path.join(demo, 'home', 'projects', project, '.dashboard', 'board', 'cards');
      const ids = readdirSync(folder).map((file) => /^id: *"?([0-9a-f-]{36})/m.exec(readFileSync(path.join(folder, file), 'utf8'))?.[1]).filter(Boolean).slice(0, Number(each));
      commented = ids[0];
      await keys(page, chord, 'Ctrl+Shift+T'); await wait(1000); await keys(page, 'Alt+2');
      await run(page, `for card in ${ids.join(' ')}; do node "$DASHBOARD_BOARD" move $card Ship; done`);
    }
    // Still when no process was started for a sweep and a half.
    const started = Date.now();
    for (let quiet = 0; quiet < 3 && Date.now() - started < 30000;) { await wait(1000); quiet = await main.evaluate('(() => { const { spawns } = globalThis.__work; const none = spawns.length === 0; spawns.length = 0; return none; })()') ? quiet + 1 : 0; }
    print('in-flight', { worktrees: readdirSync(path.join(demo, 'home', 'projects')).filter((name) => name.endsWith('.worktrees')).flatMap((name) => readdirSync(path.join(demo, 'home', 'projects', name))).length, settledSeconds: Math.round((Date.now() - started) / 1000) });
    await page.send('Performance.enable');
    await main.evaluate(TAKE_WORK);
    await wait(Number(seconds) * 1000); await takeWork(main, 'cards-standing-still', seconds);
    // A comment by a program outside the app, as an agent's is. `$DASHBOARD_BOARD` is set in the pane.
    const comment = (text) => run(page, `node "$DASHBOARD_BOARD" comment ${commented} "${text}"`);
    await main.send('Profiler.enable'); await main.send('Profiler.start');
    await comment('one'); await wait(5000);
    writeFileSync(path.join(demo, 'comment-main.cpuprofile'), JSON.stringify((await main.send('Profiler.stop')).profile));
    await takeWork(main, 'one-comment', 5);
    for (const chord of ['Ctrl+6', 'Ctrl+7']) print('switch-quiet', { chord, ...(await arrival(page, chord, 700)) });
    await keys(page, 'Ctrl+2', 'Alt+2'); await comment('two');
    for (const chord of ['Ctrl+6', 'Ctrl+7', 'Ctrl+6', 'Ctrl+7']) print('switch-after-comment', { chord, ...(await arrival(page, chord, 350)) });
    main.close();
  })),
  };
}

import { app, BrowserWindow, dialog, nativeTheme, net, Notification, shell, utilityProcess } from 'electron';
import path from 'node:path';
// First: a launch that is not going to be the app stops inside it, before any line below runs.
import { whenLaunchedAgain } from './electron/launch-gate';
import { startCore } from './core';
import { openAppWindow, raiseWindow } from './electron/app-window';
import { browserViews } from './electron/browser-views';
import { squirrel } from './electron/squirrel-installer';
import { registerWithIpc } from './electron/window-channels';
import { relaunchDetached } from './update/relaunch';
import { failureReporter } from '../shared/errors/failure';
import { isDark } from '../shared/app/luminance';
import { isSeeThrough, openWindowBackground, windowBackground } from '../shared/settings/settings';

// The desktop app around core.ts: what only Electron has, handed to it, and the app's own events.

let mainWindow: BrowserWindow | undefined;
let madeSeeThrough = false;
let browserTabs: ReturnType<typeof browserViews> | undefined;

// The one place that answers whether there is a window a message can reach. Every sender asks it, so
// there is never a second copy of that question to drift from this one.
function liveWindow(): BrowserWindow | undefined {
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined;
}

// Waits for ready: before it, showErrorBox on Linux only prints to the terminal, so a launch from the icon
// would end without a word (errors-decision-7). exit rather than quit, because quit runs the ordinary
// shutdown over a main process that is half built and has nothing to shut down yet.
let isStopping = false;
function sayAndExit(title: string, detail: string): void {
  if (isStopping) return;
  isStopping = true;
  void app.whenReady().then(() => {
    dialog.showErrorBox(title, detail);
    app.exit(1);
  });
}

// Core's own stop. It throws, so nothing after it in core runs while the box waits; the throw lands in the
// handler below, whose own stop finds this one under way.
function stopLaunch(title: string, detail: string): never {
  sayAndExit(title, detail);
  throw new Error(`${title}: ${detail}`);
}

// Everything a failure costs, and whether the app survives one, is failure.ts's. What is wired here is
// the bar, the box and the exit, and the two handlers that make it the process's last resort. Before
// core starts, because the .env read there is the first thing that carries on past a failure.
const failures = failureReporter({
  say: (message) => {
    // The window, plus the one question only this sender asks: a message sent to a page that has not
    // run its listeners yet lands nowhere at all, so it waits for the page to stop loading instead.
    const window = liveWindow();
    if (!window || window.webContents.isLoading()) return false;
    window.webContents.send('failure:show', message);
    return true;
  },
  stop: sayAndExit,
});
process.on('uncaughtException', (error: unknown) => failures.report(error));
process.on('unhandledRejection', (error: unknown) => failures.report(error));

const core = startCore({
  version: __BUILD_VERSION__,
  packaged: app.isPackaged,
  paths: {
    home: app.getPath('home'), userData: app.getPath('userData'), temporary: app.getPath('temp'),
    app: app.getAppPath(), resources: process.resourcesPath,
  },
  now: Date.now,
  hold: failures.hold,
  stopLaunch,
  window: {
    send: (channel, ...payload) => liveWindow()?.webContents.send(channel, ...payload),
    raise: () => raiseWindow(liveWindow()),
    recolour: (settings) => liveWindow()?.setBackgroundColor(openWindowBackground(settings, madeSeeThrough)),
  },
  notify(title, body, clicked) {
    const notification = new Notification({ title, body });
    notification.on('click', clicked);
    notification.show();
  },
  openLink: (url) => void shell.openExternal(url),
  async chooseFolder() {
    const window = liveWindow();
    if (!window) return null;
    const { canceled, filePaths } = await dialog.showOpenDialog(window, { properties: ['openDirectory'] });
    return canceled ? null : filePaths[0];
  },
  browser: {
    views: (asks, page) => (browserTabs = browserViews({ ...asks, window: liveWindow }, page)),
    fetchFile: (url) => net.fetch(url),
  },
  updates: {
    squirrel,
    // Electron's own relaunch everywhere but Linux, where it leaves sudo refused in every terminal (updates-rule-2).
    relaunch: () => (process.platform === 'linux' ? relaunchDetached() : app.relaunch()),
  },
  startProgramHelper: () => (app.isReady() ? utilityProcess.fork(path.join(__dirname, 'program-helper.js'), [], { serviceName: 'Dashboard programs' }) : null),
  quit: () => app.quit(),
  quitNow() {
    liveWindow()?.destroy();
    app.quit();
  },
});
whenLaunchedAgain(liveWindow, core.launchedAgain);
// After core, which has put every channel in the table by now.
registerWithIpc(core.table, core.remote);

function createWindow(): void {
  const settings = core.settings();
  madeSeeThrough = isSeeThrough(settings);
  mainWindow = openAppWindow({
    background: windowBackground(settings), seeThrough: madeSeeThrough, zoom: settings.zoom,
    beforeQuit: core.beforeQuit, quitCancelled: core.quitCancelled,
    loaded: () => { failures.drain(); },
    shellsDieAtQuit: core.shellsDieAtQuit, editorDiesAtQuit: core.editorDiesAtQuit,
    agentsRunning: core.agentsRunning, stopAgents: core.stopAgents,
    isBrowserTab: (contents) => browserTabs?.owns(contents) ?? false, keys: () => core.settings().keys,
    isDark: () => isDark(core.settings().theme),
  });
  // Last, so a throw anywhere above is still the launch failing rather than a message sent to a window
  // that was never finished.
  failures.windowOpened();
}

// On Linux the desktop answers after `ready`, 50 ms later or 600 on a busy machine, and reads as light until
// then. A light desktop never answers, so there a new user waits this long, once.
const DESKTOP_ANSWER_MS = 1000;
async function isComputerDark(): Promise<boolean> {
  if (process.platform === 'linux' && !nativeTheme.shouldUseDarkColors) {
    await new Promise<void>((resolve) => {
      nativeTheme.once('updated', () => resolve());
      setTimeout(resolve, DESKTOP_ANSWER_MS);
    });
  }
  return nativeTheme.shouldUseDarkColors;
}

app.on('ready', async () => {
  if (isStopping) return;
  app.setAboutPanelOptions({ applicationVersion: __BUILD_VERSION__ });
  if (core.openAs !== null) core.openAs(await isComputerDark());
  createWindow();
  // After the window, since nothing on screen needs it: /create-task with its program, /adopt-docs
  // and the rest, under ~/.claude, refreshed from this build (install-skills.ts).
  core.refreshSkills();
});
app.on('will-quit', core.stop);
app.on('window-all-closed', () => app.quit());

import { app, BrowserWindow, dialog, Menu, shell } from 'electron';
import path from 'node:path';
import { isOpenableLink } from '../../shared/panes/links';
import { frameNavigation, isPdfViewerFrame, viewerKey, windowMayNavigate } from '../app/window-navigation';
import type { Settings } from '../../shared/settings/settings';
import { TITLE_BAR_HEIGHT } from '../../shared/app/theme';
import { quitQuestion } from '../app/quit-question';

// The window and the question its close asks. Main-process wiring, out of main.ts because main had
// reached its 600-line ceiling; nothing here decides anything a test could reach.

export type AppWindowOptions = {
  // The first frame's colour, painted before the renderer has run a line (windowBackground).
  background: string;
  // A window below opacity 1 is made transparent, and the renderer's root paints the theme's background
  // see-through on it (docs/settings). Electron takes this only as it makes the window: the next launch.
  seeThrough: boolean;
  // The window's zoom (settings.zoom), set as the page is made so a launch at 150% never draws at 100%
  // first. The renderer sets it again from then on (applyAppearance).
  zoom: number;
  // What has to happen after Quit is chosen and before the shells die.
  beforeQuit(): Promise<void>;
  // Cancel was chosen: whatever was waiting on this quit (an update's restart) is off.
  quitCancelled(): void;
  // The page has loaded and can be sent a message.
  loaded(): void;
  // Some pane's shell runs in the app this time (no host answered, another Dashboard holds it, or it
  // died) and quitting kills it.
  shellsDieAtQuit(): boolean;
  // The editor's shell runs in the app this time, so the quit stops it rather than keeping it.
  editorDiesAtQuit(): boolean;
  // How many agents in the runner have a turn, and stopping them all: left alone, they finish it.
  agentsRunning(): number;
  stopAgents(): Promise<void>;
  // Whether a contents is a browser tab's (browser-views.ts), the one kind a web page loads in.
  isBrowserTab(contents: Electron.WebContents): boolean;
  // The keys as the settings bind them now.
  keys(): Settings['keys'];
  // Whether the theme is a dark one, as the settings have it now.
  isDark(): boolean;
};

export function openAppWindow(options: AppWindowOptions): BrowserWindow {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' },
    { role: 'editMenu' },
  ]));
  // Every contents the app makes, the window's and any the PDF viewer gets of its own, so neither rule
  // below depends on which of them the viewer's frame lives in.
  app.on('web-contents-created', (_created, contents) => {
    // A key pressed while the PDF viewer has the keyboard stays in the viewer, and the page never hears
    // it. Main sees every key first, so Escape and the Files tab keys are passed on (viewerKey), and
    // the page puts the viewer away (dismissViewerFromFrame in overlay.ts) or acts on the tab key.
    contents.on('before-input-event', (event, input) => {
      if (window.isDestroyed()) return;
      const key = viewerKey(input, options.keys(), {
        isWindowContents: contents === window.webContents, isBrowserTab: options.isBrowserTab(contents),
      });
      if (key === 'dismiss') return window.webContents.send('viewer:dismiss');
      if (key === null) return;
      if (key.cancel) event.preventDefault();
      window.webContents.send('viewer:key', key.forward);
    });
    // The PDF viewer's scrollbars stay white under a dark desktop and a dark page alike: only a
    // color-scheme on each of its own documents turns them.
    contents.on('frame-created', (_event, { frame }) => {
      frame?.on('dom-ready', () => {
        if (!isPdfViewerFrame(frame.url, frame.parent?.url) || !options.isDark()) return;
        // A PDF put away by now has no frame left to style.
        frame.executeJavaScript("document.documentElement.style.colorScheme = 'dark'").catch(() => {});
      });
    });
    // The PDF viewer keeps its own blob and pages, and a link in the PDF opens in the browser rather
    // than inside the overlay or in a bare window of its own. The window's main frame is left to
    // will-navigate below, which keeps it on the app's page. A browser tab keeps its web pages, and
    // its new windows are its own handler's, set after this one.
    contents.on('will-frame-navigate', (event) => {
      const where = frameNavigation(event.url, {
        isMainFrame: event.isMainFrame, isWindowContents: contents === window.webContents, isBrowserTab: options.isBrowserTab(contents),
        fromUrl: event.initiator?.url ?? '',
      });
      if (where === 'allow') return;
      event.preventDefault();
      if (where === 'browser') void shell.openExternal(event.url);
    });
    contents.setWindowOpenHandler(({ url }) => {
      if (isOpenableLink(url)) void shell.openExternal(url);
      return { action: 'deny' };
    });
  });
  const window = new BrowserWindow({
    width: 1400,
    height: 900,
    // Transparent on Linux only under a compositor; without one the desktop does not show through.
    transparent: options.seeThrough,
    backgroundColor: options.background,
    // The renderer draws its own title row, so the window chrome is dark all the way up, the way Ghostty
    // looks. macOS keeps its traffic lights over that row; their frame is 16px tall, so this centres them.
    // Windows and Linux draw no buttons once the title bar is hidden, so they keep the system one.
    // The 13px inset here is what the 80px padding in the `.mac #title` rule of chrome.css clears; move
    // one and the title text either overlaps the lights or floats away from them.
    ...(process.platform === 'darwin' && {
      titleBarStyle: 'hidden' as const,
      trafficLightPosition: { x: 13, y: (TITLE_BAR_HEIGHT - 16) / 2 },
    }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      // Chromium throttles a hidden page's timers, and after five minutes behind another window that
      // is once a minute. Everything this app does on a beat is a renderer timer: the pane refresh, the
      // bell, and the report saying which panes still have an agent working in them. Main's finished
      // worktree sweep is a Node timer and keeps its five seconds, so with throttling on it reads a report a
      // minute old, decides the agent has gone quiet and removes the worktree out from under a push
      // that is still running. Minimise the window while a shipped card is being worked and the commit
      // dies with the folder. A page of terminals is not a page that should stop ticking when it is
      // behind something.
      backgroundThrottling: false,
      // Chromium's built-in PDF viewer, for every page in the window. Only the Claude screen uses it,
      // for a PDF the conversation names. A link in that PDF is the one remote page the window could
      // be asked to show, and the navigation handlers below send it to the browser instead.
      plugins: true,
      zoomFactor: options.zoom,
    },
  });
  // True while the quit question is on screen. Every close is stopped, so without it holding Cmd+Q
  // stacks a question per keypress and you answer the same one five times.
  let askingToQuit = false;
  // Closing the window stops every Claude screen. The worker panes' shells and the editor are the pane
  // host's and go on running for the next launch (panes-decision-1); one the app runs itself this time
  // (no host, another Dashboard holds it, or it died) is killed, and the question says so, the editor's
  // included. Cancel is the default button, so Enter and Escape both mean "I hit that by accident".
  // Asked without blocking: showMessageBoxSync stops the whole main process, so anything already
  // waiting there — a folder panel, a board write — can never finish while the question is up. The
  // close is stopped every time; destroy() is what actually goes, and it raises no close to answer.
  window.on('close', (event) => {
    event.preventDefault();
    if (askingToQuit) return;
    askingToQuit = true;
    // Anything but Quit forgets an armed update, a dialog that failed included: left armed, the next
    // quit the person confirms would install it and open the app again (updates-rule-1).
    let confirmed = false;
    const { answers, detail } = quitQuestion({ shellsDie: options.shellsDieAtQuit(), editorDies: options.editorDiesAtQuit(), agentsRunning: options.agentsRunning() });
    void dialog.showMessageBox(window, {
      type: 'question',
      buttons: answers.map(({ label }) => label),
      defaultId: 0,
      cancelId: 0,
      message: 'Quit Dashboard?',
      detail,
    }).then(async ({ response }) => {
      const does = answers[response]?.does ?? 'stay';
      if (does === 'stay') return;
      confirmed = true;
      if (does === 'stop-agents') await options.stopAgents();
      await options.beforeQuit();
      window.destroy();
    }).finally(() => {
      if (!confirmed) options.quitCancelled();
      // Reset on the rejection path too. Leave it true after a failed dialog and every later close
      // is cancelled before it asks anything: the window can only be shut by Force Quit, which is
      // the one exit that kills the shells without asking.
      askingToQuit = false;
    });
  });
  // What went wrong before there was a bar to say it on. After the load, not before: a message sent to
  // a page that has not run its listeners yet lands nowhere. At did-finish-load itself isLoading() is
  // still true, and the bar's sender refuses while it is, so what was held would be dropped; the stop
  // follows it. Not every stop, since a PDF opened in a frame ends in one too.
  window.webContents.on('did-finish-load', () => window.webContents.once('did-stop-loading', () => options.loaded()));
  // The window never leaves the app's own page. A stray link followed in it would replace every page
  // and pane on screen, with no way back, and hand the preload's bridge to whatever site it named.
  // windowMayNavigate says why the dev server's own reload is the one exception.
  window.webContents.on('will-navigate', (event) => {
    if (!windowMayNavigate(event.url, MAIN_WINDOW_VITE_DEV_SERVER_URL)) event.preventDefault();
  });
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    window.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`));
  }
  return window;
}

// The window to the front, for a notification click, `dashboard project focus` and a banner that named
// no pane. macOS activates the app for a click but leaves a minimized window in the Dock, and on
// Windows and Linux nothing activates it at all, so ask for the window every time. show() is the
// hidden-to-shown transition; coming back from the Dock is restore()'s, so both are needed.
export function raiseWindow(window: BrowserWindow | undefined): void {
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

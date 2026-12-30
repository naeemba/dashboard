import { isPdfPath } from '../chat/chat-pdf';

// A project's browser as main holds it and the screen draws it: its tabs in order and the one on
// screen. Main owns it (src/main/electron/browser-views.ts) and pushes it on every change; the screen
// never keeps a copy of its own to go stale.

// Who a tab answers to: you, or the pane id of the agent that opened or claimed it through the
// `dashboard browser` command (docs/browser/README.md).
export type TabHolder = 'user' | string;

// `takenFrom` is every pane you took the tab back from with the revoke key, so each one's next call on
// it is refused saying so, and its claim of it too, until that pane itself is let go.
// `canGoBack` and `canGoForward` are the tab's history, written on each navigation, for the screen's
// back and forward buttons; a tab that has not navigated yet has neither.
export type BrowserTab = {
  id: number; url: string; title: string; holder: TabHolder; takenFrom?: readonly string[];
  canGoBack?: boolean; canGoForward?: boolean;
};

export type BrowserState = { tabs: BrowserTab[]; active: number | null };

export const NO_TABS: BrowserState = { tabs: [], active: null };

// The files on this disk a tab shows (local-files.ts in main); the Claude screen's link menu offers the
// browser for these alone.
export const PAGE_FILE = /\.html?$/i;
export const IMAGE_FILE = /\.(png|jpe?g|gif|webp|avif|svg|bmp|ico)$/i;
export const opensInBrowser = (file: string): boolean => PAGE_FILE.test(file) || IMAGE_FILE.test(file) || isPdfPath(file);

// Where on the window the tab on screen is drawn, in the window's own pixels.
export type BrowserBounds = { x: number; y: number; width: number; height: number };

// The project whose tab on screen is drawn, and where.
export type BrowserPlacement = { projectPath: string; bounds: BrowserBounds };

export type BrowserStep = 'back' | 'forward' | 'reload';

// A viewport an agent asked a tab to be, to check a layout at a phone's width.
export type ViewportSize = { width: number; height: number };

// The browser actions the screen reaches, each its `browser:<verb>` channel.
export const BROWSER_VERBS = ['open', 'close', 'switch', 'navigate', 'step', 'show', 'hide', 'focus', 'reset', 'revoke'] as const;
export type BrowserVerb = typeof BROWSER_VERBS[number];

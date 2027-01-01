import { isOpenableLink } from '../../shared/panes/links';
import { isBrowsable } from '../browser/address';
import { sameGrant } from '../browser/local-files';
import { keyInput, type PageKey } from '../browser/browser-keys';
import type { KeyInput } from '../../shared/keys/binding';
import { mapShortcut } from '../../shared/keys/lookup';
import type { Settings } from '../../shared/settings/settings';

// Where the app window and its PDF viewer may go, and what a key pressed in the viewer does.

// Where a frame navigation inside the window goes. The PDF viewer keeps its own blob and its own
// extension pages; a page link leaves for the browser, where every other link on the screen goes;
// anything else is dropped. Widen 'allow' and a link in a PDF loads a remote site inside the overlay.
// The window's main frame is not this rule's: will-navigate holds it. Electron raises this event for
// that frame's load too, and judged here the dev server's http page went to the browser and the
// window stopped half loaded, its script never run: `pnpm start` showed an empty window on Windows.
// Only the window's main frame: a viewer in a contents of its own has a main frame too, and nothing
// but this rule holds it.
// A browser tab's contents (browser-views.ts) is the one place a web page loads: any of its frames may
// go to a web page, and nowhere else but a file's grant when a frame on that grant sent it there
// (local-files.ts), so a file's page follows its links and loads its frames beside it while a web
// page, or a web frame inside the file's page, reaches none.
// Asked by the contents, never by the URL, so a PDF's link still leaves for the browser rather than
// loading in the overlay.
export function frameNavigation(
  url: string, frame: { isMainFrame: boolean; isWindowContents: boolean; isBrowserTab: boolean; fromUrl: string },
): 'allow' | 'browser' | 'refuse' {
  if (frame.isMainFrame && frame.isWindowContents) return 'allow';
  if (frame.isBrowserTab && (isBrowsable(url) || sameGrant(url, frame.fromUrl))) return 'allow';
  if (/^(blob|chrome-extension):/.test(url)) return 'allow';
  return isOpenableLink(url) ? 'browser' : 'refuse';
}

const PDF_VIEWER = 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/';

// Whether a frame is one of the two Chromium's PDF viewer scrolls: its own page, with the thumbnails,
// and the one inside it with the PDF's pages, whose address is the PDF's, so only its parent tells it
// from a web page's frame.
export function isPdfViewerFrame(url: string, parentUrl: string | undefined): boolean {
  return url.startsWith(PDF_VIEWER) || (parentUrl?.startsWith(PDF_VIEWER) ?? false);
}

// Whether the window's own frame may go to `url`. Never in a packaged app: a stray link followed there
// would replace every page and pane on screen. Under `pnpm start` the dev server's client reloads the
// page itself, once at launch when it has bundled dependencies and again after an edit; refused, the
// window kept the load it had cut short, its script never run, and showed an empty screen on Windows.
// Only the dev server's own origin gets through, so a link still cannot take the window anywhere.
export function windowMayNavigate(url: string, devServerUrl: string | undefined): boolean {
  if (!devServerUrl) return false;
  const origin = URL.parse(devServerUrl)?.origin;
  return origin !== undefined && URL.parse(url)?.origin === origin;
}

// The key that puts the viewer away: a bare Escape going down. Shift+Escape and the key coming back
// up stay with whatever has the keyboard.
export function dismissesViewer(input: {
  type: string; key: string; shift: boolean; control: boolean; alt: boolean; meta: boolean;
}): boolean {
  return input.type === 'keyDown' && input.key === 'Escape'
    && !(input.shift || input.control || input.alt || input.meta);
}

// What a key pressed in any contents of the window does for the PDF viewer: Escape puts it away, and a
// Files tab key goes to the page, which acts on it only while a tab's PDF has the keyboard
// (tabFrameHasKeyboard in overlay.ts). Forwarded from the window's own contents too, since the
// viewer's frame may live there and a key pressed in a frame never reaches the page's keydown; only a
// contents of the viewer's own cancels it, as there the page heard nothing. Only the tab keys: any
// other key taken off the frame would be lost to the viewer, which hears Ctrl+F and the rest as its own.
// A browser tab's keys are leavingKey's.
export function viewerKey(
  input: PageKey, keys: Settings['keys'], contents: { isWindowContents: boolean; isBrowserTab: boolean },
): 'dismiss' | { forward: KeyInput; cancel: boolean } | null {
  if (dismissesViewer(input)) return 'dismiss';
  if (input.type !== 'keyDown' || contents.isBrowserTab) return null;
  const key = keyInput(input);
  const screen = { keys, mode: 'files', onManagerPage: false, project: null, chatFocused: false, mainFocused: false, agentLacks: null, inkShowing: false, panelFocused: false, diffFocused: false, boxTyping: false } as const;
  if (mapShortcut(key, screen)?.kind !== 'files') return null;
  return { forward: key, cancel: !contents.isWindowContents };
}

import { isRecord } from '../../shared/app/is-record';
import { failureText } from '../../shared/errors/failure';
import { proxyFailureTitle, type BrowserProxy } from '../../shared/browser/proxy';

// A tab's page once it has stopped loading, for a read that would otherwise read the page before it:
// a full screenshot measured a loading page at one screen tall and drew it once loaded, one screen of
// it. Given up on at `waitMs`, so a page that never stops (a stream, a hung request) is read as it is,
// and at the tab's close.

// The few members of Electron's WebContents this reads, so it is tested without Electron.
export type LoadingContents = {
  isDestroyed(): boolean;
  isLoading(): boolean;
  on(event: 'did-stop-loading' | 'destroyed', listener: () => void): unknown;
  off(event: 'did-stop-loading' | 'destroyed', listener: () => void): unknown;
};

export async function pageLoaded(contents: LoadingContents | undefined, waitMs: number): Promise<void> {
  if (contents === undefined || contents.isDestroyed() || !contents.isLoading()) return;
  await new Promise<void>((settle) => {
    const done = (): void => {
      clearTimeout(timer);
      contents.off('did-stop-loading', done);
      contents.off('destroyed', done);
      settle();
    };
    const timer = setTimeout(done, waitMs);
    contents.on('did-stop-loading', done);
    contents.on('destroyed', done);
  });
}

// A load an action began (browser open or go) that failed: the address, and Chromium's reason.
export type LoadFailure = { url: string; reason: string };

// What Electron's loadURL rejected with, as a load failure, or null for no failure. Its error's `code` is
// Chromium's name for it (ERR_CONNECTION_REFUSED), said as words; ERR_ABORTED is a load another
// replaced, the page sending itself on as a sign-in does, not a failure. A proxy that did not answer
// is said as the tab's title says it.
export function loadFailure(url: string, error: unknown, proxy: BrowserProxy | null): LoadFailure | null {
  const code = isRecord(error) && typeof error.code === 'string' ? error.code : failureText(error);
  if (code === 'ERR_ABORTED') return null;
  const proxied = isRecord(error) && typeof error.errno === 'number' ? proxyFailureTitle(error.errno, proxy) : null;
  if (proxied !== null) return { url, reason: proxied };
  const named = /^ERR_[A-Z0-9_]+$/.test(code);
  return { url, reason: named ? code.slice('ERR_'.length).replaceAll('_', ' ').toLowerCase() : code };
}

export const failedText = (id: number, failure: LoadFailure): string => `tab ${id} failed to load ${failure.url}: ${failure.reason}`;

// What a tab shows, for a wait that ran out on it: the failed load while the tab is still at that
// address, else its address and title.
export function showingText(id: number, tab: { url: string; title: string }, failure: LoadFailure | null): string {
  if (failure !== null && tab.url === failure.url) return failedText(id, failure);
  return `tab ${id} shows ${tab.url}${tab.title === '' ? '' : `, titled "${tab.title}"`}`;
}

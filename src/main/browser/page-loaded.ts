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

// Whether diffs are drawn split, old and new side by side, or unified in one column (drawer-decision-15). One
// choice for the window, kept in its storage across a restart as the panel's width is.
const KEY = 'diff-split';

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

export function layoutStore(storage: () => Storage) {
  let split: boolean | null = null;
  const listeners = new Set<() => void>();
  const isSplit = (): boolean => (split ??= storage().getItem(KEY) === 'true');
  return {
    isSplit,
    toggle(): void {
      split = !isSplit();
      storage().setItem(KEY, String(split));
      for (const listener of listeners) listener();
    },
    // Told after every change; answers with the way to stop.
    onChange(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const diffLayout = layoutStore(() => window.localStorage);

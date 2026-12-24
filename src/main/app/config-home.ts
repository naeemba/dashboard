import path from 'node:path';

// The XDG config base every folder of ours under it starts from: XDG_CONFIG_HOME, or ~/.config when it
// is unset or empty. With cacheHome below, the one place src/main reads either XDG base, so
// settings.json, the packaged .env, the systemd units and Electron's userData agree on where that base
// is. A systemd path is POSIX on every host, so its caller passes path.posix.join.
export function configHome(
  environment: Readonly<Record<string, string | undefined>>,
  home: string,
  join: (...parts: string[]) => string = path.join,
): string {
  return environment.XDG_CONFIG_HOME || join(home, '.config');
}

// The XDG cache base, read the same way: XDG_CACHE_HOME, or ~/.cache.
export function cacheHome(environment: Readonly<Record<string, string | undefined>>, home: string): string {
  return environment.XDG_CACHE_HOME || path.join(home, '.cache');
}

// What moves a program's cache base to a folder of its own.
export function cacheHomeAt(folder: string): Record<string, string> {
  return { XDG_CACHE_HOME: folder };
}

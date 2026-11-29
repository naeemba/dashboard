import path from 'node:path';

// The XDG config base every folder of ours under it starts from: XDG_CONFIG_HOME, or ~/.config when it
// is unset or empty. The one place src/main reads either, so settings.json, the packaged .env, the
// systemd units and Electron's userData agree on where that base is. A systemd path is POSIX on every
// host, so its caller passes path.posix.join.
export function configHome(
  environment: Readonly<Record<string, string | undefined>>,
  home: string,
  join: (...parts: string[]) => string = path.join,
): string {
  return environment.XDG_CONFIG_HOME || join(home, '.config');
}

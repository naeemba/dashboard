import { programOnPath } from '../app/node-on-path';
import { NO_SANDBOX_ON_WINDOWS } from './sandbox-request';

// Why this machine has no sandbox, as far as that shows without starting one, or null. A Linux that has
// the programs and still allows none is found by the start itself.
export function missingSandbox(platform: NodeJS.Platform, searchPath: string): string | null {
  if (platform === 'win32') return NO_SANDBOX_ON_WINDOWS;
  if (platform !== 'linux') return null;
  const missing = ['bwrap', 'socat', 'rg'].filter((name) => programOnPath(searchPath, name) === undefined);
  return missing.length === 0 ? null : `The sandbox cannot start: ${missing.join(', ')} not installed.`;
}

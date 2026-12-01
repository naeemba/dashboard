import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { leftoverTemporaryEntries } from './vitest.temporary-folder-leftovers';

// The whole run gets a temporary folder of its own: TMPDIR (TEMP and TMP on Windows) is pointed at it
// before any test file starts, so every os.tmpdir() — in a test, in the code it tests, in a git or node
// it spawns — lands inside it. At the end the run fails naming whatever was left there, then the folder
// goes either way, so a leak fails the run instead of filling /tmp. Nothing is put back: the process
// running this teardown is about to exit.
// Off Windows the folder is made in /var/tmp, not os.tmpdir(): that is a dashboard pane's own folder
// (~/.cache/dashboard/tmp/<8>/<10>-<n>) or a mac's /var/folders/xx/<30 characters>/T/, and this level
// under either pushes the suite's Unix sockets (session.sock, screens-1.sock) past the sun_path limit,
// 108 bytes on Linux and 104 on a mac, so they refuse to listen with EINVAL. /var/tmp is short whatever
// the home is, and on disk where /tmp is often a tmpfs (command-decision-15). Windows sockets are pipes.
export const runParent = (platform: NodeJS.Platform, temporary: string): string => (platform === 'win32' ? temporary : '/var/tmp');

export default function setup(): () => void {
  const folder = mkdtempSync(join(runParent(process.platform, tmpdir()), 'vitest-'));
  for (const name of ['TMPDIR', 'TEMP', 'TMP']) process.env[name] = folder;
  // Ctrl-C or a cancelled job ends vitest with process.exit(), skipping the teardown below; /var/tmp is
  // on disk, so without this the interrupted run's folder would stay there for weeks. Only SIGKILL leaks.
  const remove = () => rmSync(folder, { recursive: true, force: true });
  process.once('exit', remove);
  return () => {
    process.off('exit', remove);
    const leftovers = leftoverTemporaryEntries(readdirSync(folder));
    remove();
    if (leftovers.length > 0) {
      throw new Error(`The run left temporary folders behind: ${leftovers.join(', ')}. A test's own folder comes from temporaryFolder() in src/main/testing/temporary-folder.ts; one the code under test made and never removed is a bug in that code, and would stay in a user's /tmp too.`);
    }
  };
}

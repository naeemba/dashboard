import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { open, type FileHandle } from 'node:fs/promises';
import path from 'node:path';
import type { ReadableStream } from 'node:stream/web';
import { promisify } from 'node:util';
import type { ReleaseAsset } from '../../shared/app/update';

// The disk and network half of the Linux and macOS update: the zip down into the user data folder, its
// size checked, unpacked beside the install, and swapped in the way scripts/rebuild.sh swaps. Windows is
// Squirrel's (update-actions.ts). release.ts holds every decision this carries out.
//
// Anything that reads or deletes an app.asar is a child process, as rebuild.sh does it: inside Electron,
// node's fs treats app.asar as a folder, so a read of it gets the archive's listing and a recursive rm
// walks into it and fails.

const run = promisify(execFile);

function remove(folder: string): Promise<unknown> {
  return run('rm', ['-rf', folder]);
}

// What a download is kept as until it is unpacked. The name carries the version and this the size, so a
// file put up again at another size never carries on from the old one's bytes.
const partialName = (asset: ReleaseAsset): string => `${asset.size}-${asset.name}`;

const sizeOf = (file: string): number => statSync(file, { throwIfNoEntry: false })?.size ?? 0;

// The rest of the asset onto the end of `file`, or all of it from the start when the answer is not that
// rest: the server ignored the Range (200), or its file is another size than GitHub listed (206 with
// another total, or 416).
async function fetchInto(asset: ReleaseAsset, file: string, progress: (received: number) => void): Promise<void> {
  const from = sizeOf(file);
  let response = await fetch(asset.url, from > 0 ? { headers: { range: `bytes=${from}-` } } : {});
  const resumes = response.status === 206 && response.headers.get('content-range') === `bytes ${from}-${asset.size - 1}/${asset.size}`;
  if (!resumes && (response.status === 206 || response.status === 416)) {
    await response.body?.cancel();
    response = await fetch(asset.url);
  }
  if (!response.ok || response.body === null) throw new Error(`GitHub answered ${response.status} for ${asset.name}`);
  // A proxy's page, or a file changed since GitHub listed it, is refused before it replaces what is held.
  const length = response.headers.get('content-length');
  if (!resumes && length !== null && !response.headers.has('content-encoding') && Number(length) !== asset.size) {
    await response.body.cancel();
    throw new Error(`${asset.name} was answered with ${length} bytes, not the ${asset.size} GitHub lists`);
  }
  // Opened with the first bytes in hand: fetch throws away what nobody has read yet when the connection
  // drops, so a drop while a busy disk opens the file would look like a try that brought nothing.
  let handle: FileHandle | undefined;
  let received = resumes ? from : 0;
  try {
    for await (const chunk of response.body as ReadableStream<Uint8Array>) {
      if (handle === undefined) {
        handle = await open(file, resumes ? 'a' : 'w');
        // Not a repeat of the one below: a start over is measured from this zero.
        progress(received);
      }
      await handle.appendFile(chunk);
      received += chunk.length;
      progress(received);
    }
  } finally {
    await handle?.close();
  }
}

// Into `folder`, carrying on from what an earlier try left there, and every other file in it deleted:
// a partial download of another version. A connection that drops is asked again for the rest as long as
// each try brings more; the one that brings nothing fails, and what came down stays for the next Update.
// A try made to start over is measured from zero, once: a server that never resumes and always drops at
// the same point would otherwise be asked forever.
// A full disk gets its room back instead: the app's own writes fail while the partial file holds it.
// A download that ends at another size than the asset's is thrown away rather than unpacked.
export async function download(asset: ReleaseAsset, folder: string, progress: (received: number) => void): Promise<string> {
  mkdirSync(folder, { recursive: true });
  const partial = partialName(asset);
  const file = path.join(folder, partial);
  for (const entry of readdirSync(folder)) {
    if (entry !== partial || sizeOf(file) > asset.size) rmSync(path.join(folder, entry), { recursive: true, force: true });
  }
  let held = sizeOf(file);
  // Before GitHub answers, or with nothing left to fetch: a quit from here on keeps the file.
  progress(held);
  let done = held === asset.size;
  let startedOver = false;
  while (!done) {
    let began = held;
    try {
      await fetchInto(asset, file, (received) => {
        began = Math.min(began, received);
        progress(received);
      });
      done = true;
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException).code === 'ENOSPC') {
        rmSync(file, { force: true });
        throw error;
      }
      const size = sizeOf(file);
      if (size <= (startedOver ? held : began)) throw error;
      startedOver ||= began < held;
      held = size;
      // Dropped between the last byte and the end of the answer: there is no rest to ask for.
      done = size === asset.size;
    }
  }
  const size = sizeOf(file);
  if (size !== asset.size) {
    rmSync(file, { force: true });
    throw new Error(`${asset.name} came down as ${size} bytes, not the ${asset.size} GitHub lists`);
  }
  return file;
}

// The zip unpacked into `staging`, emptied first, and the one folder it holds: Dashboard-linux-x64 or
// Dashboard.app. unzip keeps Linux's modes; ditto is how a mac unpacks a bundle whole.
export async function unpack(zip: string, staging: string, platform: NodeJS.Platform): Promise<string> {
  await remove(staging);
  mkdirSync(staging, { recursive: true });
  if (platform === 'darwin') {
    // ditto unpacks a zip whose checksums do not match and says nothing; a resumed file may be one.
    await run('unzip', ['-tq', zip]);
    await run('ditto', ['-x', '-k', zip, staging]);
  } else await run('unzip', ['-q', zip, '-d', staging]);
  const entries = readdirSync(staging);
  if (entries.length !== 1) throw new Error(`${path.basename(zip)} held ${entries.length} entries, not one app`);
  const app = path.join(staging, entries[0]);
  // The release's zip stores its files writable by every account (v2.44.0's Dashboard is 0777), and
  // unzip keeps the stored mode: left alone, anyone on the machine could rewrite the app you run.
  await run('chmod', ['-R', 'go-w', app]);
  return app;
}

function appArchive(appFolder: string, platform: NodeJS.Platform): string {
  return path.join(appFolder, platform === 'darwin' ? 'Contents/Resources' : 'resources', 'app.asar');
}

// The stamp rebuild.sh checks, as a release has it: `<version>+` in app.asar, which keeps main.cjs as
// plain text (vite.build-version.ts). A folder that does not carry it never replaces the install.
export function carriesVersion(appFolder: string, version: string, platform: NodeJS.Platform): Promise<boolean> {
  return run('grep', ['-a', '-q', '-F', `${version}+`, appArchive(appFolder, platform)]).then(() => true, () => false);
}

// What the swap checks before it touches the install, and the restart before it asks to quit.
export async function verifyStaged(app: string, installed: string, version: string, platform: NodeJS.Platform): Promise<void> {
  if (!(await carriesVersion(app, version, platform))) {
    throw new Error(`the staged app does not carry v${version}; ${installed} is unchanged`);
  }
}

// Renamed in, never written over: a running copy pages its code in lazily, and rewriting those bytes
// underneath it kills it. After the rename the old build is only unlinked, so the running app keeps its
// own files until it restarts. A second rename that fails puts the first one back, so the next launch
// still has an app. `staging` goes with the swap, whatever it still held.
export async function swapInto(app: string, installed: string, staging: string, version: string, platform: NodeJS.Platform): Promise<void> {
  await verifyStaged(app, installed, version, platform);
  const previous = path.join(path.dirname(installed), `.${path.basename(installed)}.previous`);
  await remove(previous);
  if (existsSync(installed)) renameSync(installed, previous);
  try {
    renameSync(app, installed);
  } catch (error: unknown) {
    if (existsSync(previous)) renameSync(previous, installed);
    throw error;
  }
  await Promise.all([remove(previous), remove(staging)]);
}

// A zip fetched by the app carries no quarantine flag, but one copied in by hand might; Gatekeeper asks
// about a flagged bundle on every launch. Failing to clear it is not a failed update.
export async function clearQuarantine(bundle: string): Promise<void> {
  await run('xattr', ['-dr', 'com.apple.quarantine', bundle]).catch(() => undefined);
}

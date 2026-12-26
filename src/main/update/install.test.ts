import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { until } from '../../shared/testing/until';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsSuite } from '../testing/windows-skips';
import { download, swapInto, unpack } from './install';

// Lets one test make the rename of the staged app fail the way EXDEV does; every other rename is real.
const renames = vi.hoisted(() => ({ failing: '' }));
vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  return {
    ...actual,
    renameSync: (...parameters: Parameters<typeof actual.renameSync>) => {
      if (renames.failing !== '' && parameters[0] === renames.failing) throw new Error('EXDEV: cross-device link not permitted');
      return actual.renameSync(...parameters);
    },
  };
});

// Lets one test make the disk full: every write of a downloaded chunk fails. Another makes it slow: a
// file opens only once `ready` settles.
const disk = vi.hoisted(() => ({ full: false, ready: undefined as Promise<unknown> | undefined }));
vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    open: async (...parameters: Parameters<typeof actual.open>) => {
      await disk.ready;
      const handle = await actual.open(...parameters);
      if (disk.full) handle.appendFile = () => Promise.reject(Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' }));
      return handle;
    },
  };
});

// The Linux download, unpack and swap against throwaway folders standing in for ~/.local/opt.
const servers: Server[] = [];
afterEach(() => {
  renames.failing = '';
  disk.full = false;
  disk.ready = undefined;
  for (const server of servers.splice(0)) server.close();
});

function scratch(): string {
  return temporaryFolder('update-install-');
}

const NAME = 'Dashboard-linux-x64-2.45.0.zip';
const BODY = Buffer.from(Array.from({ length: 64 }, (_, index) => index));

type Served = { url: string; ranges: (string | undefined)[]; drops: () => number };

// A release's download as GitHub serves it: a Range is answered 206 from its first byte. Each request
// takes the next of `sends`, how many bytes go out before the connection drops; past the list, all of
// them do. `ranged: false` is a server that answers every request 200 from the start, `gzipped` a proxy
// that compresses the file on its way.
async function serving({ body = BODY, sends = [], ranged = true, sized = true, gzipped = false, status }: { body?: Buffer; sends?: number[]; ranged?: boolean; sized?: boolean; gzipped?: boolean; status?: number } = {}): Promise<Served> {
  const ranges: (string | undefined)[] = [];
  let drops = 0;
  const server = createServer((request, response) => {
    ranges.push(request.headers.range);
    if (status !== undefined) return void response.writeHead(status).end();
    if (gzipped) {
      const packed = gzipSync(body);
      return void response.writeHead(200, { 'content-encoding': 'gzip', 'content-length': packed.length }).end(packed);
    }
    const from = ranged ? Number(/^bytes=(\d+)-$/.exec(request.headers.range ?? '')?.[1] ?? 0) : 0;
    if (from >= body.length) return void response.writeHead(416, { 'content-range': `bytes */${body.length}` }).end();
    const rest = body.subarray(from);
    response.writeHead(from > 0 ? 206 : 200, {
      ...(sized && { 'content-length': rest.length }), ...(from > 0 && { 'content-range': `bytes ${from}-${body.length - 1}/${body.length}` }),
    });
    const sent = sends[ranges.length - 1];
    if (sent === undefined) return void response.end(rest);
    // Dropped only once the first bytes are out, so fetch answers and the body is what fails.
    response.socket?.once('close', () => { drops += 1; });
    response.flushHeaders();
    response.write(rest.subarray(0, sent), () => setTimeout(() => response.socket?.destroy(), 20));
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/${NAME}`, ranges, drops: () => drops };
}

describe('download', () => {
  const PARTIAL = `64-${NAME}`;

  // A folder that already holds `files`, and a download into it.
  function into(served: Served, files: Record<string, Buffer> = {}) {
    const folder = scratch();
    for (const [name, bytes] of Object.entries(files)) writeFileSync(path.join(folder, name), bytes);
    const progress = vi.fn();
    return { folder, progress, fetched: () => download({ name: NAME, size: 64, url: served.url }, folder, progress) };
  }

  it('keeps a download of the listed size, and says how far it is', async () => {
    const served = await serving();
    const { fetched, progress } = into(served);
    expect(readFileSync(await fetched())).toEqual(BODY);
    expect(served.ranges).toEqual([undefined]);
    expect(progress.mock.calls[0]).toEqual([0]);
    expect(progress.mock.lastCall).toEqual([64]);
  });

  it('asks again for the rest when the connection drops, while each try brings more', async () => {
    const served = await serving({ sends: [32, 16] });
    const { fetched } = into(served);
    expect(readFileSync(await fetched())).toEqual(BODY);
    expect(served.ranges).toEqual([undefined, 'bytes=32-', 'bytes=48-']);
  });

  it('keeps what came down before the drop when the disk opens the file only after it', async () => {
    const served = await serving({ sends: [32] });
    disk.ready = until(() => served.drops() === 1);
    expect(readFileSync(await into(served).fetched())).toEqual(BODY);
    expect(served.ranges).toEqual([undefined, 'bytes=32-']);
  });

  it('asks for nothing more when the connection drops after the last byte', async () => {
    const served = await serving({ sized: false, sends: [64] });
    expect(readFileSync(await into(served).fetched())).toEqual(BODY);
    expect(served.ranges).toEqual([undefined]);
  });

  it('gives up on a try that brings nothing, and keeps what came for the next one', async () => {
    const served = await serving({ sends: [32, 0] });
    const { folder, fetched, progress } = into(served);
    await expect(fetched()).rejects.toThrow('terminated');
    expect(readFileSync(path.join(folder, PARTIAL))).toEqual(BODY.subarray(0, 32));
    progress.mockClear();
    expect(readFileSync(await fetched())).toEqual(BODY);
    expect(served.ranges).toEqual([undefined, 'bytes=32-', 'bytes=32-']);
    expect(progress.mock.calls[0]).toEqual([32]);
  });

  it('gives the room back when the disk is full, and does not ask again', async () => {
    disk.full = true;
    const served = await serving();
    const { folder, fetched } = into(served, { [PARTIAL]: BODY.subarray(0, 32) });
    await expect(fetched()).rejects.toThrow('ENOSPC');
    expect(readdirSync(folder)).toEqual([]);
    expect(served.ranges).toEqual(['bytes=32-']);
  });

  it('keeps the partial file when GitHub answers an error', async () => {
    const { folder, fetched, progress } = into(await serving({ status: 503 }), { [PARTIAL]: BODY.subarray(0, 32) });
    await expect(fetched()).rejects.toThrow(`GitHub answered 503 for ${NAME}`);
    expect(progress.mock.calls).toEqual([[32]]);
    expect(statSync(path.join(folder, PARTIAL)).size).toBe(32);
  });

  it('starts over when the server answers a Range with the whole file', async () => {
    const { fetched } = into(await serving({ ranged: false }), { [PARTIAL]: Buffer.alloc(32, 255) });
    expect(readFileSync(await fetched())).toEqual(BODY);
  });

  it('goes on after a drop when it had to start over, but not forever', async () => {
    const some = await serving({ ranged: false, sends: [16] });
    expect(readFileSync(await into(some, { [PARTIAL]: BODY.subarray(0, 32) }).fetched())).toEqual(BODY);
    const same = await serving({ ranged: false, sends: [16, 16, 16] });
    await expect(into(same, { [PARTIAL]: BODY.subarray(0, 32) }).fetched()).rejects.toThrow('terminated');
    expect(same.ranges).toEqual(['bytes=32-', 'bytes=16-']);
  });

  it('keeps the partial file when a proxy answers with a page of its own', async () => {
    const { folder, fetched } = into(await serving({ body: BODY.subarray(0, 8), ranged: false }), { [PARTIAL]: BODY.subarray(0, 32) });
    await expect(fetched()).rejects.toThrow('was answered with 8 bytes, not the 64');
    expect(readFileSync(path.join(folder, PARTIAL))).toEqual(BODY.subarray(0, 32));
  });

  it('takes a compressed answer, whose stated length counts the compressed bytes', async () => {
    expect(readFileSync(await into(await serving({ gzipped: true })).fetched())).toEqual(BODY);
  });

  // 48 bytes of a file GitHub now has only 40 of (416), and 32 of it (206, another total).
  it.each([48, 32])('starts over when the file is another size than GitHub listed, from %i bytes', async (held) => {
    const served = await serving({ body: BODY.subarray(0, 40), sized: false });
    const { folder, fetched } = into(served, { [PARTIAL]: BODY.subarray(0, held) });
    await expect(fetched()).rejects.toThrow('came down as 40 bytes, not the 64');
    expect(served.ranges).toEqual([`bytes=${held}-`, undefined]);
    expect(readdirSync(folder)).toEqual([]);
  });

  it('fetches nothing when the whole file is already there, and starts over from one too long', async () => {
    const served = await serving();
    const whole = into(served, { [PARTIAL]: BODY });
    expect(readFileSync(await whole.fetched())).toEqual(BODY);
    expect(whole.progress.mock.calls).toEqual([[64]]);
    expect(served.ranges).toEqual([]);
    expect(readFileSync(await into(served, { [PARTIAL]: Buffer.alloc(80) }).fetched())).toEqual(BODY);
    expect(served.ranges).toEqual([undefined]);
  });

  it('deletes every other partial file: another version, another size, and one an older build left', async () => {
    const { folder, fetched } = into(await serving(), {
      '64-Dashboard-linux-x64-2.44.0.zip': BODY, [`80-${NAME}`]: BODY, [NAME]: BODY,
    });
    await fetched();
    expect(readdirSync(folder)).toEqual([PARTIAL]);
  });
});

// Windows updates through Squirrel and never unpacks.
posixCommandsSuite('unpack', () => {
  function zipped(parent: string, entries: string[]): string {
    const source = path.join(parent, 'source');
    for (const entry of entries) {
      mkdirSync(path.join(source, entry), { recursive: true });
      writeFileSync(path.join(source, entry, 'dashboard'), '');
      chmodSync(path.join(source, entry, 'dashboard'), 0o777);
    }
    const zip = path.join(parent, 'release.zip');
    execFileSync('zip', ['-q', '-r', zip, ...entries], { cwd: source });
    return zip;
  }

  it('takes write access off for other accounts', async () => {
    const parent = scratch();
    const app = await unpack(zipped(parent, ['Dashboard-linux-x64']), path.join(parent, 'staging'), 'linux');
    expect(statSync(path.join(app, 'dashboard')).mode & 0o022).toBe(0);
  });

  it('refuses a zip whose checksums do not match on a mac, where ditto would unpack it', async () => {
    const parent = scratch();
    const source = path.join(parent, 'dashboard');
    writeFileSync(source, 'a'.repeat(64));
    const zip = path.join(parent, 'release.zip');
    execFileSync('zip', ['-q', '-0', '-j', zip, source]);
    writeFileSync(zip, readFileSync(zip, 'latin1').replace('aaaa', 'bbbb'), 'latin1');
    await expect(unpack(zip, path.join(parent, 'staging'), 'darwin')).rejects.toThrow('unzip -tq');
  });

  it('refuses a zip that is not one app', async () => {
    const parent = scratch();
    await expect(unpack(zipped(parent, ['one', 'two']), path.join(parent, 'staging'), 'linux')).rejects.toThrow('held 2 entries, not one app');
  });
});

function app(parent: string, name: string, stamp: string): string {
  const folder = path.join(parent, name);
  mkdirSync(path.join(folder, 'resources'), { recursive: true });
  writeFileSync(path.join(folder, 'resources', 'app.asar'), `...define("${stamp}")...`);
  return folder;
}

describe('swapInto', () => {
  it('renames the staged app over the install and clears the staging folder', async () => {
    const parent = temporaryFolder('update-swap-');
    const installed = app(parent, 'dashboard', '2.44.0+acf504ceef1b');
    const staging = path.join(parent, '.dashboard.update');
    const staged = app(staging, 'Dashboard-linux-x64', '2.45.0+0123456789ab');
    await swapInto(staged, installed, staging, '2.45.0', 'linux');
    expect(readFileSync(path.join(installed, 'resources', 'app.asar'), 'utf8')).toContain('2.45.0+');
    expect(existsSync(staging)).toBe(false);
    expect(existsSync(path.join(parent, '.dashboard.previous'))).toBe(false);
  });

  it('leaves the install alone when the staged app is another version', async () => {
    const parent = temporaryFolder('update-swap-');
    const installed = app(parent, 'dashboard', '2.44.0+acf504ceef1b');
    const staging = path.join(parent, '.dashboard.update');
    const staged = app(staging, 'Dashboard-linux-x64', '2.43.0+0123456789ab');
    await expect(swapInto(staged, installed, staging, '2.45.0', 'linux')).rejects.toThrow(`does not carry v2.45.0; ${installed} is unchanged`);
    expect(readFileSync(path.join(installed, 'resources', 'app.asar'), 'utf8')).toContain('2.44.0+');
  });

  it('puts the install back when the staged app cannot be renamed in', async () => {
    const parent = temporaryFolder('update-swap-');
    const installed = app(parent, 'dashboard', '2.44.0+acf504ceef1b');
    const staging = path.join(parent, '.dashboard.update');
    const staged = app(staging, 'Dashboard-linux-x64', '2.45.0+0123456789ab');
    renames.failing = staged;
    await expect(swapInto(staged, installed, staging, '2.45.0', 'linux')).rejects.toThrow('EXDEV');
    expect(readFileSync(path.join(installed, 'resources', 'app.asar'), 'utf8')).toContain('2.44.0+');
    expect(existsSync(path.join(parent, '.dashboard.previous'))).toBe(false);
  });
});

import { readdir, realpath, stat } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Refused } from '../../shared/app/bridge';
import { wholePath } from '../app/whole-path';

// A file on this disk in a browser tab: an .html page with the files beside it, an image, or a folder
// of images as a gallery (browser-decision-16). Each one named is granted under a host of its own, a
// random id, at `dashboard-file://<id>/`, and that grant is all the scheme serves: the folder an .html
// or a folder names, or the one image named, never above it, through `..` or a link, and never a
// dotfile in it; the home folder and a disk's root are never granted whole. A web page that
// is no file's cannot name the id, and its frames and popups are held to isBrowsable, which the scheme
// is not; a frame of the file's own may go on inside its grant (sameGrant, frameNavigation). The grants live
// as long as the app, so a tab on one is not reopened after a restart. Kept free of electron, so the
// handler is tested here: browser-views.ts hands it each partition's requests, and the file's bytes
// come from `fetchFile`, Electron's net.fetch of a file: URL, which names its type.

export const LOCAL_SCHEME = 'dashboard-file';

const PAGE = /\.html?$/i;
const IMAGE = /\.(png|jpe?g|gif|webp|avif|svg|bmp|ico)$/i;

// What an address names on this disk, as typed: a file: URL, or a path whole from the root or `~`
// (the browser command makes a relative one whole first). Null for anything else, which is an address.
export function localPath(typed: string): string | null {
  if (/^file:\/\//i.test(typed)) {
    const url = URL.parse(typed);
    try {
      return url === null ? null : decodeURIComponent(url.pathname).replace(/^\/([A-Za-z]:)/, '$1');
    } catch {
      return null;
    }
  }
  // `//host` is an address with its scheme left off, not a path.
  if (typed.startsWith('//')) return null;
  return wholePath(typed, '~') !== undefined || /^[A-Za-z]:[\\/]/.test(typed) ? typed : null;
}

// Whether `inner` is `outer` or inside it, by path and not by its letters: /tmp/a-b is not in /tmp/a.
export function isInside(outer: string, inner: string): boolean {
  const relative = path.relative(outer, inner);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

// Whether a frame may go to `url` because the frame that sent it there is on the same grant: a web
// frame inside a file's page never is, even one that learned the id.
export function sameGrant(url: string, fromUrl: string): boolean {
  const to = URL.parse(url);
  const from = URL.parse(fromUrl);
  return to !== null && from !== null && to.protocol === `${LOCAL_SCHEME}:` && from.protocol === to.protocol && to.host !== '' && to.host === from.host;
}

const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

// The gallery: each image at the width it fits, under its name, in the order of their names.
export function galleryPage(title: string, names: readonly string[]): string {
  const figures = names.map((name) => `<figure><img src="${encodeURIComponent(name)}" alt=""><figcaption>${escapeHtml(name)}</figcaption></figure>`);
  return `<!doctype html><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>body{margin:0;padding:16px;background:#1e1e1e;color:#ddd;font:14px system-ui,sans-serif}
figure{margin:0 0 24px}img{display:block;max-width:100%;background:#fff}figcaption{padding:6px 0}</style>
${figures.length === 0 ? '<p>No images in this folder.</p>' : figures.join('\n')}`;
}

// A grant: the folder its files are served from, and what of it: a page's whole folder, a gallery's
// own images, or the one image named.
type Grant = { folder: string; kind: 'page' | 'gallery' | 'image'; only: string | null };

export function localFiles(fetchFile: (url: string) => Promise<Response>, home: string) {
  const grants = new Map<string, Grant>();
  const hosts = new Map<string, string>();

  const grant = (folder: string, kind: Grant['kind'], only: string | null = null): string => {
    const key = `${kind}\0${only ?? folder}`;
    const host = hosts.get(key) ?? randomUUID();
    hosts.set(key, host);
    grants.set(host, { folder, kind, only });
    return host;
  };
  // Whether a file in the folder is one the grant serves.
  const serves = ({ folder, kind, only }: Grant, real: string): boolean =>
    kind === 'page' ? isInside(folder, real) : kind === 'image' ? real === only : path.dirname(real) === folder && IMAGE.test(real);

  const notFound = (): Response => new Response('Not found', { status: 404 });
  // No referrer leaves a file's page for the web, where it would name the grant's id.
  const withRules = (response: Response): Response => {
    const headers = new Headers(response.headers);
    headers.set('Referrer-Policy', 'no-referrer');
    headers.set('Cache-Control', 'no-store');
    return new Response(response.body, { status: response.status, headers });
  };

  async function gallery({ folder, only }: Grant): Promise<Response> {
    const names = only !== null
      ? [path.basename(only)]
      : (await readdir(folder, { withFileTypes: true })).filter((entry) => entry.isFile() && IMAGE.test(entry.name)).map((entry) => entry.name).sort();
    const page = galleryPage(path.basename(only ?? folder), names);
    return withRules(new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  }

  return {
    // The address a path is served at, granting it, or why it is not served. An address of the scheme
    // already granted, as a file's tab shows it, is served as it is.
    async serve(asked: string): Promise<string | Refused> {
      const address = URL.parse(asked);
      if (address?.protocol === `${LOCAL_SCHEME}:`) {
        return grants.has(address.host) ? asked : { refused: `${asked} was opened before the app last started: open its file again` };
      }
      const whole = wholePath(asked, home) ?? asked;
      const real = await realpath(whole).catch(() => null);
      const found = real === null ? null : await stat(real).catch(() => null);
      if (real === null || found === null) return { refused: `there is no file or folder at ${asked}` };
      const folder = found.isDirectory() ? real : path.dirname(real);
      if (folder === path.parse(folder).root || isInside(folder, await realpath(home).catch(() => home))) {
        return { refused: `${asked} would share all of ${folder}: open a folder inside it` };
      }
      if (found.isDirectory()) return `${LOCAL_SCHEME}://${grant(real, 'gallery')}/`;
      if (path.basename(real).startsWith('.')) return { refused: `${asked} is a dotfile, which is never served` };
      const name = encodeURIComponent(path.basename(real));
      if (found.isFile() && PAGE.test(real)) return `${LOCAL_SCHEME}://${grant(folder, 'page')}/${name}`;
      if (found.isFile() && IMAGE.test(real)) return `${LOCAL_SCHEME}://${grant(folder, 'image', real)}/`;
      return { refused: `${asked} is not a web page, an image or a folder` };
    },

    // The answer to a request of the scheme: the gallery at the grant's root, else a file inside it.
    async respond(request: { url: string }): Promise<Response> {
      const url = URL.parse(request.url);
      const granted = url === null ? undefined : grants.get(url.host);
      if (url === null || granted === undefined) return notFound();
      let asked: string;
      try {
        asked = decodeURIComponent(url.pathname);
      } catch {
        return notFound();
      }
      if (asked === '/' || asked === '') return gallery(granted);
      // A dotfile or dot-folder (.git, .env, .ssh) is never served, whatever the grant.
      if (asked.split(/[/\\]/).some((part) => part.startsWith('.'))) return notFound();
      const real = await realpath(path.join(granted.folder, asked)).catch(() => null);
      if (real === null || !serves(granted, real)) return notFound();
      if ((await stat(real).catch(() => null))?.isFile() !== true) return notFound();
      return withRules(await fetchFile(pathToFileURL(real).href));
    },
  };
}

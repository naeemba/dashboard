import type { Refused } from '../../shared/app/bridge';
import { isOpenableLink } from '../../shared/panes/links';
import { LOCAL_SCHEME, localPath } from './local-files';

// What the browser view may show, and what typing in its address bar means. The view's frames are
// held to the first (frameNavigation, window-navigation.ts), and the address bar and every action that
// loads a page to both, so a page can never point a tab at a file on this disk or an internal page.
// Two exceptions, only typed or sent. A data: address carries its page in the address, so a worker
// can load a fixture page without a server, and it reads nothing off the disk. A path, or a file:
// address, is a file named on purpose: served under a grant of its own (local-files.ts). A page
// still cannot send a frame or a popup to either: isBrowsable keeps them out.

// A web page, or the empty page a new tab and a frame start on.
export function isBrowsable(url: string): boolean {
  return url === 'about:blank' || url === 'about:srcdoc' || isOpenableLink(url);
}

// This machine and the network it is on, where a dev server listens: localhost and its subdomains, the
// loopback and any-address, and the private IPv4 ranges (10/8, 172.16/12, 192.168/16).
const LOCAL_HOST = /^(localhost|[^/:]+\.localhost|127(\.\d{1,3}){3}|0\.0\.0\.0|\[::1\]|10(\.\d{1,3}){3}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2}|192\.168(\.\d{1,3}){2})(:\d+)?(\/|$)/i;

// A file on this disk to serve before loading it (local-files.ts's serve).
export type LocalAddress = { local: string };

// What was typed, as the address to load: as typed when it names its scheme, else https, except for
// a server on this machine or its network, which a dev server answers without TLS. A data: page is
// kept as typed, and a path or a file: address is the file to serve. Anything that is still not a web
// page is refused, and so is a search: there is no search engine here to send it to.
export function addressUrl(typed: string): string | LocalAddress | Refused {
  const text = typed.trim();
  if (/^data:/i.test(text)) return text;
  const local = localPath(text) ?? (text.startsWith(`${LOCAL_SCHEME}://`) ? text : null);
  if (local !== null) return { local };
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text) || text.startsWith('about:')) {
    return isBrowsable(text) ? text : { refused: `${text} is not a web page` };
  }
  const devServer = LOCAL_HOST.test(text);
  const url = `${devServer ? 'http' : 'https'}://${text}`;
  const host = URL.parse(url)?.hostname ?? '';
  return !/\s/.test(text) && (devServer || host.includes('.')) ? url : { refused: `${text || 'Nothing'} is not a web address` };
}

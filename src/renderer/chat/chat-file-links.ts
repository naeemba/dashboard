import type { ChatFile } from '../../shared/app/bridge';
import { finishedReport } from '../../shared/workers/done-report';
import { fileLinksIn } from '../nvim/file-links';
import type { FileLink } from '../../shared/panes/links';
import type { DrawnEntry } from './chat-entries';

// File paths in the Claude screen's messages made links that open the file in the viewer. What counts
// as a path is file-links.ts's, the terminal panes' own rule; whether it names a file is main's
// (chat-file-find.ts), and a path that names none, or a secret, stays plain text. The click is
// chat-screen-click.ts's, the hint key's letters file-hints.ts's.
export const FILE_LINK = 'chat-file-link';

export type FilePart = string | (ChatFile & { text: string; line?: number });

// A line of text cut at its paths, `links` (fileLinksIn's), that `found` knows to be files: the text
// between them as it is, each file's path as a part that names the file it opens, the folder it was
// found in and the line it was written with.
export function fileParts(text: string, links: readonly FileLink[], found: (path: string) => ChatFile | null | undefined): FilePart[] {
  const parts: FilePart[] = [];
  let at = 0;
  for (const link of links) {
    const file = found(link.path);
    if (!file) continue;
    if (link.start > at) parts.push(text.slice(at, link.start));
    parts.push({ text: text.slice(link.start, link.end), ...file, ...(link.line === undefined ? {} : { line: link.line }) });
    at = link.end;
  }
  if (at < text.length) parts.push(text.slice(at));
  return parts;
}

// A finished worker's report names paths in its worktree; any other entry's paths are the screen's own
// folder's.
export function reportFolder(entry: DrawnEntry['entry'] | undefined): string | null {
  if (entry?.kind !== 'notice') return null;
  return finishedReport(entry.text)?.folder || null;
}

type FindFiles = (paths: string[], folder: string | null) => Promise<(ChatFile | null)[]>;
type Found = { node: Text; links: FileLink[] };

// Every text added to `log` from now on, read for paths. An entry is redrawn as it streams, so what main
// answered is kept, and a path asked about is not asked again while main answers; the next drawing links
// at once, and a text replaced while main was answering is let go. A link's own text is never read
// again, so linking ends. `entries` are the screen's drawn ones, for a worker report's folder.
export function watchFileLinks(log: HTMLElement, find: FindFiles, entries: () => readonly DrawnEntry[]): void {
  const known = new Map<string, ChatFile | null>();
  const asking = new Map<string, Promise<unknown>>();
  const key = (folder: string | null, path: string): string => `${folder ?? ''}\n${path}`;

  function link({ node, links }: Found, folder: string | null): void {
    if (!node.isConnected) return;
    const parts = fileParts(node.data, links, (path) => known.get(key(folder, path)));
    if (parts.length === 1 && typeof parts[0] === 'string') return;
    node.replaceWith(...parts.map((part) => {
      if (typeof part === 'string') return part;
      const anchor = document.createElement('a');
      anchor.className = FILE_LINK;
      anchor.href = '#';
      anchor.title = part.file;
      anchor.dataset.file = part.file;
      if (part.folder !== null) anchor.dataset.folder = part.folder;
      if (part.line !== undefined) anchor.dataset.line = String(part.line);
      anchor.textContent = part.text;
      return anchor;
    }));
  }

  function read(found: Found[], folder: string | null): void {
    const paths = [...new Set(found.flatMap(({ links }) => links.map((each) => key(folder, each.path))))];
    const asked = paths.filter((each) => !known.has(each) && !asking.has(each));
    if (asked.length > 0) {
      const answer = find(asked.map((each) => each.slice(each.indexOf('\n') + 1)), folder).then((files) => {
        asked.forEach((each, place) => known.set(each, files[place]));
      }).finally(() => asked.forEach((each) => asking.delete(each)));
      asked.forEach((each) => asking.set(each, answer));
    }
    const waits = paths.flatMap((each) => asking.get(each) ?? []);
    if (waits.length === 0) return found.forEach((each) => link(each, folder));
    Promise.all(waits).then(() => found.forEach((each) => link(each, folder)), () => undefined);
  }

  new MutationObserver((records) => {
    const byFolder = new Map<string | null, Found[]>();
    for (const record of records) {
      for (const added of record.addedNodes) {
        if ((added instanceof Element ? added : added.parentElement)?.closest('a')) continue;
        const texts = added instanceof Text ? [added] : added instanceof Element ? textsIn(added) : [];
        const found = texts.flatMap((node) => {
          const links = fileLinksIn(node.data);
          return links.length === 0 ? [] : [{ node, links }];
        });
        if (found.length === 0) continue;
        // One look for the entry per added block, not per text in it.
        const folder = reportFolder(entries().find((each) => each.element.contains(added))?.entry);
        const group = byFolder.get(folder) ?? [];
        group.push(...found);
        byFolder.set(folder, group);
      }
    }
    byFolder.forEach((found, folder) => read(found, folder));
  }).observe(log, { childList: true, subtree: true });
}

function textsIn(element: Element): Text[] {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => (node.parentElement?.closest('a') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const found: Text[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) found.push(node as Text);
  return found;
}

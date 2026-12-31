import type { ChatFile } from '../../shared/app/bridge';
import { finishedReport } from '../../shared/workers/done-report';
import { fileLinksIn } from '../nvim/file-links';
import type { FileLink } from '../../shared/panes/links';
import { fileLookup, type FindFiles, type Known } from './chat-file-lookup';
import type { DrawnEntry } from './chat-entries';
import { linkMenuButton } from './chat-link-menu';

// File paths in the Claude screen's messages made links that open the file. What counts
// as a path is file-links.ts's, the terminal panes' own rule; whether it names a file is main's
// (chat-file-find.ts), and a path that names none stays plain text.
export const FILE_LINK = 'chat-file-link';

export type FilePart = string | (ChatFile & { text: string; line?: number });

// A line of text cut at its paths, `links` (fileLinksIn's), that `found` knows to be files: the text
// between them as it is, each file's path as a part that names the file it opens and the line the
// path names.
export function fileParts(text: string, links: readonly FileLink[], found: (path: string) => ChatFile | null | undefined): FilePart[] {
  const parts: FilePart[] = [];
  let at = 0;
  for (const link of links) {
    const file = found(link.path);
    if (!file) continue;
    if (link.start > at) parts.push(text.slice(at, link.start));
    parts.push({ text: text.slice(link.start, link.end), ...file, line: link.line });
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

// A call drawn with its result may have just written a file its summary names, so a "no such file"
// main gave while it streamed is asked again.
export function callDone(entry: DrawnEntry['entry'] | undefined): boolean {
  return entry?.kind === 'tool' && entry.result !== null;
}

// Text left alone: a link's own, and a diagram's, where the browser draws no HTML link and the label would go.
const UNREAD = 'a, svg';

type Found = { node: Text; links: FileLink[] };
type Group = { folder: string | null; recheck: boolean; found: Found[] };

// Every text added to `log` from now on, read for paths. An entry is redrawn as it streams, so main's
// answers are kept (chat-file-lookup.ts), and a text replaced while main was answering is let go. A
// link's own text is never read again, so linking ends. `entries` are the screen's drawn ones, for a
// worker report's folder.
export function watchFileLinks(log: HTMLElement, find: FindFiles, entries: () => readonly DrawnEntry[]): void {
  const lookup = fileLookup(find);

  function link({ node, links }: Found, known: Known): void {
    if (!node.isConnected) return;
    const parts = fileParts(node.data, links, known);
    if (parts.length === 1 && typeof parts[0] === 'string') return;
    node.replaceWith(...parts.flatMap<string | Node>((part) => {
      if (typeof part === 'string') return part;
      const anchor = document.createElement('a');
      anchor.className = FILE_LINK;
      anchor.href = '#';
      anchor.title = part.file;
      anchor.dataset.file = part.file;
      if (part.line !== undefined) anchor.dataset.line = String(part.line);
      anchor.textContent = part.text;
      return [anchor, linkMenuButton()];
    }));
  }

  new MutationObserver((records) => {
    const groups = new Map<string, Group>();
    for (const record of records) {
      for (const added of record.addedNodes) {
        if ((added instanceof Element ? added : added.parentElement)?.closest(UNREAD)) continue;
        const texts = added instanceof Text ? [added] : added instanceof Element ? textsIn(added) : [];
        const found = texts.flatMap((node) => {
          const links = fileLinksIn(node.data);
          return links.length === 0 ? [] : [{ node, links }];
        });
        if (found.length === 0) continue;
        // One look for the entry per added block, not per text in it.
        const entry = entries().find((each) => each.element.contains(added))?.entry;
        const folder = reportFolder(entry);
        const recheck = callDone(entry);
        const name = `${recheck}\n${folder ?? ''}`;
        const group = groups.get(name) ?? { folder, recheck, found: [] };
        group.found.push(...found);
        groups.set(name, group);
      }
    }
    groups.forEach(({ folder, recheck, found }) => lookup(
      found.flatMap(({ links }) => links.map((each) => each.path)), folder, (known) => found.forEach((each) => link(each, known)), recheck,
    ));
  }).observe(log, { childList: true, subtree: true });
}

function textsIn(element: Element): Text[] {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => (node.parentElement?.closest(UNREAD) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const found: Text[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) found.push(node as Text);
  return found;
}

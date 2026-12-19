import type { ChatFile } from '../../shared/app/bridge';
import { finishedReport } from '../../shared/workers/done-report';
import { fileLinksIn } from '../nvim/file-links';
import type { DrawnEntry } from './chat-entries';

// File paths in the Claude screen's messages made links that open the file in the viewer. What counts
// as a path is file-links.ts's, the terminal panes' own rule; whether it names a file is main's
// (chat-file-find.ts), and a path that names none, or a secret, stays plain text. The click is
// chat-screen-click.ts's, the hint key's letters file-hints.ts's.
export const FILE_LINK = 'chat-file-link';

export type FilePart = string | (ChatFile & { text: string; line?: number });

// A line of text cut at the paths `found` knows to be files: the text between them as it is, each
// file's path as a part that names the file it opens, the folder it was found in and the line it was
// written with.
export function fileParts(text: string, found: (path: string) => ChatFile | null | undefined): FilePart[] {
  const parts: FilePart[] = [];
  let at = 0;
  for (const link of fileLinksIn(text)) {
    const file = found(link.path);
    if (file === null || file === undefined) continue;
    if (link.start > at) parts.push(text.slice(at, link.start));
    parts.push({ text: text.slice(link.start, link.end), ...file, ...(link.line === undefined ? {} : { line: link.line }) });
    at = link.end;
  }
  if (at < text.length) parts.push(text.slice(at));
  return parts;
}

// A finished worker's report names paths in its worktree, which its notice's row carries as its fourth
// field (status-lines.ts paneRow); any other entry's paths are the screen's own folder's.
export function reportFolder(entry: DrawnEntry['entry'] | undefined): string | null {
  if (entry?.kind !== 'notice') return null;
  return finishedReport(entry.text)?.row.split('\t')[3] || null;
}

type FindFiles = (paths: string[], folder: string | null) => Promise<(ChatFile | null)[]>;

// Every text added to `log` from now on, read for paths. An entry is redrawn as it streams, so what main
// answered is kept and the next drawing links at once; a text replaced while main was answering is let
// go. A link's own text is never read again, so linking ends. `entries` are the screen's drawn ones,
// for a worker report's folder.
export function watchFileLinks(log: HTMLElement, find: FindFiles, entries: () => readonly DrawnEntry[]): void {
  const known = new Map<string, ChatFile | null>();
  const key = (folder: string | null, path: string): string => `${folder ?? ''}\n${path}`;

  function link(node: Text, folder: string | null): void {
    const parts = fileParts(node.data, (path) => known.get(key(folder, path)));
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

  function read(nodes: Text[]): void {
    const byFolder = new Map<string | null, Text[]>();
    for (const node of nodes) {
      const folder = reportFolder(entries().find((each) => each.element.contains(node))?.entry);
      byFolder.set(folder, [...(byFolder.get(folder) ?? []), node]);
    }
    for (const [folder, texts] of byFolder) {
      const asked = [...new Set(texts.flatMap((node) => fileLinksIn(node.data).map((found) => found.path)))]
        .filter((path) => !known.has(key(folder, path)));
      const linkAll = (): void => texts.forEach((node) => { if (node.isConnected) link(node, folder); });
      if (asked.length === 0) {
        linkAll();
        continue;
      }
      find(asked, folder).then((files) => {
        asked.forEach((path, place) => known.set(key(folder, path), files[place]));
        linkAll();
      }, () => undefined);
    }
  }

  new MutationObserver((records) => {
    const texts: Text[] = [];
    for (const record of records) {
      for (const added of record.addedNodes) {
        if (added.parentElement?.closest('a') || (added instanceof Element && added.closest('a'))) continue;
        if (added instanceof Text) texts.push(added);
        else if (added instanceof Element) texts.push(...textsIn(added));
      }
    }
    if (texts.length > 0) read(texts);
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

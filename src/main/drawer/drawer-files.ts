import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { imageDataUrl, type ImageType } from '../../shared/chat/chat-transcript';
import { fileLanguage, type FileEntry, type ViewerReply } from '../../shared/drawer/drawer';
import { isManagerPath } from '../../shared/manager/manager';
import { git, projectFiles } from '../app/git';
import { formatSize } from '../../shared/ship/git-worktrees';
import { isInside } from '../panes/shell-directory';

// The files the Explorer lists, and one of them read for the viewer. The Explorer reads a folder at a
// time, as each is opened, never walks, as VS Code's does: node_modules costs nothing until it is
// opened, and ~/.claude's thousands of files (projects/, plugins/, caches) nothing until theirs are. A
// project's rows are named by their path from its folder, `src/main.ts`; the manager's page lists its
// roots, the manager's folder and Claude's, which drawer-ipc.ts passes in as `roots` so where the
// manager's folder lives is said once, in manager-terminals.ts, each named by its folder's name and
// what is in it by its path from there: `.claude/rules/naming.md`.

// Hidden from the tree as VS Code hides it: git's own files, never the project's (drawer-decision-7).
// A link to a file in it still opens, as every file does (drawer-decision-8).
const GIT_FOLDER = '.git';

const rowName = (base: string, file: string): string => path.relative(base, file).split(path.sep).join('/');

// The order the rows print in: by folder, each folder's README before the rest of it, so the index of a
// feature leads the feature.
export function fileOrder(one: string, other: string): number {
  const key = (name: string): string => name.replace(/(^|\/)README\.md$/i, '$1');
  return key(one).localeCompare(key(other));
}

// What git ignores in the project, dimmed as the tree dims it. `--directory` lists an ignored folder as
// one row, `node_modules/`, rather than its hundred thousand files, so the filter never walks it.
async function ignoredEntries(projectPath: string): Promise<FileEntry[]> {
  const listed = await git(['ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory'], projectPath).catch(() => '');
  return listed.split('\0').filter(Boolean).map((listedName): FileEntry => {
    const name = listedName.replace(/\/$/, '');
    return { path: path.join(projectPath, name), name, ...(name !== listedName && { folder: true as const }), ignored: true };
  });
}

// The files quick open finds: git's tracked ones and the untracked it does not ignore (projectFiles),
// so node_modules never floods it. A file git lists twice, in a merge's conflict, is one row.
// An untracked repository inside the project comes back as its folder, `nested/`, and is dropped: a
// row has to be a file. A submodule, or a link to a folder, comes back with no slash and stays; the
// viewer says what it is. The Explorer's filter asks `withIgnored`, since its tree lists those too.
export async function projectEntries(projectPath: string, withIgnored = false): Promise<FileEntry[]> {
  const [seen, ignored] = await Promise.all([projectFiles(projectPath), withIgnored ? ignoredEntries(projectPath) : []]);
  const entries = [...new Set(seen)].filter((name) => !name.endsWith('/')).map((name): FileEntry => ({ path: path.join(projectPath, name), name }));
  return [...entries, ...ignored].sort((one, other) => fileOrder(one.name, other.name));
}

// The names of `names`, paths from `askFrom`, git ignores: one check-ignore for the folder. A folder is
// asked with its slash, so a pattern only a folder matches (`out/`) finds it; a link to one without, or
// git refuses the whole question as beyond a symbolic link. Outside a repository, or with none ignored
// (git exits 1), none.
async function ignoredIn(askFrom: string, names: readonly string[]): Promise<Set<string>> {
  if (names.length === 0) return new Set();
  const answer = await git(['check-ignore', '--stdin', '-z'], askFrom, { input: names.join('\0') }).catch(() => '');
  return new Set(answer.split('\0').filter(Boolean));
}

// What one folder holds, every file and folder, the hidden ones too, each named by its path from
// `base` and dimmed when git ignores it. A folder reached through a link counts as one (~/.claude's
// rules/ and commands/ are often links into a dotfiles repository); a broken link is dropped. git is
// asked from `askFrom`: a project's own folder, never the opened one, so a folder the project ships
// laid out as a repository is never the repository git reads (SAFE_GIT says what that ran).
async function folderEntries(base: string, directory: string, askFrom = directory): Promise<FileEntry[]> {
  const entries = (await readdir(directory, { withFileTypes: true }).catch(() => [])).filter((entry) => entry.name !== GIT_FOLDER);
  const found = (await Promise.all(entries.map(async (entry) => {
    const file = path.join(directory, entry.name);
    const isFolder = entry.isSymbolicLink() ? await stat(file).then((stats) => stats.isDirectory(), () => null) : entry.isDirectory();
    if (isFolder === null) return [];
    const name = rowName(askFrom, file);
    return [{ file, isFolder, asked: isFolder && !entry.isSymbolicLink() ? `${name}/` : name }];
  }))).flat();
  const ignored = await ignoredIn(askFrom, found.map(({ asked }) => asked));
  return found.map(({ file, isFolder, asked }): FileEntry => ({
    path: file, name: rowName(base, file), ...(isFolder && { folder: true as const }), ...(ignored.has(asked) && { ignored: true as const }),
  }));
}

// A folder of one of the manager's roots, named as its rows are. A name outside the roots lists nothing.
async function managerFolder(roots: readonly string[], folder: string): Promise<FileEntry[]> {
  const root = roots.find((each) => folder === path.basename(each) || folder.startsWith(`${path.basename(each)}/`));
  if (root === undefined) return [];
  const directory = path.resolve(path.dirname(root), folder);
  return isInside(directory, root) ? folderEntries(path.dirname(root), directory) : [];
}

// The rows the Explorer lists: a project's top folder and each folder the tree has open, `open`, named
// as the rows name them; on the manager's page its roots and each open folder of theirs.
export async function listFiles(projectPath: string, open: readonly string[], roots: readonly string[]): Promise<FileEntry[]> {
  const folders = [...new Set(open)];
  const byName = (one: FileEntry, other: FileEntry): number => fileOrder(one.name, other.name);
  if (!isManagerPath(projectPath)) {
    const inside = await Promise.all(['', ...folders].map((folder) => folderEntries(projectPath, path.join(projectPath, folder), projectPath)));
    return inside.flat().sort(byName);
  }
  const tops = roots.map((root): FileEntry => ({ path: root, name: path.basename(root), folder: true }));
  const inside = await Promise.all(folders.map((folder) => managerFolder(roots, folder)));
  return [...tops, ...inside.flat().sort(byName)];
}

// The media types of the images the viewer shows, by extension: a file opened on its own, or one a
// markdown file points at. Only those the Claude screen's renderer shows inline count.
const IMAGE_TYPES: Record<string, ImageType> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
};
// An image's address, the text after `![alt](` up to a space or the closing bracket.
const IMAGE_PATTERN = /!\[[^\]]*\]\(\s*([^)\s]+)/g;

// The file an image in a doc names, relative to the doc's folder, when it is one the viewer carries:
// of a type the renderer shows, not an address on the web, a name that decodes.
function imageFile(source: string, file: string): { image: string; mediaType: ImageType } | null {
  const mediaType = IMAGE_TYPES[path.extname(source).toLowerCase()];
  if (mediaType === undefined || (/^[a-z]+:/i.test(source) && !path.isAbsolute(source))) return null;
  let name: string;
  try {
    name = decodeURI(source);
  } catch {
    return null;
  }
  return { image: path.resolve(path.dirname(file), name), mediaType };
}

// The addresses a doc's images point at. Main has no markdown parser (it is the window's), so this
// also takes image syntax shown as code; the renderer swaps only what marked reads as an image, and
// such an example is drawn as written, at the cost of reading that file for nothing.
function imageSources(text: string): string[] {
  return [...text.matchAll(IMAGE_PATTERN)].map(([, source]) => source);
}

// A doc's images, carried inline. The markdown renderer shows only an image carried inline and never
// reads the disk (chat-markdown.ts says why), so a screenshot a doc points at is read by main and sent
// beside the text, by the address the doc gives it; the text itself travels as written, and
// renderMarkdown swaps the address for the data URL where marked reads an image. `images` is
// what was read, by path; one not in it is left out and prints as its alt text.
export function imageUrls(text: string, file: string, images: ReadonlyMap<string, Buffer>): Record<string, string> {
  return Object.fromEntries(imageSources(text).flatMap((source) => {
    const found = imageFile(source, file);
    const bytes = found === null ? undefined : images.get(found.image);
    if (found === null || bytes === undefined) return [];
    return [[source, imageDataUrl({ mediaType: found.mediaType, data: bytes.toString('base64') })]];
  }));
}

// Larger than this and the viewer says so rather than drawing it: a few megabytes of lines hold the
// window for seconds. Edit still opens it in nvim.
export const VIEWER_SIZE_LIMIT = 2 * 1024 * 1024;
// A NUL in a file's first bytes makes it binary, the test git itself uses.
const BINARY_PROBE = 8000;

// A file for the viewer, by what it holds: an image, the text, or why it cannot be shown. Any file
// opens, read only, wherever it is: the project's, another project's, a `.env` or one under .git
// (drawer-decision-8).
export async function readForViewer(file: string): Promise<ViewerReply> {
  const stats = await stat(file);
  if (stats.isDirectory()) return { unshown: 'This is a folder, a submodule or a link to one, so it has nothing to show.' };
  // A pipe never ends and a device can be endless, either holding one of main's file threads for good.
  if (!stats.isFile()) return { unshown: 'This is a pipe, a socket or a device, not a file, so it has nothing to show.' };
  const { size } = stats;
  if (size > VIEWER_SIZE_LIMIT) return { unshown: `This file is ${formatSize(size)}, more than the ${formatSize(VIEWER_SIZE_LIMIT)} the viewer shows.` };
  const bytes = await readFile(file);
  const mediaType = IMAGE_TYPES[path.extname(file).toLowerCase()];
  if (mediaType !== undefined) return { image: imageDataUrl({ mediaType, data: bytes.toString('base64') }) };
  if (bytes.subarray(0, BINARY_PROBE).includes(0)) return { unshown: 'This file is binary, so it has no text to show.' };
  const text = bytes.toString('utf8');
  // Only markdown shows images; any other text is drawn as it is.
  if (fileLanguage(file) !== 'markdown') return { text, images: {} };
  const wanted = imageSources(text).flatMap((source) => imageFile(source, file)?.image ?? []);
  const read = await Promise.all([...new Set(wanted)].map(async (image) => [image, await readFile(image).catch(() => null)] as const));
  const images = new Map(read.flatMap(([image, found]) => (found === null ? [] : [[image, found] as const])));
  return { text, images: imageUrls(text, file, images) };
}

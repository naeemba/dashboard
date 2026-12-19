import { readFile, readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { imageDataUrl, type ImageType } from '../../shared/chat/chat-transcript';
import { fileLanguage, type FileEntry, type ViewerReply } from '../../shared/drawer/drawer';
import { isManagerPath } from '../../shared/manager/manager';
import { projectFiles } from '../app/git';
import { formatSize } from '../../shared/ship/git-worktrees';
import { writtenPath } from '../projects/projects-first';
import { isInside } from '../panes/shell-directory';

// The files the Explorer lists, and one of them read for the viewer: a project's files as git sees
// them, or on the manager's page its roots, the manager's folder and Claude's, which drawer-ipc.ts
// passes in as `roots` so where the manager's folder lives is said once, in manager-terminals.ts.
//
// ~/.claude holds thousands of files (projects/, plugins/, caches), so a root is read a folder at a
// time, as each is opened, never walked. Each root is named by its folder's name and what is in it by
// its path from there: `.claude/rules/naming.md`.

// A name that may hold a secret: `.env` and its variants (direnv's `.envrc` too), a credentials file (~/.claude/.credentials.json
// is Claude Code's login), the dotfiles that keep a registry's or a database's password, and anything
// under .git, whose config can carry a token in a remote's address. Such a file, or a folder of that
// name, is never listed and never read. `name` is the path from a root, so the folders above the root
// are not judged.
const SECRET_NAME = /^\.(env(rc|\..*)?|.*credentials.*|netrc|npmrc|pypirc|pgpass)$/i;
export const holdsSecrets = (name: string): boolean => name.split(/[\\/]/).some((part) => part === '.git' || SECRET_NAME.test(part));

const rowName = (root: string, file: string): string => path.relative(path.dirname(root), file).split(path.sep).join('/');

// The order the rows print in: by folder, each folder's README before the rest of it, so the index of a
// feature leads the feature.
export function fileOrder(one: string, other: string): number {
  const key = (name: string): string => name.replace(/(^|\/)README\.md$/i, '$1');
  return key(one).localeCompare(key(other));
}

// A project's files: git's tracked ones and the untracked it does not ignore (projectFiles), so
// node_modules and build output stay out. A file git lists twice, in a merge's conflict, is one row.
// An untracked repository inside the project comes back as its folder, `nested/`, and is dropped: a
// row has to be a file. A submodule, or a link to a folder, comes back with no slash and stays; the
// viewer says what it is.
async function projectEntries(projectPath: string): Promise<FileEntry[]> {
  return [...new Set(await projectFiles(projectPath))]
    .filter((name) => !name.endsWith('/') && !holdsSecrets(name))
    .sort(fileOrder)
    .map((name) => ({ path: path.join(projectPath, name), name }));
}

// What a folder of one of the roots holds, the folder named as its rows are: its files and its
// folders, which may hold none. A folder reached through a link counts as one (~/.claude's rules/ and
// commands/ are often links into a dotfiles repository); a broken link is dropped. A name outside the
// roots lists nothing.
async function managerFolder(roots: readonly string[], folder: string): Promise<FileEntry[]> {
  const root = roots.find((each) => folder === path.basename(each) || folder.startsWith(`${path.basename(each)}/`));
  if (root === undefined) return [];
  const directory = path.resolve(path.dirname(root), folder);
  if (!isInside(directory, root)) return [];
  const entries = await readdir(directory, { withFileTypes: true }).catch(() => []);
  const rows = await Promise.all(entries.filter((entry) => !holdsSecrets(entry.name)).map(async (entry): Promise<FileEntry[]> => {
    const file = path.join(directory, entry.name);
    const isFolder = entry.isSymbolicLink() ? await stat(file).then((found) => found.isDirectory(), () => null) : entry.isDirectory();
    if (isFolder === null) return [];
    return [{ path: file, name: rowName(root, file), ...(isFolder && { folder: true as const }) }];
  }));
  return rows.flat();
}

// The files the Explorer lists. A project's are every file git sees, read at once. The manager's are
// its roots and what is in each folder the tree has open, `open`, named as the rows name them.
export async function listFiles(projectPath: string, open: readonly string[], roots: readonly string[]): Promise<FileEntry[]> {
  if (!isManagerPath(projectPath)) return projectEntries(projectPath);
  const tops = roots.map((root): FileEntry => ({ path: root, name: path.basename(root), folder: true }));
  const inside = await Promise.all([...new Set(open)].map((folder) => managerFolder(roots, folder)));
  return [...tops, ...inside.flat().sort((one, other) => fileOrder(one.name, other.name))];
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

// The folders the viewer reads from: the project's, or on the manager's page its roots. A markdown
// file's images are read from the same folder as the file.
const scopes = (projectPath: string, roots: readonly string[]): readonly string[] => (isManagerPath(projectPath) ? roots : [projectPath]);

// The folder a file is read from, the only files the viewer reads: one inside the project, or inside
// one of the manager's roots on its page, that holds no secrets. A path from anywhere else is refused,
// so the channel cannot be asked for ~/.ssh/id_rsa or the project's .env.
export function readScope(projectPath: string, file: string, roots: readonly string[]): string | null {
  return scopes(projectPath, roots).find((root) => file !== root && isInside(file, root) && !holdsSecrets(path.relative(root, file))) ?? null;
}

// The file an image in a doc names, relative to the doc's folder, when it is one the viewer carries:
// inside `imageRoot`, of a type the renderer shows, not an address on the web, a name that decodes.
function imageFile(source: string, file: string, imageRoot: string): { image: string; mediaType: ImageType } | null {
  const mediaType = IMAGE_TYPES[path.extname(source).toLowerCase()];
  if (mediaType === undefined || /^[a-z]+:/i.test(source)) return null;
  let name: string;
  try {
    name = decodeURI(source);
  } catch {
    return null;
  }
  const image = path.resolve(path.dirname(file), name);
  return isInside(image, imageRoot) ? { image, mediaType } : null;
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
export function imageUrls(text: string, file: string, imageRoot: string, images: ReadonlyMap<string, Buffer>): Record<string, string> {
  return Object.fromEntries(imageSources(text).flatMap((source) => {
    const found = imageFile(source, file, imageRoot);
    const bytes = found === null ? undefined : images.get(found.image);
    if (found === null || bytes === undefined) return [];
    return [[source, imageDataUrl({ mediaType: found.mediaType, data: bytes.toString('base64') })]];
  }));
}

// `a, b or c`, the way a refusal lists what would have been let through.
const OR_LIST = new Intl.ListFormat('en-GB', { type: 'disjunction' });

// Why readScope refused a read, from what it checks: the folders scopes() lets in and the secrets rule.
function readRefusal(projectPath: string, roots: readonly string[]): string {
  const where = OR_LIST.format(scopes(projectPath, roots).map((root) => writtenPath(root, homedir())));
  return `Only a file under ${where} that holds no secrets, or a memory file the context measure named, opens here`;
}

// Larger than this and the viewer says so rather than drawing it: a few megabytes of lines hold the
// window for seconds. Edit still opens it in nvim.
export const VIEWER_SIZE_LIMIT = 2 * 1024 * 1024;
// A NUL in a file's first bytes makes it binary, the test git itself uses.
const BINARY_PROBE = 8000;

// A file for the viewer, by what it holds: an image, the text, or why it cannot be shown. A memory
// file the session's measure named (measured-memory.ts) is read too, wherever it is, as text with no
// images: only the file itself was named, not its folder.
export async function readForViewer(
  projectPath: string, file: string, roots: readonly string[], memory: ReadonlySet<string> = new Set(),
): Promise<ViewerReply> {
  const root = readScope(projectPath, file, roots);
  // A memory file inside the roots is a file like any other and keeps its images.
  if (root === null && memory.has(file)) return { text: await readFile(file, 'utf8'), images: {} };
  if (root === null) return { refused: readRefusal(projectPath, roots) };
  const stats = await stat(file);
  if (stats.isDirectory()) return { unshown: 'This is a folder, a submodule or a link to one, so it has nothing to show.' };
  const { size } = stats;
  if (size > VIEWER_SIZE_LIMIT) return { unshown: `This file is ${formatSize(size)}, more than the ${formatSize(VIEWER_SIZE_LIMIT)} the viewer shows.` };
  const bytes = await readFile(file);
  const mediaType = IMAGE_TYPES[path.extname(file).toLowerCase()];
  if (mediaType !== undefined) return { image: imageDataUrl({ mediaType, data: bytes.toString('base64') }) };
  if (bytes.subarray(0, BINARY_PROBE).includes(0)) return { unshown: 'This file is binary, so it has no text to show.' };
  const text = bytes.toString('utf8');
  // Only markdown shows images; any other text is drawn as it is.
  if (fileLanguage(file) !== 'markdown') return { text, images: {} };
  const wanted = imageSources(text).flatMap((source) => imageFile(source, file, root)?.image ?? []);
  const read = await Promise.all([...new Set(wanted)].map(async (image) => [image, await readFile(image).catch(() => null)] as const));
  const images = new Map(read.flatMap(([image, found]) => (found === null ? [] : [[image, found] as const])));
  return { text, images: imageUrls(text, file, root, images) };
}

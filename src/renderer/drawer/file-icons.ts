import type { ThemeColour } from '../../shared/app/theme';
import type { IconName } from '../app/icons';

// The icon and colour an Explorer row gives a file, by its type, as VS Code's Explorer does. A colour
// is a theme colour by name, so a theme in settings.json repaints it; null leaves the row's own.
export type FileLook = { icon: IconName; colour: ThemeColour | null };

const CODE: FileLook = { icon: 'fileCode', colour: 'blue' };
const WEB: FileLook = { icon: 'fileCode', colour: 'magenta' };
const DATA: FileLook = { icon: 'fileData', colour: 'yellow' };
const CONFIG: FileLook = { icon: 'fileConfig', colour: 'cyan' };
const TEXT: FileLook = { icon: 'fileText', colour: null };
const IMAGE: FileLook = { icon: 'fileImage', colour: 'magenta' };
const LOCK: FileLook = { icon: 'fileLock', colour: null };
const TEST: FileLook = { icon: 'fileTest', colour: 'green' };
const SHELL: FileLook = { icon: 'fileTerminal', colour: 'green' };
const ARCHIVE: FileLook = { icon: 'fileArchive', colour: 'red' };
const SECRET: FileLook = { icon: 'fileKey', colour: 'red' };
const PLAIN: FileLook = { icon: 'file', colour: null };

// Whole names, lower-cased, read before the extension: a lock file's extension says JSON or YAML.
const BY_NAME = new Map<string, FileLook>(Object.entries({
  'package-lock.json': LOCK, 'pnpm-lock.yaml': LOCK,
  makefile: CONFIG, dockerfile: CONFIG, containerfile: CONFIG, justfile: CONFIG, procfile: CONFIG,
  license: TEXT, licence: TEXT, changelog: TEXT, readme: TEXT,
}));

const EXTENSIONS: [FileLook, string[]][] = [
  [CODE, ['ts', 'tsx', 'mts', 'cts', 'js', 'jsx', 'mjs', 'cjs', 'py', 'rb', 'go', 'rs', 'java', 'kt', 'swift', 'c', 'h', 'cc',
    'cpp', 'hpp', 'cs', 'php', 'lua', 'dart', 'ex', 'exs', 'zig', 'sql']],
  [WEB, ['html', 'htm', 'css', 'scss', 'sass', 'less', 'vue', 'svelte', 'astro']],
  [DATA, ['json', 'jsonc', 'json5', 'yaml', 'yml', 'toml', 'xml', 'csv', 'tsv']],
  [CONFIG, ['ini', 'cfg', 'conf', 'properties', 'plist', 'dockerfile']],
  [TEXT, ['md', 'mdx', 'txt', 'rst', 'adoc', 'log', 'pdf']],
  [IMAGE, ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'ico', 'icns', 'bmp', 'avif']],
  [SHELL, ['sh', 'bash', 'zsh', 'fish', 'ps1', 'bat', 'cmd']],
  [ARCHIVE, ['zip', 'tar', 'gz', 'tgz', 'bz2', 'xz', '7z', 'rar']],
  [SECRET, ['pem', 'key', 'crt', 'p12']],
  [LOCK, ['lock']],
];
const BY_EXTENSION = new Map<string, FileLook>(
  EXTENSIONS.flatMap(([look, extensions]) => extensions.map((extension) => [extension, look] as const)),
);

export function fileLook(name: string): FileLook {
  const lower = name.toLowerCase();
  const named = BY_NAME.get(lower);
  if (named) return named;
  // `.env`, `.env.local`: what a key is kept in, whatever follows the name.
  if (/^\.env(\.|$)/.test(lower)) return SECRET;
  if (/\.(test|spec)\.[^.]+$/.test(lower)) return TEST;
  const dot = lower.lastIndexOf('.');
  // A dotfile with no extension of its own, `.gitignore` or `.npmrc`, configures a tool.
  if (dot === 0) return CONFIG;
  return (dot > 0 && BY_EXTENSION.get(lower.slice(dot + 1))) || PLAIN;
}

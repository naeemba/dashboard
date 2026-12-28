// Every icon the app draws, from Lucide. Named here rather than imported at each call site so the
// whole set is one list to read, and so a screen asks for `icon('rocket')` without knowing which
// library drew it. Each one is stroked in currentColor and takes the colour of the text around it.
import {
  ArrowDownWideNarrow, ArrowLeft, ArrowRight, ArrowUp, Ban, Bitcoin, Bot, Calendar, Check, ChevronDown, ChevronRight, CircleCheck, CircleDashed, CircleDot, Cloud,
  CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Coins, Columns2, Columns3, Copy, CornerLeftUp, createElement,
  DollarSign, Droplet, Ellipsis, Eye, File, FileArchive, FileBraces, FileCheck, FileCode, FileCog, FileImage, FileKey, FileLock, FilePen,
  FileTerminal, FileText, Folder, FolderOpen, FolderPlus, Funnel, GitBranch, GitPullRequest, Globe, GripVertical, Inbox, Keyboard, LayoutDashboard,
  Info, ListOrdered, ListTree, MessageSquare, Milestone, MessageSquareWarning, NotebookPen, OctagonX, TriangleAlert, PanelLeft, Plug, Plus, RefreshCw, Rocket, ScrollText, Search, Settings, SlidersHorizontal, Sun,
  Terminal, Trees, User, X,
  type IconNode,
} from 'lucide';
import { BACKLOG_COLUMN, CANCELLED_COLUMN, DONE_COLUMN, REVIEW_COLUMN, SHIP_COLUMN, TODO_COLUMN } from '../../shared/board/board';
import type { Mode } from '../../shared/keys/modes';

const ICONS = {
  add: Plus,
  assignee: User,
  back: ArrowLeft,
  backlog: Inbox,
  bitcoin: Bitcoin,
  cancelled: Ban,
  board: Columns3,
  claude: Bot,
  calendar: Calendar,
  cloud: Cloud,
  cloudSun: CloudSun,
  collapse: ChevronDown,
  coins: Coins,
  comments: MessageSquare,
  copied: Check,
  copy: Copy,
  display: SlidersHorizontal,
  doing: CircleDot,
  drawer: PanelLeft,
  dollar: DollarSign,
  done: CircleCheck,
  drizzle: CloudDrizzle,
  droplet: Droplet,
  editor: FilePen,
  expand: ChevronRight,
  file: File,
  // A file in the Explorer, by its type (file-icons.ts).
  fileArchive: FileArchive,
  fileCode: FileCode,
  fileConfig: FileCog,
  fileData: FileBraces,
  fileImage: FileImage,
  fileKey: FileKey,
  fileLock: FileLock,
  fileTerminal: FileTerminal,
  fileTest: FileCheck,
  fileText: FileText,
  filter: Funnel,
  fog: CloudFog,
  folder: Folder,
  folderOpen: FolderOpen,
  folderPlus: FolderPlus,
  forward: ArrowRight,
  branch: GitBranch,
  general: LayoutDashboard,
  globe: Globe,
  grip: GripVertical,
  keyboard: Keyboard,
  log: ScrollText,
  milestone: Milestone,
  more: Ellipsis,
  notes: NotebookPen,
  // The feedback section, and its three levels.
  feedback: MessageSquareWarning,
  info: Info,
  warn: TriangleAlert,
  error: OctagonX,
  parent: CornerLeftUp,
  plug: Plug,
  pullRequest: GitPullRequest,
  queues: ListOrdered,
  rain: CloudRain,
  refresh: RefreshCw,
  reset: X,
  search: Search,
  review: Eye,
  send: ArrowUp,
  settings: Settings,
  ship: Rocket,
  snow: CloudSnow,
  split: Columns2,
  sort: ArrowDownWideNarrow,
  storm: CloudLightning,
  subtasks: ListTree,
  sun: Sun,
  terminal: Terminal,
  todo: CircleDashed,
  worktrees: Trees,
} satisfies Record<string, IconNode>;

export type IconName = keyof typeof ICONS;

// Built once per name and cloned after: a board redraw on every arrow key asks for an icon per badge.
const built = new Map<IconName, HTMLElement>();

export function icon(name: IconName): HTMLElement {
  let template = built.get(name);
  if (!template) {
    template = document.createElement('span');
    template.className = 'icon';
    template.append(createElement(ICONS[name], { 'aria-hidden': 'true' }));
    built.set(name, template);
  }
  return template.cloneNode(true) as HTMLElement;
}

// A line of text led by an icon, the shape every badge on a card and every dialog title takes. The
// text sits in a span of its own so a stylesheet can end it in an ellipsis: in a flex row, bare text
// never shrinks and is cut mid-letter instead.
export function labelled(
  tag: 'p' | 'h2', className: string, name: IconName, ...text: (string | Node)[]
): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  const label = document.createElement('span');
  label.append(...text);
  element.append(icon(name), label);
  return element;
}

// Each screen's glyph, wherever it is named: the manager's tab and its sections, a project's views.
// Complete on purpose, so a new mode does not compile until it has one.
export const MODE_GLYPHS: Record<Mode, IconName> = {
  terminals: 'terminal', nvim: 'editor', board: 'board', notes: 'notes', manager: 'general',
  log: 'log', queues: 'queues', feedback: 'feedback', pages: 'fileText', browser: 'globe', files: 'file', more: 'more',
};

// A button holding an icon and a name, the shape every bar of tabs in the app is built from.
export function iconButton(className: string, glyph: IconName, text: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  const name = document.createElement('span');
  name.textContent = text;
  button.append(icon(glyph), name);
  button.addEventListener('click', onClick);
  return button;
}

// The same button with its icon alone, the words its tooltip and the name a screen reader reads.
export function iconOnlyButton(className: string, glyph: IconName, text: string, onClick: () => void): HTMLButtonElement {
  const button = iconButton(className, glyph, text, onClick);
  button.lastElementChild?.remove();
  button.title = text;
  button.setAttribute('aria-label', text);
  return button;
}

// The words a button's tooltip carries when a key does the same: the key too, unless it has none.
export function titleWithKey(text: string, key: string | null): string {
  return key === null ? text : `${text} (${key})`;
}

// A board column's glyph, by what the column means rather than where it sits. Column names are free
// text, so a column this list does not know gets the plain board icon.
const COLUMN_GLYPHS: Record<string, IconName> = {
  [BACKLOG_COLUMN.toLowerCase()]: 'backlog', [TODO_COLUMN.toLowerCase()]: 'todo', doing: 'doing',
  [SHIP_COLUMN.toLowerCase()]: 'ship', [REVIEW_COLUMN.toLowerCase()]: 'review', [DONE_COLUMN.toLowerCase()]: 'done',
  [CANCELLED_COLUMN.toLowerCase()]: 'cancelled',
};

export function columnIcon(name: string): IconName {
  return COLUMN_GLYPHS[name.trim().toLowerCase()] ?? 'board';
}

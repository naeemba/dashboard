import { parse, stringify } from 'yaml';
import { MARKER_LINE } from '../../shared/board/comment-marker.mjs';

// A card file's bytes and the record they hold, in either format (board-decision-11). Plain JavaScript
// so scripts/cards-at.mjs reads cards at a tag with this same code: a second copy of the
// format there would drift, and the first release after it did would list every Done card as new.
// Listing, reading and writing the files, and when a card finished, is board-files.ts's.
//
// - `cards/<id>.json`: the format every card was written in until board-decision-11, read forever.
// - `cards/<id8>-<slug>.md` for an open card and `archive/<YYYY-MM>/<id8>-<slug>.md` for a finished
//   one: YAML front matter holding every field but the notes and the comments, then the notes, then
//   each comment under a marker line. The card is the `id` in its front matter, never the file name.

export const CARDS_FOLDER = 'cards';
export const ARCHIVE_FOLDER = 'archive';
const JSON_SUFFIX = '.json';
export const MARKDOWN_SUFFIX = '.md';

// Paths relative to the board folder, always with `/`. Anything else beside them (the temporary file
// replaceFile writes, a `.broken` one set aside, a README) is not a card.
const CARD_PATH = /^(?:cards\/[^/]+\.(?:json|md)|archive\/[^/]+\/[^/]+\.md)$/;

export function isCardPath(path) {
  return CARD_PATH.test(path);
}

function isMarkdownCardPath(path) {
  return path.endsWith(MARKDOWN_SUFFIX);
}

// The id goes through encodeURIComponent, so a hand-written id with a `/` in it names a file in this
// folder and never one somewhere else. cardFromFile decodes it.
export function cardFileName(id) {
  return `${encodeURIComponent(id)}${JSON_SUFFIX}`;
}

// A Markdown card's path: `cards/` while it is open, `archive/<YYYY-MM>/` from the month in its
// finishedAt. The name says which card it is to a person reading the folder; the reader goes by the id
// inside. The id's first eight characters, the short id the board command takes, then the title as a
// slug: ASCII words, accents dropped, so a name is the same on every file system (macOS stores
// accented names decomposed), cut at a word to SLUG_LENGTH; a title with no ASCII letter gives the
// id alone. `fullId` names it by the whole id instead, for two cards sharing their first eight
// characters (shortIdClashes), so neither name depends on which came first. `copy` is for a name another
// card already took: the whole id with no slug, then `.<copy>` after it from 2 on, until one is free.
// The card name's slug is its own rule: a change to session or branch slugs must not rename card files.
const SHORT_ID_LENGTH = 8;
const SLUG_LENGTH = 60;

export function shortId(id) {
  // By code point: a cut through a surrogate pair is a string encodeURIComponent throws on.
  return Array.from(id).slice(0, SHORT_ID_LENGTH).join('');
}

function slugOf(title) {
  const words = title.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (words.length <= SLUG_LENGTH) return words;
  const lastBreak = words.lastIndexOf('-', SLUG_LENGTH);
  return words.slice(0, lastBreak > 0 ? lastBreak : SLUG_LENGTH);
}

export function markdownCardPath(card, fullId, copy) {
  const slug = copy === undefined ? slugOf(card.title) : '';
  const suffix = copy > 1 ? `.${copy}` : '';
  const name = `${encodeURIComponent(fullId || copy !== undefined ? card.id : shortId(card.id))}${slug === '' ? '' : `-${slug}`}${suffix}${MARKDOWN_SUFFIX}`;
  return `${card.finishedAt === undefined ? CARDS_FOLDER : `${ARCHIVE_FOLDER}/${card.finishedAt.slice(0, 7)}`}/${name}`;
}

// The ids among `ids` whose first eight characters another one shares.
export function shortIdClashes(ids) {
  const counts = new Map();
  for (const id of ids) counts.set(shortId(id), (counts.get(shortId(id)) ?? 0) + 1);
  return new Set(ids.filter((id) => counts.get(shortId(id)) > 1));
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// The record a card file holds. Throws for a file that is not one, so a reader sets it aside and a
// writer leaves it where it is. A JSON card with no id of its own is the id its name carries, as it
// always was; a Markdown one must carry its id, since its name is only the id's first eight characters.
export function cardFromFile(path, text) {
  if (isMarkdownCardPath(path)) return cardFromMarkdown(text);
  const value = JSON.parse(text);
  if (!isRecord(value)) throw new Error(`${path} is not a card`);
  if (typeof value.id === 'string') return value;
  const name = path.slice(path.lastIndexOf('/') + 1, -JSON_SUFFIX.length);
  return { ...value, id: decodeURIComponent(name) };
}

// One file per id. Two files hold one card when a write stopped between writing a card's new file and
// removing its old one, or a branch brought back a file main has replaced. The newer copy wins, by
// `updatedAt` as card merging judges it (board-merge.ts); on a tie the Markdown one, which a conversion
// writes before it removes the JSON; then the first by path, so every machine keeps the same one.
// `files` come in path order; the answer keeps the order each id was first seen in.
export function newestCards(files) {
  const kept = new Map();
  for (const file of files) {
    const current = kept.get(file.card.id);
    if (current === undefined || isNewer(file, current)) kept.set(file.card.id, file);
  }
  return [...kept.values()];
}

function updatedAtOf(file) {
  return typeof file.card.updatedAt === 'string' ? file.card.updatedAt : '';
}

function isNewer(candidate, current) {
  if (updatedAtOf(candidate) !== updatedAtOf(current)) return updatedAtOf(candidate) > updatedAtOf(current);
  return isMarkdownCardPath(candidate.path) && !isMarkdownCardPath(current.path);
}

// The fields every card has today, in the order a reader of the page wants them. A field outside this
// list (a hand-written one) follows in name order, so the same card always gives the same bytes.
const FIELD_ORDER = ['id', 'title', 'column', 'order', 'priority', 'milestone', 'parent', 'branch', 'pullRequest', 'assignee', 'agent', 'createdAt', 'updatedAt', 'finishedAt'];
const BODY_FIELDS = ['notes', 'comments'];
// lineWidth 0: never fold a long title over two lines. Every other option is yaml's default, pinned by
// the lockfile; the round trip over this repository's own cards is what notices a version that moves.
const YAML_OPTIONS = { lineWidth: 0 };

// A comment starts at a line that is exactly its marker (MARKER_LINE), an HTML comment so GitHub shows none of it.
// Its `at` goes in as it is when it reads as a timestamp, and as a JSON string otherwise, with `>`
// escaped so the marker cannot end early.
const PLAIN_AT = /^[\w:.+-]+$/;
// A line of a note or a comment that would read as a marker, or as one escaped: it is written with one
// more `\` in front, and read with one fewer, so a note may hold any line at all.
const MARKER_LIKE_LINE = /^\\*<!-- comment(?: .+)? -->$/;
const ESCAPED_MARKER_LINE = /^\\+<!-- comment(?: .+)? -->$/;

function markerOf(at) {
  if (at === undefined) return '<!-- comment -->';
  return `<!-- comment ${PLAIN_AT.test(at) ? at : JSON.stringify(at).replaceAll('>', '\\u003e')} -->`;
}

function atOf(written) {
  if (written === undefined) return undefined;
  return written.startsWith('"') ? JSON.parse(written) : written;
}

function escaped(text) {
  return text.split('\n').map((line) => (MARKER_LIKE_LINE.test(line) ? `\\${line}` : line)).join('\n');
}

function unescaped(lines) {
  return lines.map((line) => (ESCAPED_MARKER_LINE.test(line) ? line.slice(1) : line)).join('\n');
}

// The page a card is written as:
//
//   ---
//   <front matter>
//   ---
//
//   <notes>
//
//   <!-- comment 2026-12-19T16:45:00.956Z -->
//
//   <comment>
//
// Every blank line drawn there is the writer's own, exactly one, and the reader takes exactly one back
// where it finds one, so text that starts or ends with blank lines, or has none, comes back as it was.
// A card with no notes and no comments ends at its front matter. An empty comment list is the same as
// none, as the board already reads it. Text is kept byte for byte, `\r` included, in a file whose own
// lines end in LF; it is never read as Markdown, only split at marker lines.
export function cardToMarkdown(card) {
  const names = [
    ...FIELD_ORDER.filter((name) => name in card),
    ...Object.keys(card).filter((name) => !FIELD_ORDER.includes(name) && !BODY_FIELDS.includes(name)).sort(),
  ].filter((name) => card[name] !== undefined);
  const fields = Object.fromEntries(names.map((name) => [name, card[name]]));
  const comments = (card.comments ?? []).map((comment) => `\n\n${markerOf(comment.at)}\n\n${escaped(comment.body)}`);
  const body = escaped(card.notes) + comments.join('');
  return `---\n${stringify(fields, YAML_OPTIONS)}---\n${body === '' ? '' : `\n${body}\n`}`;
}

// The front matter ends at the first line that is `---`. A note's own `---` lines come after it, so
// they never end it; and yaml writes a multi-line value indented, so none of its lines is `---` either.
const FRONT_MATTER = /^---\n(?:([\s\S]*?)\n)?---(?:\n|$)/;

export function cardFromMarkdown(written) {
  // A checkout that turned every line into CRLF (Windows' core.autocrlf, in a project with no
  // .gitattributes saying otherwise) is read as the LF file it was written as.
  const text = written.startsWith('---\r\n') ? written.replaceAll('\r\n', '\n') : written;
  const match = FRONT_MATTER.exec(text);
  if (match === null) throw new Error('a Markdown card starts with front matter between two --- lines');
  // logLevel 'error': a YAML error still throws, and a warning (an unknown tag) is not printed.
  const fields = parse(match[1] ?? '', { logLevel: 'error' });
  if (!isRecord(fields) || typeof fields.id !== 'string') throw new Error('a Markdown card\'s front matter has its id');
  const rest = text.slice(match[0].length);
  const body = rest.slice(rest.startsWith('\n') ? 1 : 0, rest.endsWith('\n') ? -1 : undefined);

  const sections = [{ at: undefined, lines: [] }];
  for (const line of body.split('\n')) {
    const marker = MARKER_LINE.exec(line);
    if (marker === null) sections.at(-1).lines.push(line);
    else sections.push({ at: atOf(marker[1]), lines: [] });
  }
  sections.forEach(({ lines }, index) => {
    if (index > 0 && lines[0] === '') lines.shift();
    if (index < sections.length - 1 && lines.at(-1) === '') lines.pop();
  });

  // The notes and comments are the body's, even when a hand edit put either in the front matter.
  const card = Object.fromEntries(Object.entries(fields).filter(([name]) => !BODY_FIELDS.includes(name)));
  const comments = sections.slice(1).map(({ at, lines }) => (at === undefined ? { body: unescaped(lines) } : { at, body: unescaped(lines) }));
  return { ...card, notes: unescaped(sections[0].lines), ...(comments.length > 0 ? { comments } : {}) };
}

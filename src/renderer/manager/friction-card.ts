import { baseName } from '../../shared/app/base-name';
import { ranked, type SearchRow } from '../../shared/app/fuzzy';
import { addCard, backlogColumnIndex, isFinishedColumn, setNotes, type Board } from '../../shared/board/board';
import { rowTitle, seenText } from '../../shared/friction/friction-list';
import type { CardLink, FrictionGroup } from '../../shared/friction/friction-triage';

// The Feedback section's link picker (docs/friction): every card of every open board, and a new card
// made from the entry on any of them, as rows the arrows walk.

export type LinkChoice = { kind: 'card'; card: CardLink } | { kind: 'new'; project: string };
export type OpenBoard = { project: { name: string; path: string }; board: Board | null };

// The cards matching what is typed, tightest first, each with its project and column, then a row
// for each board a new card can be made on, the entry's own project first. A finished card is listed only once
// something is typed: hundreds of Done cards would bury the new-card rows.
export function linkRows(boards: readonly OpenBoard[], query: string, entryProject: string | undefined): SearchRow<LinkChoice>[] {
  const searching = query.trim() !== '';
  const cards = boards.flatMap(({ project, board }) => (board?.columns ?? []).flatMap((column, index) => (
    searching || !isFinishedColumn(board!, index) ? column.cards.map((card) => ({ project, column: column.name, card })) : [])));
  const matched = ranked(cards, ({ project, column, card }) => `${card.title} ${project.name} ${column}`, query)
    .map(({ project, column, card }): SearchRow<LinkChoice> => ({
      name: card.title, detail: `${project.name} · ${column}`, choice: { kind: 'card', card: { id: card.id, project: project.path } },
    }));
  // A board that could not be read gets no new-card row: it could only fail.
  const ownFirst = boards.filter((open): open is OpenBoard & { board: Board } => open.board !== null).sort((one, other) => Number(other.project.path === entryProject) - Number(one.project.path === entryProject));
  const making = ownFirst.map(({ project, board }): SearchRow<LinkChoice> => ({
    name: `New card in ${project.name}…`, detail: `made from this entry, in ${board.columns[backlogColumnIndex(board)].name}`, choice: { kind: 'new', project: project.path }, className: 'picker-new',
  }));
  return [...matched, ...making];
}

// The longest a new card's title is: an agent's paragraph is the description, not the title.
const TITLE_LIMIT = 100;

// The board with a card made from the group at the bottom of the column new cards go to: its title the row's, cut to
// TITLE_LIMIT, its description what an opened row says.
export function withCardFrom(board: Board, id: string, group: FrictionGroup): Board {
  const { latest } = group;
  const line = rowTitle(latest).split('\n')[0];
  const title = line.length > TITLE_LIMIT ? `${line.slice(0, TITLE_LIMIT - 1)}…` : line;
  const added = addCard(board, { column: backlogColumnIndex(board), card: 0 }, id, title);
  const seen = seenText(group, (time) => time);
  const notes = [
    `From the friction log, entry ${group.id} (${latest.kind}, ${latest.level}), seen ${seen}, last ${latest.time}`
      + `${latest.project === undefined ? '' : ` in ${baseName(latest.project)}`}.`,
    ...(latest.command === undefined ? [] : ['', `Call: ${latest.command}`]),
    '', latest.text,
  ].join('\n');
  return setNotes(added.board, added.selection, notes).board;
}

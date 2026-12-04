import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Board } from '../../shared/board/board';
import {
  linkedCard, parseTriageRecords, TRIAGE_FILE, type LinkedCard, type Triage, type TriageRecords,
} from '../../shared/friction/friction-triage';
import { orMissing } from '../app/missing-file';
import { replaceFile } from '../app/replace-file';
import { peekBoard } from '../board/board-store';

// The triage file on disk (docs/friction), beside the friction log in the app's userData folder. Two
// writers, as the log has: main for the Feedback section, `dashboard feedback link|handled` in the
// agent's process. Both go through changeTriage.

const triagePath = (userData: string) => path.join(userData, TRIAGE_FILE);

export function readTriageRecords(userData: string): TriageRecords {
  return parseTriageRecords(orMissing(() => readFileSync(triagePath(userData), 'utf8')) ?? '{}');
}

// The records, and each linked card's title and column as its board has it now: one read of each
// project's board however many entries name it. A card no board has is left out.
export function readTriage(userData: string, board: (project: string) => Board | null = peekBoard): Triage {
  const records = readTriageRecords(userData);
  const boards = new Map<string, Board | null>();
  const cards: Record<string, LinkedCard> = {};
  for (const { card } of Object.values(records)) {
    if (card === undefined) continue;
    if (!boards.has(card.project)) boards.set(card.project, board(card.project));
    const found = linkedCard(boards.get(card.project)!, card.id);
    if (found !== undefined) cards[card.id] = found;
  }
  return { records, cards };
}

// Read, changed and written whole through a rename, so a reader never meets half a file.
// ponytail: no lock, so a tick in the app and a link from the command in the same instant can lose
// one of the two; a lock file if that is ever seen.
export function changeTriage(userData: string, change: (records: TriageRecords) => TriageRecords): void {
  replaceFile(triagePath(userData), `${JSON.stringify(change(readTriageRecords(userData)), null, 2)}\n`);
}

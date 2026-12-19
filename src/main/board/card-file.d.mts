import type { Card } from '../../shared/board/board';

// A card as its file holds it: the card, the column it is in and its place there, and for a finished
// card when it finished, which names its archive month (board-files.ts).
export type StoredCard = Card & { column: string; order: number; finishedAt?: string };
// What a card file reads back as, before board-store.ts decides what any of it means.
export type CardRecord = Record<string, unknown> & { id: string };
export type CardFile = { path: string; card: CardRecord };

export declare const CARDS_FOLDER: string;
export declare const ARCHIVE_FOLDER: string;
export declare const MARKDOWN_SUFFIX: string;
export declare function cardFileName(id: string): string;
export declare function shortId(id: string): string;
export declare function markdownCardPath(card: StoredCard, fullId: boolean, titled?: boolean): string;
export declare function shortIdClashes(ids: readonly string[]): Set<string>;
export declare function isCardPath(path: string): boolean;
export declare function cardFromFile(path: string, text: string): CardRecord;
export declare function newestCards<File extends CardFile>(files: readonly File[]): File[];
export declare function cardToMarkdown(card: StoredCard): string;
export declare function cardFromMarkdown(text: string): CardRecord;

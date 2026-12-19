import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { cardFromFile, cardFromMarkdown, cardToMarkdown, isCardPath, newestCards, type StoredCard } from './card-file.mjs';

// The Markdown card format (board-decision-11): every card gives the same bytes every time, and the
// bytes give back the card it was, whatever its notes and comments hold.

const BOARD = fileURLToPath(new URL('../../../.dashboard/board', import.meta.url));

function card(fields: Partial<StoredCard> = {}): StoredCard {
  return { id: 'a1b2c3d4-0000-4000-8000-000000000000', title: 'A card', notes: '', priority: 'medium', parent: null, column: 'Backlog', order: 1, ...fields };
}

// Both ways: the card through its bytes is the same card, and its bytes through the card are the same bytes.
function roundTrips(stored: StoredCard): string {
  const text = cardToMarkdown(stored);
  const read = cardFromMarkdown(text);
  expect(read).toStrictEqual(stored);
  expect(cardToMarkdown(read as StoredCard)).toBe(text);
  return text;
}

// Every card file in this repository's own board, in whichever format it is kept.
function repositoryCards(): { path: string; text: string }[] {
  const listed = (folder: string): string[] => {
    try {
      return readdirSync(join(BOARD, folder)).map((name) => `${folder}/${name}`);
    } catch {
      return [];
    }
  };
  const months = listed('archive');
  return [...listed('cards'), ...months.flatMap(listed)]
    .filter(isCardPath)
    .map((path) => ({ path, text: readFileSync(join(BOARD, path), 'utf8') }));
}

describe('the cards of this repository', () => {
  it('come back from Markdown as the same record, and the Markdown back as the same bytes', () => {
    const files = repositoryCards();
    expect(files.length).toBeGreaterThan(0);
    for (const { path, text } of files) {
      const record = cardFromFile(path, text) as StoredCard;
      if (path.endsWith('.md')) expect(cardToMarkdown(record), path).toBe(text);
      const markdown = cardToMarkdown(record);
      expect(cardFromMarkdown(markdown), path).toStrictEqual(record);
      expect(cardToMarkdown(cardFromMarkdown(markdown) as StoredCard), path).toBe(markdown);
    }
  });
});

describe('a card as Markdown', () => {
  it('is front matter in a fixed order, the notes, then each comment under its marker', () => {
    const text = roundTrips(card({
      notes: 'The notes.',
      branch: 'fix-login',
      pullRequest: 12,
      createdAt: '2026-12-19T16:39:10.406Z',
      updatedAt: '2026-12-19T16:45:00.956Z',
      comments: [{ at: '2026-12-19T16:45:00.956Z', body: 'First.' }, { at: '2026-12-19T17:00:00.000Z', body: 'Second.' }],
    }));
    expect(text).toBe([
      '---',
      'id: a1b2c3d4-0000-4000-8000-000000000000',
      'title: A card',
      'column: Backlog',
      'order: 1',
      'priority: medium',
      'parent: null',
      'branch: fix-login',
      'pullRequest: 12',
      'createdAt: 2026-12-19T16:39:10.406Z',
      'updatedAt: 2026-12-19T16:45:00.956Z',
      '---',
      '',
      'The notes.',
      '',
      '<!-- comment 2026-12-19T16:45:00.956Z -->',
      '',
      'First.',
      '',
      '<!-- comment 2026-12-19T17:00:00.000Z -->',
      '',
      'Second.',
      '',
    ].join('\n'));
  });

  it('is the same bytes whatever order the record\'s fields came in, a hand-written field last', () => {
    const fields = card({ updatedAt: '2026-12-19T16:45:00.956Z', branch: 'b' });
    const shuffled = Object.fromEntries(Object.entries({ ...fields, extra: 'kept' }).reverse()) as StoredCard;
    expect(cardToMarkdown(shuffled)).toBe(cardToMarkdown({ ...fields, extra: 'kept' } as StoredCard));
    expect(cardToMarkdown(shuffled)).toContain('updatedAt: 2026-12-19T16:45:00.956Z\nextra: kept\n---\n');
  });

  it('ends at its front matter with no notes and no comments', () => {
    expect(roundTrips(card())).toMatch(/\nparent: null\n---\n$/);
  });

  it('keeps an empty note above a comment, and an empty comment', () => {
    roundTrips(card({ comments: [{ at: '2026-12-19T16:45:00.956Z', body: '' }] }));
    roundTrips(card({ comments: [{ at: '1', body: '' }, { at: '2', body: '' }, { at: '3', body: 'last' }] }));
  });

  it('reads an empty comment list as none, the way the board does', () => {
    expect(cardFromMarkdown(cardToMarkdown(card({ comments: [] })))).toStrictEqual(card());
  });

  it('keeps blank lines at either end of a note or a comment, a trailing newline, and none', () => {
    for (const text of ['\n', '\n\n', 'ends with one\n', 'ends with two\n\n', '\nstarts with one', '\n\nboth\n\n', 'none']) {
      roundTrips(card({ notes: text, comments: [{ at: '2026-12-19T16:45:00.956Z', body: text }, { at: '2026-12-19T17:00:00.000Z', body: text }] }));
      roundTrips(card({ notes: text }));
    }
  });

  it('keeps a note and a comment that hold a marker line, escaped so neither splits', () => {
    const marker = '<!-- comment 2026-12-19T16:45:00.956Z -->';
    const lines = [marker, '<!-- comment -->', `\\${marker}`, `\\\\${marker}`, '<!-- comment "a b" -->', ` ${marker}`].join('\n');
    const text = roundTrips(card({ notes: `before\n${lines}\nafter`, comments: [{ at: '2026-12-19T16:45:00.956Z', body: lines }] }));
    expect(text).toContain(`\nbefore\n\\${marker}\n\\<!-- comment -->\n\\\\${marker}\n\\\\\\${marker}\n`);
    expect(text.split('\n').filter((line) => line.startsWith('<!-- comment'))).toEqual([marker]);
  });

  it('keeps a comment whose time is missing, or not a timestamp, without ending its marker early', () => {
    const text = roundTrips(card({ comments: [{ body: 'no time' }, { at: 'last tuesday --> "really"\nyes', body: 'odd time' }, { at: '', body: 'empty' }] }));
    expect(text).toContain('\n<!-- comment -->\n');
    expect(text).toContain('\n<!-- comment "last tuesday --\\u003e \\"really\\"\\nyes" -->\n');
  });

  it('keeps --- lines in a note, front-matter-like ones at its start too', () => {
    roundTrips(card({ notes: '---\nid: not-this-one\ntitle: nor this\n---\nBody\n---\n' }));
    roundTrips(card({ title: 'Has\n---\nin it' }));
  });

  it('keeps unicode and right-to-left text', () => {
    roundTrips(card({ title: 'שלום: عالم 👋🏽', notes: 'עברית ו-English‏ mixed — ünïcödé 中文', comments: [{ at: '2026-12-19T16:45:00.956Z', body: 'مرحبا‮' }] }));
  });

  it('keeps CRLF and lone carriage returns byte for byte', () => {
    roundTrips(card({ title: 'a\r\nb', notes: 'one\r\ntwo\r\n\r\n<!-- comment 1 -->\r\nthree\r', comments: [{ at: '1', body: '\r\n' }] }));
  });

  it('keeps a title with quotes, colons and words YAML would read as something else', () => {
    for (const title of ['He said "yes": it\'s done: #1', 'null', 'true', '123', '- item', '# heading', ' padded ', 'a: b', '[x]', '{y}', '\'single\'']) {
      roundTrips(card({ title }));
    }
  });

  it('keeps a null field null and leaves an absent one absent', () => {
    const read = cardFromMarkdown(roundTrips(card({ parent: null })));
    expect(read.parent).toBeNull();
    for (const field of ['createdAt', 'updatedAt', 'branch', 'pullRequest', 'comments']) expect(field in read).toBe(false);
    expect(cardToMarkdown({ ...card(), branch: undefined })).toBe(cardToMarkdown(card()));
  });
});

describe('reading a Markdown card', () => {
  it('takes a file with no newline after its front matter, or after its last line', () => {
    expect(cardFromMarkdown('---\nid: x\ntitle: T\n---')).toStrictEqual({ id: 'x', title: 'T', notes: '' });
    expect(cardFromMarkdown('---\nid: x\n---\n\nnotes')).toStrictEqual({ id: 'x', notes: 'notes' });
  });

  it('reads a file a Windows checkout turned into CRLF as the file that was written', () => {
    const text = cardToMarkdown(card({ notes: 'one\ntwo', comments: [{ at: '1', body: 'three\n' }] }));
    expect(cardFromMarkdown(text.replaceAll('\n', '\r\n'))).toStrictEqual(cardFromMarkdown(text));
  });

  it('takes the notes and comments from the body only', () => {
    expect(cardFromMarkdown('---\nid: x\nnotes: front\ncomments: []\n---\n\nbody\n')).toStrictEqual({ id: 'x', notes: 'body' });
  });

  it('throws for a file that is not a card', () => {
    for (const text of ['', 'no front matter', '---\nid: x\n', '---\nid: [x\n---\n', '---\n- a list\n---\n', '---\ntitle: no id\n---\n', '---\nid: 7\n---\n', '---\nid: x\nid: y\n---\n', '---\nid: x\n---\n\n<!-- comment "unclosed -->\n']) {
      expect(() => cardFromMarkdown(text), JSON.stringify(text)).toThrow();
    }
  });
});

describe('card files', () => {
  it('are cards/*.json, cards/*.md and archive/<month>/*.md, nothing beside them', () => {
    expect(['cards/a.json', 'cards/a1b2c3d4-x.md', 'archive/2026-12/a1b2c3d4-x.md'].every(isCardPath)).toBe(true);
    expect(['cards/a.json.broken', 'cards/a.md.1.tmp', 'archive/a.md', 'archive/2026-12/a.json', 'columns.json', 'cards/sub/a.md'].some(isCardPath)).toBe(false);
  });

  it('read a JSON card with no id as the id its name carries', () => {
    expect(cardFromFile('cards/..%2Fx.json', '{"title":"T"}')).toStrictEqual({ title: 'T', id: '../x' });
    expect(() => cardFromFile('cards/x.json', '[]')).toThrow();
  });
});

describe('two files with one id', () => {
  const at = (path: string, updatedAt?: string) => ({ path, card: { id: 'same', ...(updatedAt === undefined ? {} : { updatedAt }) } });

  it('keep the copy changed last', () => {
    expect(newestCards([at('archive/2026-12/same.md', '2026-12-01'), at('cards/same.json', '2026-12-02')])).toEqual([at('cards/same.json', '2026-12-02')]);
    expect(newestCards([at('cards/same.json', '2026-12-02'), at('cards/same.md', '2026-12-01')])).toEqual([at('cards/same.json', '2026-12-02')]);
  });

  it('keep the Markdown one on a tie, then the first by path', () => {
    expect(newestCards([at('cards/same.json', '2026-12-01'), at('cards/same.md', '2026-12-01')])).toEqual([at('cards/same.md', '2026-12-01')]);
    expect(newestCards([at('cards/same.json'), at('cards/same.md')])).toEqual([at('cards/same.md')]);
    expect(newestCards([at('archive/2026-12/same.md'), at('cards/same.md')])).toEqual([at('archive/2026-12/same.md')]);
  });
});

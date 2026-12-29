import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { newColumn } from '../../shared/board/board';
import { TRIAGE_FILE, withHandled, withLink } from '../../shared/friction/friction-triage';
import { temporaryFolder } from '../testing/temporary-folder';
import { changeTriage, readTriage, readTriageRecords } from './friction-triage-store';

const board = { columns: [newColumn('Done', [{ id: 'c1', title: 'Fix', notes: '', priority: 'medium' as const, parent: null }])] };

describe('the triage file', () => {
  it('is empty before anything is written, and reads back each change', () => {
    const userData = temporaryFolder('triage-');
    expect(readTriageRecords(userData)).toEqual({});
    changeTriage(userData, (records) => withLink(records, 'a', { id: 'c1', project: '/p' }));
    changeTriage(userData, (records) => withHandled(records, 'b', '2026-12-04T00:00:00Z'));
    expect(JSON.parse(readFileSync(path.join(userData, TRIAGE_FILE), 'utf8'))).toEqual({
      a: { card: { id: 'c1', project: '/p' } }, b: { handled: '2026-12-04T00:00:00Z' },
    });
  });

  it('names each linked card as its board has it, reading each board once', () => {
    const userData = temporaryFolder('triage-');
    writeFileSync(path.join(userData, TRIAGE_FILE), JSON.stringify({
      a: { card: { id: 'c1', project: '/p' } }, b: { card: { id: 'c9', project: '/p' } }, c: { handled: 'then' },
    }));
    const read: string[] = [];
    const triage = readTriage(userData, (project) => { read.push(project); return board; });
    expect(triage.cards).toEqual({ c1: { title: 'Fix', column: 'Done', finished: true } });
    expect(read).toEqual(['/p']);
  });
});

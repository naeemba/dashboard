import { chmodSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { describe, expect, it } from 'vitest';
import { notesPath, readNotes, writeNotes } from './notes-store';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesOnly } from '../testing/windows-skips';

function project(): string {
  return temporaryFolder('dashboard-notes-');
}

describe('the notes file', () => {
  it('is an empty page on a project that has never had one', () => {
    expect(readNotes(project())).toBe('');
  });

  it('reads back what was written, including the blank page you emptied it to', () => {
    const projectPath = project();
    writeNotes(projectPath, 'buy milk\n');
    expect(readNotes(projectPath)).toBe('buy milk\n');
    writeNotes(projectPath, '');
    expect(readNotes(projectPath)).toBe('');
  });

  it('makes .dashboard on the way, so the first thing you type is what creates it', () => {
    const projectPath = project();
    writeNotes(projectPath, 'first');
    expect(readFileSync(notesPath(projectPath), 'utf8')).toBe('first');
  });

  // Anything that is not "no file" is a failure the screen has to hear about. Answer '' here and the
  // box blanks, then saves the blank back over whatever was really on disk.
  it('throws rather than reading an empty page when the name is a folder', () => {
    const projectPath = project();
    mkdirSync(notesPath(projectPath), { recursive: true });
    expect(() => readNotes(projectPath)).toThrow();
  });

  posixModesOnly('leaves the old page whole when the new one cannot be written', () => {
    const projectPath = project();
    writeNotes(projectPath, 'the page that was there\n');
    // A folder that takes no new file: the temporary file cannot be made, so nothing replaces
    // notes.md and what was there is still all of it.
    const folder = dirname(notesPath(projectPath));
    chmodSync(folder, 0o500);
    try {
      expect(() => writeNotes(projectPath, 'half a p')).toThrow();
    } finally {
      chmodSync(folder, 0o700);
    }
    expect(readNotes(projectPath)).toBe('the page that was there\n');
  });
});

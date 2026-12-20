import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  dropWrittenFiles, editorSocket, keptEditorSocket, nvimFromOutput, openFileArguments, openFileInEditor, openPrompt, openScrollback,
  readPrompt, savedPrompt, scrollbackFile, tabArguments, wipeArguments, writePrompt,
} from './nvim-remote';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsOnly } from '../testing/windows-skips';

describe('nvimFromOutput', () => {
  it('takes the path the shell printed', () => {
    expect(nvimFromOutput('/opt/homebrew/bin/nvim\n')).toBe('/opt/homebrew/bin/nvim');
  });

  // A login shell reads the rc files, and an rc file that greets you prints before the answer does.
  it('takes the last line, past whatever the rc files said first', () => {
    expect(nvimFromOutput('nvm: using node 22\nwelcome back\n/usr/local/bin/nvim\n'))
      .toBe('/usr/local/bin/nvim');
  });

  it('reads a shell that printed nothing as no nvim', () => {
    expect(nvimFromOutput('')).toBeNull();
    expect(nvimFromOutput('\n  \n')).toBeNull();
  });
});

describe('editorSocket and scrollbackFile', () => {
  // Two projects open at once must not answer for each other, and neither must two copies of the app
  // sharing one temp folder — a dev build beside the installed one.
  it('gives each slot its own socket, under this process', () => {
    expect(editorSocket('/tmp', 0)).not.toBe(editorSocket('/tmp', 1));
    expect(editorSocket('/tmp', 0)).toContain(String(process.pid));
  });

  // The next launch reaches the nvim the host kept by working out the same name again; another user
  // data, or another project, must not.
  it('names a kept editor for its project and user data, the same every launch', () => {
    const kept = keptEditorSocket('linux', '/home/me/.config/Dashboard', '/work/app');
    expect(kept).toBe(keptEditorSocket('linux', '/home/me/.config/Dashboard', '/work/app'));
    expect(path.dirname(kept)).toBe(path.join('/home/me/.config/Dashboard', 'pane-host'));
    expect(kept).not.toContain(String(process.pid));
    expect(keptEditorSocket('linux', '/home/me/.config/Dashboard', '/work/other')).not.toBe(kept);
    expect(keptEditorSocket('win32', 'C:\\Users\\me\\Dashboard', '/work/app'))
      .not.toBe(keptEditorSocket('win32', 'C:\\Users\\me\\Dashboard-dev', '/work/app'));
  });

  // macOS holds a unix socket's path to 103 bytes, and nvim cannot listen on a longer one.
  it('fits a kept editor\'s socket under a macOS user data for a 29-character user name', () => {
    const userData = `/Users/${'u'.repeat(29)}/Library/Application Support/Dashboard`;
    expect(Buffer.byteLength(keptEditorSocket('darwin', userData, '/work/app'))).toBeLessThanOrEqual(103);
  });

  // Five panes sharing one filename is nvim reloading the same buffer over the transcript you opened
  // a moment ago, instead of putting the two side by side.
  it('gives each pane of a project its own file', () => {
    expect(scrollbackFile('/tmp', 0, 0)).not.toBe(scrollbackFile('/tmp', 0, 1));
    expect(scrollbackFile('/tmp', 0, 0)).not.toBe(scrollbackFile('/tmp', 1, 0));
    expect(scrollbackFile('/tmp', 0, 0)).toContain(String(process.pid));
  });
});

describe('wipeArguments', () => {
  it('wipes the file before it is dropped again, so an edited copy cannot refuse', () => {
    expect(wipeArguments('/tmp/one.sock', '/tmp/scrollback.txt')).toEqual([
      '--server', '/tmp/one.sock', '--remote-expr',
      "execute('silent! bwipeout! ' .. fnameescape('/tmp/scrollback.txt'))",
    ]);
  });

  // The path goes inside a vimscript string. Left alone, a quote in it ends the string early and the
  // rest of the path is read as code.
  it("doubles a quote in the path, the way vimscript wants it", () => {
    expect(wipeArguments('/tmp/one.sock', "/tmp/it's/scrollback.txt")[3])
      .toBe("execute('silent! bwipeout! ' .. fnameescape('/tmp/it''s/scrollback.txt'))");
  });
});

describe('tabArguments', () => {
  it('asks for a tab, not an edit of what you were writing', () => {
    expect(tabArguments('/tmp/one.sock', '/tmp/scrollback.txt'))
      .toEqual(['--server', '/tmp/one.sock', '--remote-tab', '/tmp/scrollback.txt']);
  });
});

describe('openFileArguments', () => {
  it('drops the file and puts the cursor on the line and column the pane named', () => {
    expect(openFileArguments('/tmp/s.sock', '/p/a.ts', 42, 7)).toEqual([
      '--server', '/tmp/s.sock', '--remote-expr',
      "execute(['drop ' .. fnameescape('/p/a.ts'), 'call cursor(42, 7)', 'normal! zz'])",
    ]);
  });

  it('starts at the first column when the pane named only a line', () => {
    expect(openFileArguments('/s', '/a.ts', 3)[3]).toContain("'call cursor(3, 1)'");
  });

  it('leaves the cursor alone when there is no line', () => {
    expect(openFileArguments('/s', '/a.ts')[3]).toBe("execute(['drop ' .. fnameescape('/a.ts')])");
  });

  // The path sits inside a vimscript string, so a quote in it must not end the string early.
  it('doubles a quote in the path', () => {
    expect(openFileArguments('/s', "/it's.ts")[3]).toContain("fnameescape('/it''s.ts')");
  });
});

describe('savedPrompt', () => {
  // The newline nvim adds on write is not a change; read as one, every return would undo your typing.
  it('reads the text it wrote, saved back with a newline, as nothing new', () => {
    expect(savedPrompt('fix the bug\n', 'fix the bug')).toBeNull();
    expect(savedPrompt('fix the bug', 'fix the bug')).toBeNull();
  });

  it('answers what was saved, without the newline nvim ends it with', () => {
    expect(savedPrompt('fix the bug\nand test it\n', 'fix the bug')).toBe('fix the bug\nand test it');
  });

  it('keeps a blank line you ended it with on purpose', () => {
    expect(savedPrompt('fix it\n\n', 'fix it')).toBe('fix it\n');
  });

  // nvim on Windows saves a file it read as `dos` with \r\n; read as a change, it replaces the box.
  it('reads carriage returns nvim on Windows saved as nothing new', () => {
    expect(savedPrompt('fix the bug\r\n', 'fix the bug')).toBeNull();
    expect(savedPrompt('fix the bug\r\nand test it\r\n', 'x')).toBe('fix the bug\nand test it');
  });
});

describe('readPrompt', () => {
  afterEach(() => dropWrittenFiles());
  const folder = () => temporaryFolder('dashboard-prompt-test-');

  // The second read answering null is what stops a later return from putting the saved text back
  // over what you typed into the box since.
  it('answers what was saved once, then nothing until it is saved again', async () => {
    const file = await writePrompt(folder(), 1, 'a');
    writeFileSync(file, 'b\n');
    expect(await readPrompt(1)).toBe('b');
    expect(await readPrompt(1)).toBeNull();
  });

  it('answers nothing for a slot that never wrote a prompt', async () => {
    expect(await readPrompt(99)).toBeNull();
  });

  it('answers nothing once the file is gone', async () => {
    const file = await writePrompt(folder(), 2, 'a');
    rmSync(file);
    expect(await readPrompt(2)).toBeNull();
  });
});

// A refusal is a notice on the status bar and a failure an error, so which one each early return answers
// is the point. A fake shell stands in for yours: one that finds no nvim, then one that does.
describe('a hand-over that does not reach nvim', () => {
  const editor = (shellCommand: string, slot = 1, temporaryDirectory = os.tmpdir()) => (
    { temporaryDirectory, shellCommand, slot, socket: '/nowhere.sock' }
  );
  const shell = (name: string, body: string): string => {
    const file = path.join(temporaryFolder('dashboard-handover-test-'), name);
    writeFileSync(file, `#!/bin/sh\n${body}\n`, { mode: 0o700 });
    return file;
  };

  // The manager's terminals have no nvim: each hand-over is refused at once, not after the socket wait.
  it('refuses the manager\'s scrollback, prompt and file without waiting for an editor', async () => {
    const manager = editor('/bin/sh', MANAGER_SLOT);
    expect(await openScrollback(manager, 1, 'text'))
      .toEqual({ refused: 'the manager has no nvim, so there is nowhere to open the scrollback' });
    expect(await openPrompt(manager, 'text')).toHaveProperty('refused');
    expect(await openFileInEditor(manager, '/etc/hosts')).toHaveProperty('refused');
  });

  posixCommandsOnly('refuses a pipe rather than leaving nvim waiting on its writer', async () => {
    const pipe = path.join(temporaryFolder('dashboard-handover-test-'), 'pipe');
    execFileSync('mkfifo', [pipe]);
    expect(await openFileInEditor(editor('/bin/sh'), pipe))
      .toEqual({ refused: 'pipe is a pipe, a socket or a device, not a file, so nvim cannot open it' });
  });

  // Before the next: a shell that finds nvim is remembered for the rest of the file, one that finds none is not.
  it.skipIf(process.platform === 'win32')('refuses when nvim is not on your PATH', async () => {
    expect(await openFileInEditor(editor(shell('no-nvim', 'exit 0')), '/etc/hosts'))
      .toEqual({ refused: 'nvim is not on your PATH, so there is nowhere to open hosts' });
  });

  it.skipIf(process.platform === 'win32')('fails when the file it hands over cannot be written', async () => {
    const answer = await openScrollback(editor(shell('has-nvim', 'echo /bin/true'), 1, '/nowhere/at/all'), 1, 'text');
    expect(answer).toMatchObject({ failed: expect.stringMatching(/^could not write the scrollback: /) });
  });
});

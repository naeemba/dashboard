import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { EDITOR_INDEX, PANEL_INDEX, terminalId } from '../../shared/panes/terminals';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { liveOwnPane, livePane } from './own-pane';
import { parseSessionCommand, type SessionCommand } from './session-cli';

// web was slot 3 when its shells were spawned; a project before it closed, and it is slot 2 now.
const ports = { slotOfProject: (folder: string) => (folder === '/work/web' ? 2 : -1) };

function command(words: string[]): SessionCommand {
  const parsed = parseSessionCommand(words);
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.command;
}

describe('liveOwnPane', () => {
  it('reads the asker\'s own pane as this run numbers it', () => {
    expect(liveOwnPane(ports, command(['notify', '3:1', 'done']), '/work/web')).toMatchObject({ kind: 'notify', id: '2:1' });
    expect(liveOwnPane(ports, command(['ci', '3:1', 'wait', '42']), '/work/web')).toMatchObject({ kind: 'ci-wait', id: '2:1' });
    expect(liveOwnPane(ports, command(['landed', '--branch', 'fix', '--from', '3:1']), '/work/web')).toMatchObject({ from: '2:1' });
    expect(liveOwnPane(ports, command(['conflicted', 'fix', '12', '--from', '3:1']), '/work/web')).toMatchObject({ from: '2:1' });
  });

  it('reads failed off the project it names itself', () => {
    const failed = command(['failed', '3:1', '--project', '/work/web', '--error', 'server_error']);
    expect(liveOwnPane(ports, failed, undefined)).toMatchObject({ id: '2:1' });
  });

  it('leaves an id typed off pane list, and a request from outside every pane, as sent', () => {
    const send = command(['send', '3:1', 'hello']);
    expect(liveOwnPane(ports, send, '/work/web')).toBe(send);
    const notify = command(['notify', '3:1', 'done']);
    expect(liveOwnPane(ports, notify, undefined)).toBe(notify);
    const landed = command(['landed', '--card', 'abc']);
    expect(liveOwnPane(ports, landed, '/work/web')).toBe(landed);
  });

  it('refuses the asker\'s pane when its project is not open', () => {
    expect(liveOwnPane(ports, command(['notify', '3:1', 'done']), '/work/gone')).toEqual({ refused: 'pane 3:1 is of /work/gone, which is not open in this app' });
  });
});

describe('livePane', () => {
  it('keeps the manager\'s pane, and refuses what is no pane id', () => {
    expect(livePane(ports, `${MANAGER_SLOT}:1`, '/home/me')).toBe(`${MANAGER_SLOT}:1`);
    expect(livePane(ports, 'nobody', '/work/web')).toEqual({ refused: 'pane nobody is not open in this app' });
  });

  it('takes the terminal panel\'s shell as an asker, moved with its project, and never the editor', () => {
    expect(livePane(ports, terminalId(3, PANEL_INDEX), '/work/web')).toBe(terminalId(2, PANEL_INDEX));
    expect(livePane(ports, terminalId(3, EDITOR_INDEX), '/work/web')).toHaveProperty('refused');
  });

  // A door that maps a kept shell's id itself goes wrong the way notify did before it came here.
  it('is called only here, by the browser, job and message doors, whose words are not a session command, and by the job runner, which maps a pane a job was registered from', () => {
    const source = path.resolve(__dirname, '../..');
    const callers = readdirSync(source, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
      .filter((file) => /\blivePane\(/.test(readFileSync(path.join(source, file), 'utf8')))
      .map((file) => file.split(path.sep).join('/'))
      .sort();
    expect(callers).toEqual(['main/browser/browser-requests.ts', 'main/jobs/job-requests.ts', 'main/jobs/job-runner.ts', 'main/messages/message-requests.ts', 'main/workers/own-pane.ts']);
  });
});

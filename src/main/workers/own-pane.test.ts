import { describe, expect, it } from 'vitest';
import { liveOwnPane } from './own-pane';
import { parseSessionCommand, type SessionCommand } from './session-cli';

// web was slot 3 when its shells were spawned; a project before it closed, and it is slot 2 now.
const ports = { slotOf: (folder: string) => (folder === '/work/web' ? 2 : -1) };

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

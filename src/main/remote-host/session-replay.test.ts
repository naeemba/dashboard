import { describe, expect, it } from 'vitest';
import { paneScreenCopy } from '../panes/pane-screen-copy';
import { replaySession } from './session-replay';

describe('replaySession', () => {
  it('starts every pane whose shell runs before its output, then names the panes whose shell has ended', () => {
    const live = paneScreenCopy(() => ({ cols: 80, rows: 24 }));
    live.push('prompt');
    const ended = paneScreenCopy(() => ({ cols: 80, rows: 24 }));
    ended.push('bye');
    ended.exit(1);
    const quiet = paneScreenCopy(() => ({ cols: 80, rows: 24 }));
    const sent: unknown[][] = [];
    replaySession({
      screenCopies: new Map([['0:0', live], ['0:1', ended], ['0:2', quiet]]),
      projects: () => ({ projects: [], panes: [] }),
      worktrees: () => ({ entries: [], paneDirectories: {} }),
      usage: () => 'usage' as never,
    }, (channel, channelArguments) => sent.push([channel, ...channelArguments]));
    expect(sent).toEqual([
      ['projects:change', { projects: [], panes: [] }],
      ['pty:start', '0:0'],
      ['pty:data', '0:0', '\x1bcprompt'],
      ['pty:data', '0:1', '\x1bcbye'],
      ['pty:start', '0:2'],
      ['pty:exit', '0:1', 1],
      ['worktree:change', { entries: [], paneDirectories: {} }],
      ['usage:change', 'usage'],
    ]);
  });
});

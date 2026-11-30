import { describe, expect, it } from 'vitest';
import { callsOf } from '../testing/source-files';

describe('withPaneId', () => {
  // Every process a pane runs is started by one of two doors, a terminal's shell and a Claude screen
  // or main, and each hands it withPaneId's environment. A new door is a new count here and fails
  // until it does too.
  it('is how every pane is given its environment', () => {
    expect(callsOf('withPaneId(')).toEqual({
      'src/main/command/pane-environment.ts': 1, 'src/main/panes/pane-shells.ts': 1, 'src/main/chat/chat-sessions.ts': 1,
    });
    expect(callsOf('host.spawn(')).toEqual({ 'src/main/panes/pane-shells.ts': 1 });
    // The screen host runs a screen's session on the options chat-sessions.ts built and sent it.
    expect(callsOf('{ query }')).toEqual({ 'src/main/chat/chat-sessions.ts': 1, 'src/main/workers/screen-host-entry.ts': 1 });
    expect(callsOf('paneEnvironment')).toEqual({ 'src/main/main.ts': 3 });
    // A pane's lease is freed where main drops a pane and where it closes a project, nowhere else.
    expect(callsOf('portLeases.release')).toEqual({ 'src/main/main.ts': 2 });
  });
});

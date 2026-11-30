import { describe, expect, it } from 'vitest';
import { callsOf } from '../testing/source-files';

describe('leasedPaneEnvironment', () => {
  // Every process a pane runs is started by one of two doors, a terminal's shell and a Claude screen
  // or main, and each hands it leasedPaneEnvironment's environment. A new door is a new count here and fails
  // until it does too.
  it('is how every pane is given its environment', () => {
    expect(callsOf('leasedPaneEnvironment(')).toEqual({
      'src/main/command/pane-environment.ts': 1, 'src/main/panes/pane-shells.ts': 1, 'src/main/chat/chat-sessions.ts': 1,
    });
    // A job runs in the environment of the pane that registered it, which that pane's door leased.
    expect(callsOf('host.spawn(')).toEqual({ 'src/main/panes/pane-shells.ts': 1, 'src/main/jobs/job-runner.ts': 1 });
    // The screen host runs a screen's session on the options chat-sessions.ts built and sent it.
    expect(callsOf('{ query }')).toEqual({ 'src/main/chat/chat-sessions.ts': 1, 'src/main/workers/screen-host-entry.ts': 1 });
    expect(callsOf('paneEnvironment')).toEqual({ 'src/main/main.ts': 3 });
  });
});

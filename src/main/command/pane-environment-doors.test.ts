import { describe, expect, it } from 'vitest';
import { callsOf } from '../testing/source-files';

describe('the doors a process starts through', () => {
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

  // Every process the app starts for work runs with a temporary folder on disk (pane-temporary.ts):
  // a pane, screen or main from leasedPaneEnvironment, a job its own, since it
  // outlives its pane. The Agent SDK's Claude (claude-process.ts) is started
  // on the environment chat-sessions.ts leased. A new door is a new count here and fails until it
  // takes a folder too. A program in the sandbox gets the one its rules name (sandbox-rules.ts).
  it('hands every process it starts a temporary folder of its own', () => {
    expect(callsOf('temporaryEnvironment(')).toEqual({
      'src/main/command/pane-temporary.ts': 1, 'src/main/command/pane-environment.ts': 1,
      'src/main/jobs/job-runner.ts': 1, 'src/main/sandbox/sandbox-rules.ts': 1,
    });
    expect(callsOf('spawnScoped(')).toEqual({
      'src/main/processes/spawn-scoped.ts': 1, 'src/main/chat/claude-process.ts': 1, 'src/main/sandbox/start-in-sandbox.ts': 1,
    });
  });
});

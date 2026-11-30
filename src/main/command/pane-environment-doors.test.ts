import { describe, expect, it } from 'vitest';
import { callsOf, codeOf } from '../testing/source-files';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { MANAGER_FOLDER, projectInSlot } from '../manager/manager-terminals';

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

  // A pane leases under the project pane-shells.ts reads for its slot and dropPane frees under the same
  // reading, projectIn, which names the manager's folder for the manager's page: closing one of its
  // panes frees its range like any other pane's.
  it('frees a pane\'s lease under the project it was taken under, the manager\'s page included', () => {
    expect(projectInSlot([], MANAGER_SLOT)?.path).toBe(MANAGER_FOLDER);
    expect(codeOf('src/main/main.ts')).toContain('const projectPath = projectIn(slot)?.path;\n  if (projectPath !== undefined) portLeases.release(projectPath, index);');
    expect(codeOf('src/main/main.ts')).toContain('projectPath: (slot) => projectIn(slot)?.path,\n  send: sendToRenderer');
    expect(codeOf('src/main/panes/pane-shells.ts')).toContain('const projectPath = main.projectPath(slot) ??');
  });
});

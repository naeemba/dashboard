import { describe, expect, it } from 'vitest';
import { callsOf } from '../testing/source-files';
import { NO_PROJECT_FOLDER, pageFolder } from './page-folder';

describe('pageFolder', () => {
  const ports = { projectPath: (slot: number) => (slot === 2 ? '/work/api' : undefined) };

  it('answers the folder of an open page', () => {
    expect(pageFolder(ports, 2)).toBe('/work/api');
  });

  it('refuses a slot with no folder, in the one set of words', () => {
    expect(pageFolder(ports, 9)).toEqual({ refused: NO_PROJECT_FOLDER });
  });

  // Every door asks pageFolder; a new one that reads the port itself and checks for undefined is a new
  // count here, and fails. These read it only to pass the folder on, empty or undefined as it is, and
  // decide nothing by it: a pane's key and name and the key its ports are freed by, a mention's base folder, a resume nudge's sender, a
  // pane's own project, the project whose browser a brief's warning is about, a card's asker, a
  // transcript's folder.
  // pane.open reads the whole Project through pageProject; pane.close only passes its folder on.
  // session-requests.ts reads it through its paneProject alias, counted on its own, and hands it to
  // session-worktrees.ts as a port (its type and its one call); ownWorktree there, the one that
  // branches on it, falls back to the pane's own directory when the page has no folder.
  it('is the only reader of the folder that decides by it', () => {
    expect(callsOf('.project(')).toEqual({
      'src/main/projects/page-folder.ts': 1,
      'src/main/actions/pane/close.ts': 1,
    });
    expect(callsOf('.projectPath(')).toEqual({
      'src/main/projects/page-folder.ts': 1,
      'src/main/panes/pane-shells.ts': 2,
      'src/main/chat/chat-channels.ts': 1,
      'src/main/messages/app-mail.ts': 2,
      'src/main/workers/session-requests.ts': 3,
      'src/main/actions/session/rename.ts': 1,
    });
    expect(callsOf('paneProject(')).toEqual({ 'src/main/workers/session-requests.ts': 5, 'src/main/workers/session-worktrees.ts': 2 });
  });
});

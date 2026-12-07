import { describe, expect, it } from 'vitest';
import { commandBundlesRefusal, isCommandBundle } from './command-bundles.mjs';

const plain = { name: 'board-cli-entry.js', text: 'const fs = require("node:fs");' };
// What 2.69.0 shipped: the dashboard command pulled electron in through browser-page.ts.
const electron = { name: 'dashboard-cli-entry.js', text: 'const electron = require("electron");' };

describe('commandBundlesRefusal', () => {
  it('lets bundles through that only need node', () => {
    expect(commandBundlesRefusal([plain])).toBe('');
  });

  it('names each bundle that requires electron', () => {
    expect(commandBundlesRefusal([plain, electron])).toBe('require("electron"), which plain node cannot load, in dashboard-cli-entry.js');
  });

  it('refuses a build with no command bundle in it, so a wrong folder never passes', () => {
    expect(commandBundlesRefusal([])).toContain('no *-cli-entry.js');
  });
});

describe('isCommandBundle', () => {
  it('picks the command bundles out of the build folder', () => {
    expect(['board-cli-entry.js', 'main.cjs', 'pane-host-entry.js', 'create-task-cli-entry.js'].filter(isCommandBundle)).toEqual([
      'board-cli-entry.js',
      'create-task-cli-entry.js',
    ]);
  });
});

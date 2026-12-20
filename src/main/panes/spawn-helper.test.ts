import { execSync } from 'node:child_process';
import { chmodSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { expect, it } from 'vitest';
import { posixModesSuite } from '../testing/windows-skips';

// node-pty@1.1.0's tarball ships its prebuilt mac spawn-helpers as 0644, and every pty spawn from them
// fails with "posix_spawnp failed". patches/node-pty@1.1.0.patch sets the bit on the first install,
// and the postinstall scripts/node-pty-exec-bit.mjs sets it again after every install on top
// (docs/workflow/decisions.md). The prebuilds are installed on every OS but Windows. CI only runs a
// first install, where the patch alone gives 0755, so the last test resets the bit and runs the
// package's postinstall, as an install on top does.
const requireFromHere = createRequire(import.meta.url);
const nodePtyFolder = path.dirname(requireFromHere.resolve('node-pty/package.json'));
const repositoryFolder = path.join(import.meta.dirname, '..', '..', '..');

posixModesSuite('node-pty prebuilt spawn-helper', () => {
  it.each(['darwin-arm64', 'darwin-x64'])('is executable in prebuilds/%s', (platform) => {
    const mode = statSync(path.join(nodePtyFolder, 'prebuilds', platform, 'spawn-helper')).mode;
    expect(mode & 0o111).toBe(0o111);
  });

  it('gets its exec bit back from the postinstall after an install on top resets it to 0644', () => {
    const helper = path.join(nodePtyFolder, 'prebuilds', 'darwin-arm64', 'spawn-helper');
    chmodSync(helper, 0o644);
    try {
      const packageJson = JSON.parse(readFileSync(path.join(repositoryFolder, 'package.json'), 'utf8'));
      execSync(packageJson.scripts.postinstall, { cwd: repositoryFolder });
      expect(statSync(helper).mode & 0o777).toBe(0o755);
    } finally {
      chmodSync(helper, 0o755);
    }
  });
});

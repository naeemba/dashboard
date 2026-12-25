import { describe, it } from 'vitest';
import { hasScreenHost } from '../workers/screen-host-protocol';
import { runnerSocket } from '../runner/runner-protocol';

// A test that sets or reads POSIX file modes skips on Windows, which has none: chmod neither locks a
// folder against writes nor leaves a mode to read back.
export const posixModesOnly = it.skipIf(process.platform === 'win32');

// A test that runs a POSIX shell script or command (a `#!/bin/sh` stand-in for git's upload-pack,
// `env`, `cat`) skips on Windows, which can run none of them.
export const posixCommandsOnly = it.skipIf(process.platform === 'win32');

// A test that half-closes a socket and reads the answer skips on Windows: a named pipe closes whole,
// leaving nobody to read what the other side sends back.
export const halfOpenSocketsOnly = it.skipIf(process.platform === 'win32');

// A test of a folder rooted at `/` above home (`/home`, `~/..`) skips on Windows, where `/home`
// is a plain folder of the current drive (`C:\home`), not one above home (`C:\Users\me`). Its
// Windows twin (`C:/`, `/z/work`) runs beside it under `it.runIf`.
export const posixRootsOnly = it.skipIf(process.platform === 'win32');

// A test that a drive letter (`C:/code`) is no whole path on POSIX skips on Windows, where it is
// one. Its Windows twin runs beside it under `it.runIf`.
export const posixDriveLettersOnly = it.skipIf(process.platform === 'win32');

// A test that makes a link to a file skips on Windows, where that needs a right most accounts lack.
export const fileLinksOnly = it.skipIf(process.platform === 'win32');

// Suite-level skips, for a describe whose every test shares the reason. A suite that runs a POSIX
// shell or command (`sh -c`, a login `/bin/sh`, `zip` and `unzip`) skips on Windows, as above.
export const posixCommandsSuite = describe.skipIf(process.platform === 'win32');

// A suite that reads or sets the file modes of what a POSIX install ships (node-pty's spawn-helper,
// installed on every OS but Windows) skips on Windows, as posixModesOnly does.
export const posixModesSuite = describe.skipIf(process.platform === 'win32');

// A suite that finds a stale socket file and claims it skips on Windows, whose named pipe leaves no
// file behind to find (prepareHostSocket in pane-host-protocol.ts does nothing there).
export const socketFilesSuite = describe.skipIf(process.platform === 'win32');

// A suite that drives the screen host skips where there is none: Windows (hasScreenHost).
export const screenHostSuite = describe.skipIf(!hasScreenHost(process.platform));

// A suite that drives the runner skips where there is none: Windows (runnerSocket).
export const runnerSuite = describe.skipIf(runnerSocket(process.platform, '', '') === null);

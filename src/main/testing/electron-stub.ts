// What `electron` is under vitest (vitest.config.mts). The real package's index.js downloads the
// Electron binary when it is first imported in a checkout that has none, and a worktree has none:
// every test worker importing a module that reaches `electron` ran that download at once into the
// same dist/, and failed with "Electron failed to install correctly" under load. No test needs the
// real one: a test that drives `ipcMain` or a window mocks `electron` itself, on top of this.
export const isTestStub = true;

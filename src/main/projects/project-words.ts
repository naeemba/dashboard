// The words a project request goes to main's socket in: [PROJECT_REQUEST, verb, folder, name], or
// [PROJECT_REQUEST, OPEN_FOLDERS] for the folders the app has open. In a file of their own because the
// guard hook, which runs on every command, loads app-handshake.ts and should not load the rest of the
// project noun with it.

// The word main's socket tells a project request from a session one by. project-requests.ts reads it.
export const PROJECT_REQUEST = 'project';
export const OPEN_FOLDERS = 'open-folders';

// Whether the words ask what is open, a read the app takes across builds (app-handshake.ts).
export const isOpenFoldersRequest = (args: readonly string[]): boolean => args[0] === PROJECT_REQUEST && args[1] === OPEN_FOLDERS;

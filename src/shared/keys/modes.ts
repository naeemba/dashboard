// The views a project's page has, which is the same thing as the modes a project can be left on. It is
// what session.ts checks a saved mode against before restoring it, so a new project view is restorable
// the day it exists rather than only on the screen it was added to.
//
// Manager is not here, and neither are command, log, queues and feedback: those are the manager's own, no project has
// them, and a saved page naming one would come back on a view its page never built.
export const PROJECT_MODES = ['terminals', 'nvim', 'board', 'notes', 'browser', 'files'] as const;
// The same six as a type, so page.ts builds its record of views from this list rather than spelling
// the six names again beside it. The other places a new project view goes are keys-rule-1's.
export type ProjectMode = typeof PROJECT_MODES[number];

// The manager's own five, which no project has. Each is a screen view of the page's own: screen-view.ts
// routes a key heard on one to the view of the same name.
export const MANAGER_MODES = ['pages', 'manager', 'command', 'log', 'queues', 'feedback'] as const;
export type ManagerMode = typeof MANAGER_MODES[number];

// A page shows one of these at a time. A project opens as terminals and moves between the first six;
// the manager page has seven of its own — board and notes, which it shares with every project, plus
// manager, command, log, queues and feedback, which no project has — and never leaves those seven.
//
// Built from the lists above rather than spelled out again: a project view left out of PROJECT_MODES
// but written in here works until you restart, and then the app comes back on terminals with nothing
// saying why. Derived, that sentence cannot be written.
export const MODES = [...PROJECT_MODES, ...MANAGER_MODES] as const;
export type Mode = typeof MODES[number];

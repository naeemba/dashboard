# Nvim: decisions

Settled questions. Read the entry before re-litigating it.

## nvim-decision-1: A file path in a pane opens in nvim

A path a pane prints — `src/main/main.ts:42`, `./notes.md`, `~/.zshrc` — underlines
like a URL does, and clicking it opens the file in the project's nvim at that
line. The hint key (Alt+O) is the keyboard's way to the same thing: a letter
over every path on the screen, one keystroke to open it. Both read their paths
through `file-links.ts`, so a path you can click is a path you can label.

A relative path is looked for in the folder the pane's shell stands in now, read
from the running process, then the folder the pane started in, then the
project. An agent shipped into a worktree prints paths relative to the
worktree, and a shell that has `cd`'d somewhere prints paths relative to there;
the project root alone would open the wrong copy of the file, or none.

What reads as a path is decided without touching the disk, so `and/or`
underlines too. Asking main about every row under the pointer would cost an IPC
round trip per hover for a false underline that, once clicked, says "there is no
file and/or here". The file is only looked for when you open one.

The file opens with `:drop`, in the window you were editing in, not a new tab.
The scrollback gets a tab because it is a copy you read beside your work; a
path is a file you went to.

## nvim-decision-2: A hand-over answers its failures instead of throwing them

errors-rule-2 has a handler throw a failure. A hand-over to nvim (the
scrollback key, Ctrl+G, a path in a pane) does not: it answers
`{ failed: string }` beside `{ refused }`. A throw reaches the renderer behind
Electron's wrapper, so the scrollback key would print `Could not open the
scrollback: Error invoking remote method 'scrollback:open': Error: nvim did
not start…`.
Answered, the sentence reaches the status bar as written, and `sayHandover`
(`src/renderer/nvim/handover.ts`) says it as an error rather than a notice.
Only the hand-over answers this way; any other handler still throws its
failures.

## nvim-decision-3: Files open in nvim or VS Code, one setting for every door

Benyamin, 2026-12-26: "every where we want to open files it should be optional to use vs code here
we have of nvim". **One row, `editor.code`, off as shipped**, and one place asks it, `code-door.ts`:
a path in a pane, an Edit row and the changes panel's file row come through `fileLinkOpener`, and
Explorer, quick open and a Claude screen's file link through `viewFile`.

- **The Files view gives way too.** Those last three open the read-only viewer, not nvim, but they
  are how most files are opened: left out, the setting would send a file to VS Code only from the
  second click. Tabs already open stay, and a changed file still opens on its diff.
- **nvim turned off counts as VS Code chosen**, as it is the one editor left. Without `code` the
  file is shown in the Files view, and nothing is said: nobody asked for VS Code.
- **A VS Code that cannot be opened is not a dead click.** The file opens as it would without the
  setting. Main says why (`codeRefusal`), since only it knows the screen and the PATH.
- **Ctrl+G and the scrollback key stay nvim's.** The prompt is read back from nvim, and the
  scrollback is the pane's text, not a file of the project.

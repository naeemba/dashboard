# Sandbox: history

- 2026-12-25 — Any program starts in a sandbox from a role, a recipe and a switch for every limit.
  Servers on this machine work both ways (sandbox-decision-2). Not wired to the app yet: the runner
  of v3 stage 2 needs it first
- 2026-12-25 — A start is refused when a project's `.git` leads to a git folder that is not its own,
  or a link stands in any agent's folder on the way; a read-only role; two processes may start
  programs side by side. The runner needs all three before it can start agents
- 2026-12-25 — After each turn the app puts back a settings link an agent swapped, and tells of
  changed hooks, a planted repository and links in git's folder. These run or write outside the
  sandbox, so agents could not run in it by default before (sandbox-decision-4)

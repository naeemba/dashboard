// /start-task, which starts any ticket (a Jira key, a Notion link, a GitHub or GitLab issue, a
// board card, pasted text) by proving it, planning it and only then building it. install-skills.ts
// writes it to ~/.claude/skills/start-task/SKILL.md. It runs in any repository, in a Dashboard pane
// or not, so it leans on no tracker: it fetches the ticket with whatever the session has.
import { PULL_REQUEST_CREATE, TICKET_METHOD } from './ticket-method';

export const START_TASK_SKILL = `---
name: start-task
description: Start a ticket (Jira key, Notion link, GitHub or GitLab issue, board card id, or pasted text) by proving it, planning it and only then building it
argument-hint: <ticket key, link, card id or text>
disable-model-invocation: true
---

Start the ticket in \`$ARGUMENTS\`: prove it, plan it, then build it.

## Fetch the ticket

Take it from what \`$ARGUMENTS\` is, with whatever this session has. A last
line asking for your report to \`main-...\` is not part of the ticket: it is
the line the gate below reads.

- A Jira key (\`ABC-123\`) or an Atlassian link: the Atlassian or Jira
  connector's tools, with its comments, subtasks and linked issues.
- A Notion link: the Notion connector's tools.
- A GitHub issue, by link or number: \`gh issue view <n> --comments\`.
- A GitLab issue: \`glab issue view <n> --comments\`.
- A board card id (a uuid) in a Dashboard session: \`node "$DASHBOARD_BOARD" show
  <id>\`, and \`show\` each card under \`Subtasks\`.
- Anything else is the ticket's own text.

A connector's tools may be deferred: ToolSearch for \`jira\` or \`notion\` before
deciding there is none. When nothing here can fetch it, ask the person to paste
the ticket and stop.

Read the repository's \`CLAUDE.md\` or \`AGENTS.md\` before you write anything.

## Plan it

${TICKET_METHOD}

## Build it

Work on a branch of its own, never the default branch. Build it as the plan
says, in small commits, until the red test, or every test in the spec table,
passes. Run the project's checks; all of them pass before the pull request
opens, and end with its link. Push the branch first. On GitLab, open a merge
request with \`glab mr create\`. On GitHub in a Dashboard session,
${PULL_REQUEST_CREATE}
`;

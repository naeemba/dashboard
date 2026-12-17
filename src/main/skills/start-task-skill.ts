// /start-task, which starts any ticket (a Jira key, a Notion link, a GitHub or GitLab issue, a
// board card, pasted text) by proving it, planning it and only then building it. install-skills.ts
// writes it to ~/.claude/skills/start-task/SKILL.md. It runs in any repository, in a Dashboard pane
// or not, so it leans on no tracker: it fetches the ticket with whatever the session has.
import { TICKET_METHOD } from './ticket-method';
import { PULL_REQUEST_CREATE } from './work-card-skill';

export const START_TASK_SKILL = `---
name: start-task
description: Start a ticket (Jira key, Notion link, GitHub or GitLab issue, board card id, or pasted text) by proving it, planning it and only then building it
argument-hint: <ticket key, link, card id or text>
disable-model-invocation: true
---

Start the ticket in \`$ARGUMENTS\`: prove it, plan it, then build it.

## Fetch the ticket

Take it from what \`$ARGUMENTS\` is, with whatever this session has:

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
says, in small commits, until the red test is green. Run the project's checks;
all of them pass before the pull request opens, and end with its link. In a
Dashboard session, ${PULL_REQUEST_CREATE}
`;

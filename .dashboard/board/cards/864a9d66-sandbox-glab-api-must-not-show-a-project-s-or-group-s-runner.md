---
id: 864a9d66-f8f7-428f-83d3-dbd3157731ba
title: "Sandbox: glab api must not show a project's or group's runner token"
column: Doing
order: 4
priority: high
milestone: v3
parent: null
branch: sandbox-glab-api-must-not-show-a-project-s
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-25T11:34:10.573Z
updatedAt: 2026-12-25T11:34:23.635Z
---

Found after #772 was merged, by reading the code. src/main/door/glab-command.ts refuses runnersToken in GraphQL, but a plain `glab api projects/<id>` answers with runners_token when the person is a maintainer, and so may groups/<id> and lists of either. With it an agent could register a runner that gets the project's CI secrets.

- Look at GitLab's REST docs for every answer that carries a token or secret field, not only this one, and cover them by one rule.
- Reading a project is everyday work: prefer taking the fields out of the answer over refusing the path. --jq runs inside glab, so mind that it can rename a field before the app sees it.
- Check gh api for the same kind of field.

Test with the stand-in GitLab only; no real one is called and no sign-in copied. Docs in the same pull request. One vitest run at a time, subagents run no tests. Commit and push often: the week's usage may run out during the work.

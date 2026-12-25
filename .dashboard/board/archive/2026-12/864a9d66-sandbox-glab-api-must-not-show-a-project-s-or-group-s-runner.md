---
id: 864a9d66-f8f7-428f-83d3-dbd3157731ba
title: "Sandbox: glab api must not show a project's or group's runner token"
column: Done
order: 776
priority: high
milestone: v3
parent: null
branch: sandbox-glab-api-must-not-show-a-project-s
pullRequest: 778
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-25T11:34:10.573Z
updatedAt: 2026-12-25T12:32:07.983Z
finishedAt: 2026-12-25T12:32:07.983Z
---

Found after #772 was merged, by reading the code. src/main/door/glab-command.ts refuses runnersToken in GraphQL, but a plain `glab api projects/<id>` answers with runners_token when the person is a maintainer, and so may groups/<id> and lists of either. With it an agent could register a runner that gets the project's CI secrets.

- Look at GitLab's REST docs for every answer that carries a token or secret field, not only this one, and cover them by one rule.
- Reading a project is everyday work: prefer taking the fields out of the answer over refusing the path. --jq runs inside glab, so mind that it can rename a field before the app sees it.
- Check gh api for the same kind of field.

Test with the stand-in GitLab only; no real one is called and no sign-in copied. Docs in the same pull request. One vitest run at a time, subagents run no tests. Commit and push often: the week's usage may run out during the work.

<!-- comment 2026-12-25T11:39:38.182Z -->

Plan: every answer of `glab` in JSON and of `gh api` passes one filter in the app that replaces the text of fields named like a token, secret, password, private/API/access/signing key or support PIN. `--jq` runs inside the program, so the app puts the same rule in front of the agent's jq program. Found beside runners_token by walking GitLab's OpenAPI file and GitHub's REST description: invite_token, support pin, ~15 instance settings, Terraform state and Conan's users/authenticate (whole answer is the secret: refused by path); on GitHub temp_clone_token (92 GET answers) and the secret of a secret-scanning alert. `glab repo view -F json` shows runners_token too. GraphQL: refused by field name, since an alias renames it.

<!-- comment 2026-12-25T11:50:05.626Z -->

Pull request #778 opened: Hide tokens and secrets in what glab and gh api answer an agent https://github.com/naeemba/dashboard/pull/778

<!-- comment 2026-12-25T12:31:11.737Z -->

converged, ready to merge: #778 after 4 review rounds, 10 findings fixed, 0 rejected, nothing open, CI passed on 81fb3ad05. Added by the review beyond the plan: glab api refuses a release's downloads and releases/permalink (they redirect to an address somebody can choose, with the sign-in; use releases?per_page=1), gh api --cache is refused, recoveryCodes and a lone carriage return in GraphQL are refused, and diffs and downloaded files come unchanged.

<!-- comment 2026-12-25T12:32:07.798Z -->

Pull request #778 merged: Hide tokens and secrets in what glab and gh api answer an agent https://github.com/naeemba/dashboard/pull/778

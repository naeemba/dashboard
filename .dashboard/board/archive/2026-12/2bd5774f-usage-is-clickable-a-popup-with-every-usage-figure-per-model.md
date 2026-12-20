---
id: 2bd5774f-8cb7-41e5-83cb-c184a8c6d9c7
title: "Usage is clickable: a popup with every usage figure, per model (Fable, Opus, Sonnet) and per window"
column: Done
order: 488
priority: medium
parent: null
branch: usage-is-clickable-a-popup-with-every-usage
pullRequest: 579
createdAt: 2026-12-07T09:15:43.961Z
updatedAt: 2026-12-07T09:47:10.125Z
finishedAt: 2026-12-07T09:47:10.125Z
---

Ask (user, 2026-12-07): the usage readout should be clickable and open a popup showing all the usage details, per model (Fable and the rest), not only the one percentage.

Today the Claude screen's foot draws two meters from ChatMeasure (src/shared/chat/chat-status.ts: fiveHour, sevenDay) via statusMeters in src/renderer/chat/chat-foot-view.ts, and measureOf drops everything else the session answers. SDKControlGetUsageResponse (node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts ~4735) also carries: subscription_type, rate_limits.seven_day_opus, seven_day_sonnet, seven_day_oauth_apps, model_scoped (where a model such as Fable has its own window), extra_usage, and behaviors. The app's own token counts are in src/shared/usage/usage.ts (UsageSnapshot, dailyTotals, paneTokens) and the weekly cap in dashboard budget.

Wanted:
- A click on the usage meters in a Claude screen's foot, and on the usage figure in the status bar if one is drawn there, opens a popup. Keyboard first (conventions-rule-1): the same popup opens from a key and a row in ACTIONS, is walked with the arrow keys and closed with Escape; a click does what the key does. Update src/renderer/keys/help.ts and src/shared/keys/actions.ts (keys-rule-2).
- The popup lists every window the session reports, each with its percentage, a bar and when it resets: 5-hour, 7-day, 7-day Opus, 7-day Sonnet, each model_scoped window by the model's shown name (Fable, ...), OAuth apps, and extra usage (used, limit, whether it is on) when present. A window the session did not report is left out, not shown as 0%.
- Under them: the plan (subscription_type), the weekly cap and pace dashboard budget holds against the 7-day figure, how old the reading is, and the app's own token counts for today and the last 7 days by project, from the usage snapshot it already keeps.
- It reads what the session already answered (keep the whole rate_limits answer in the measure rather than asking again); a session on an API key, with no rate limits, says so in one line.
- The popup is a child of the body (browser-rule-1) so the browser's page goes away under it.
- The decision of which rows to show and how each reads is a module with a test (workflow-rule-2); the view is checked by hand, with screenshots under the default theme and Catppuccin Mocha on an orphan branch, linked from the pull request.
- docs/usage (or the chat docs' foot section) README and history.

Not here: changing the cap from the popup.

<!-- comment 2026-12-07T09:29:09.731Z -->

Pull request #579 opened: Usage popup: every plan window per model, the budget and tokens by project, from the plan meters or Alt+Q https://github.com/naeemba/dashboard/pull/579

<!-- comment 2026-12-07T09:45:33.183Z -->

Review loop converged, ready to merge. 1 round: 5 low/nit findings, all fixed in 5 commits (84e8df63 fe0fd9d0 488bfd1d 84b9adfd 3289d0b0): measureOf defaults limits/subscription to null, budget row says unknown vs none by reason, budget-cap.test.ts added, CSS joined with :is, Window type renamed to PlanWindow. CI green on head, no conflicts, nothing open.

<!-- comment 2026-12-07T09:47:10.045Z -->

Pull request #579 merged: Usage popup: every plan window per model, the budget and tokens by project, from the plan meters or Alt+Q https://github.com/naeemba/dashboard/pull/579

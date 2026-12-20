---
id: 0ecaf57e-7581-4db3-9b4d-4fd2b3b5cdee
title: "Budget: an optional daily pace toward the weekly reset"
column: Done
order: 288
priority: medium
parent: null
branch: budget-an-optional-daily-pace-toward-the-we
pullRequest: 355
createdAt: 2026-11-24T10:58:45.600Z
updatedAt: 2026-11-24T12:01:12.798Z
finishedAt: 2026-11-24T12:01:12.798Z
---

Retro 2026-11-24. Today budget has one weekly cap (budget.weeklyCap). The user's 7-day usage resets Friday 15:30 and they spread it at about 14.2% a day (100/7), so the cap they want moves every day: 'the cap is daily, it is 71 percent today'; a new-crm main held work twice against a stale 25% cap. Add an optional pace: with the reset time set (weekday and time, local; read it from the usage reading instead if the statusline input carries the reset time, check), today's cap is the share for the days begun since the reset (day k after the reset: k/7 of 100, or a set daily share). Other users reset at other times and may want no cap at all: keep the fixed cap, the pace and none as choices on the settings screen and in budget --cap/--pace, with none meaning budget exits 0 rather than 2. budget prints which applies and today's figure. Decisions and test in budget-cli.ts; docs.

<!-- comment 2026-11-24T11:45:36.129Z -->

Pull request #355 opened: Budget: a weekly cap, a daily pace since the weekly reset, or none https://github.com/naeemba/dashboard/pull/355

<!-- comment 2026-11-24T12:00:39.627Z -->

Review loop converged, ready to merge. 1 round: 4 low/nit findings fixed (budget none no longer reads the usage file; limit labels 'no limit'/'not set'; typing a cap/pace on the settings screen now sets the limit, as the command does; pace cap rounded once for compare and print). Final check accepted all 4 commits. No conflicts. CI 5/5 green on 66a92742.

<!-- comment 2026-11-24T12:01:12.772Z -->

Pull request #355 merged: Budget: a weekly cap, a daily pace since the weekly reset, or none https://github.com/naeemba/dashboard/pull/355

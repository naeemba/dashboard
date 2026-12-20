---
id: 04eb097b-7e81-4124-8c75-0f4eb5035408
title: Image-size notice on the Claude screen restates IMAGE_LIMIT by hand
column: Done
order: 113
priority: low
parent: null
branch: fix-github-issue-89-gh-issue-view-89-commen
pullRequest: 143
updatedAt: 2026-11-01T12:12:07.847Z
finishedAt: 2026-11-01T12:12:07.847Z
---

src/chat-view.ts:381 says 'over 5 MB of images' while the limit lives in IMAGE_LIMIT (src/chat-transcript.ts:32). That is a second copy of the refusal's condition, which CLAUDE.md's refusal rule forbids. Cost: change IMAGE_LIMIT and the notice keeps telling users the old cap. Fix: export a shown form of the limit from chat-transcript.ts and build the message from it. Issue: https://github.com/naeemba/dashboard/issues/89  Review: https://github.com/naeemba/dashboard/pull/87#discussion_r4419421816

<!-- comment 2026-11-01T12:12:07.847Z -->

Shipped in PR #143: the image-size notice on the Claude screen is built from IMAGE_LIMIT instead of restating 5 MB by hand.

---
id: 9972f449-2ac9-43a2-9c0f-a7dca6f9d214
title: "[Improve] The chat no longer works out the whole layout after every update"
column: Done
order: 867
priority: medium
milestone: v3
parent: null
branch: improve-the-chat-no-longer-works-out-the-wh
pullRequest: 888
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-31T15:08:39.734Z
updatedAt: 2027-01-01T12:56:36.826Z
finishedAt: 2027-01-01T12:56:10.361Z
---

- **Now:** about three quarters of the window's own script time is one function, the chat log's delayed paint. It paints, then reads the log's size and scroll place at once, which makes the browser lay the page out again there and then.
- **Measured:** on 2026-12-31, in an hour of normal work with 3 to 5 workers on 3.0.0-alpha.4. 1,561 calls in 6 minutes of recording: 3 ms typically, 20 ms for the slowest 1 in 20, 80 ms at worst, and more the more agents write. About 7.3 of its 8.5 seconds were layout and style work.
- **Also seen:** in the same recording the rows of the strips (class `chat-task`) were taken off the page and put back about 17 times a second. Whether they needed it was not checked.
- **Better:** an update reads the size at most once, when the browser has laid the page out anyway, or not at all when nothing depends on it. Rows that did not change are not rebuilt.
- **Must keep working as today:** following the end of the log, keeping the reader's place, and the reader's selection.
- **Where:** `src/renderer/chat/chat-log-view.ts`
- **Done when:** a before and after recording in a demo app with several agents writing at once shows the drop in time per update, and the numbers are in the pull request.
- **Related:** e6e296e5, covered workers still repaint while you type (same file).

<!-- comment 2026-12-31T15:45:27.690Z -->

Spec check, by reading the card against the code. Nothing was run or changed. No question for the person; the builder should settle these as written here.

1. "Time per update" can be met without any gain. If the size read only moves from the paint to later in the frame, script time drops and the same layout is still paid. Report layout and style time and layout count for the whole window, beside the paint function's own time.

2. The delayed paint is not the only reader. `reveal` in `chat-log-view.ts` writes and then calls `keepEnd` on every animation frame while text streams, and with several chats writing each one can force its own layout in the same frame. Fixing only `paint` leaves that. Treat a reveal frame as an update too.

3. One paint reads at up to three places: `keepEnd` in `reveal`, `keepEnd` at the end of the screen's paint, then `reachTop('paint')`. The last one also reads when the reader has scrolled up and nothing follows the end. It cannot just go: a conversation too short to scroll sends no scroll event, so without it the earlier page is never loaded.

4. "At most once" cannot hold when an earlier page comes in on top: `draw` reads the height before and after to keep the reader's place. Keep that as the exception.

5. The card's "Where" misses the strip rows. They are built in `chat-task-strip.ts` and `chat-needs-strip.ts` and swapped in by `fill` in `chat-pick-strip.ts`. Both strips already skip a redraw when nothing changed. When one row changes, all are replaced. Likely cause, not measured: an agent's row detail holds its tools, tokens and seconds (`taskDetail`), so each progress message rebuilds every row. So build: only the changed row is touched. Keep the pick, the list's scroll place and the tooltip.

6. The demo cannot show all of this yet. `measure.mjs day` runs several agents at once, but it records no renderer profile (only main's; `cpuWindow` gives layout and style shares), and its stand-in agents only write text and read files, so no task rows appear. `measure.mjs chat` streams into one screen only. The measurement needs a renderer recording, a long conversation among the chats, and task progress sent in for the rows. If a measurement is added or changed, `docs/performance/README.md` changes with it.

7. If the read is put off, the screen can be hidden, cleared or closed, or the reader can scroll up, before it runs. Check again then that the log is still pinned, or the reader is pulled back to the end.

8. Card aa3da877 (the spinner) is in work at the same time and also changes style and layout numbers. Take before and after from the same base, with only this change between them. e6e296e5 (covered panes) is related only: leave it out.

<!-- comment 2026-12-31T15:45:32.541Z -->

Ship passed: The spec can be built and nothing needs the person. The comment before this lists eight points to follow, mainly: measure whole-window layout time and not only the paint function, cover the per-frame reveal too, the strip rows live in other files than the card names, and the demo measurement has to be extended to show it.

<!-- comment 2026-12-31T16:44:43.745Z -->

Built in commit 1a03d59dc, pull request https://github.com/naeemba/dashboard/pull/888. pnpm check passes.

Done: a chat reads its log's size once a frame, after the browser's own layout, or in a scroll event; text being streamed goes the same way (chat-log-view.ts). contain: size on the log. Strip rows are written to, not replaced (chat-strip-rows.ts). browser-view.ts no longer lays the page out when hidden is written on something already hidden. followsEnd keeps a reader who scrolled up from being pulled to the end.

Measured with the new measure.mjs updates (four agents and a main writing, 30 s, three runs each, medians), before to after: delayed paint 1.1 to 0.16 ms; layouts 6,317 to 1,965; layout time 16.7% to 7.0%; style time 10.0% to 12.8% (up); window's thread 52.4% to 43.0%; strip rows put on the page 300 to 0. Two small clean-ups came after those runs; a 15 s run on the final code showed no regression.

Look at in review: the scroll and follow logic in chat-log-view.ts, which no automated test runs. Checked by hand in the demo app: following the end, scrolling up and back, a selection in a strip row, the picked row, coming back from another project. Not checked: the strip list's scroll place; the tooltip only through its row staying the same element.

Left as before: the text jumps when a reply finishes while you are scrolled up inside it; a finished mermaid diagram causes one layout of its own.

<!-- comment 2026-12-31T16:44:48.295Z -->

Doing passed: Built and opened as https://github.com/naeemba/dashboard/pull/888: in the demo with several agents writing, a delayed paint went from 1.1 to 0.16 ms and the window's layout time from 16.7% to 7.0%, while style time rose from 10.0% to 12.8%. Checks pass; the scroll and follow logic was checked by hand only, so review that closely.

<!-- comment 2026-12-31T16:44:57.642Z -->

Pull request #888 opened: [Improve] Lay the page out once a frame, not at every chat update https://github.com/naeemba/dashboard/pull/888

<!-- comment 2027-01-01T10:50:42.299Z -->

Review loop on pull request #888: 2 must fix and 3 suggestions found, all fixed, threads resolved, none turned down. Head 26e83c730, no conflicts with main, all 7 CI checks pass, marked ready.

Fixed:
- A chat showing its end could stop following after you scrolled up a little and then folded a tool call or made the window taller: the next reply landed 386 or 334 px below the view, now 0 (d6a97ce81).
- patchRows in chat-strip-rows.ts had most branches untested; a new test covers them (ea9b321c1).
- Browser docs updated (2299278a9).
- measure.mjs updates now times the old build's paint as well; new runs, mean 0.94 to 0.14 ms (b743f4521). The rounding was moved after those runs and the measurement was not run again.
- The comment on when the log's size is read, and the description, now name the exceptions (26e83c730).

Checked in the demo app: the fix round measured fold by click and key, taller window, worker zoom and back, and a reply that gets shorter while scrolled up. The check round measured again only the fold by click, the taller window, a reader 500 px up, and answering a question.

Not checked: the strip list's scroll place with many rows, and the tooltip under a real pointer.

For the person:
1. The pull request asks for a human review, as no automated test covers scrolling in the page.
2. Scroll a worker up 200 px and zoom it so its end shows: it now stays at the end when you zoom back, where before this fix it went back to 200 px up. Left that way; not seen as blocking.

No follow-up cards were made.

<!-- comment 2027-01-01T10:50:45.931Z -->

Review passed: Pull request #888 is ready to merge after your review of the scrolling: the loop found 5 things, all are fixed, and every check passes. To decide: a worker scrolled up and zoomed until its end shows now stays at the end when you zoom back out.

<!-- comment 2027-01-01T12:56:07.797Z -->

Pull request #888 merged: [Improve] Lay the page out once a frame, not at every chat update https://github.com/naeemba/dashboard/pull/888

<!-- comment 2027-01-01T12:56:36.825Z -->

Pull request #888 merged: [Improve] Lay the page out once a frame, not at every chat update https://github.com/naeemba/dashboard/pull/888

# Usage: history

One line per merged change: date and why.

- 2026-09-15 #40 — Token usage per project and per pane: five hours, week, all time
- 2026-09-28 #64 — A token trend on the manager page
- 2026-11-02 #172 — The sweep runs on a thread of its own, so the first one after a launch no longer
  stalls panes
- 2026-11-26 — Each log's counts are saved in userData, so a launch reads only the logs written
  since the last run: 36 CPU-seconds down to 0.3
- 2026-12-16 — A session stopped on the usage limit holds the pane queue until the reset and is
  resumed after it (workers-decision-25)
- 2026-12-25 — Each log's counts are a row of the app's records, so a save writes the logs that
  changed and not one 6 MB file
- 2026-12-26 — The status bar has the plan's five-hour and seven-day meters, once (chat-decision-24)
- 2026-12-26 — With usage off the counts on screen go, and no budget holds a worker's start

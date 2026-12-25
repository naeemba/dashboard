# Friction: history

One line per merged change: date and why.

- 2026-12-03 — The app records its refusals and failures in a friction log, and
  agents send feedback beside them: agents rarely said what got in their way,
  so nothing showed where the app should improve
- 2026-12-04 — The Feedback section's filters read as chips, an opened entry
  says its time on the local clock, and rows span the section: the filter line
  was dim text easy to miss, the raw ISO time had to be converted by hand, and
  the list stopped at two thirds of the width
- 2026-12-04 — Each guard refusal is written once, a review start no longer
  needed not at all, and a memory kill names the process: the first day's log
  held every refusal twice, 9 `start-failed` errors that lost nothing, and two
  kills of a `MainThread` nobody could place
- 2026-12-04 — Feedback entries are triaged: linked to a card or ticked handled,
  kept beside the log, repeats grouped into one row, and the section and
  `feedback list --new` show only what is new: as the log grew, every visit
  meant reading it all again, and 33 refusals of one call buried a new entry
- 2026-12-06 — `feedback link` and `feedback handled` take several entry ids, and an unknown one
  changes none: triage of a long list took a call per entry
- 2026-12-25 — `feedback` works for an agent in the sandbox, through the app

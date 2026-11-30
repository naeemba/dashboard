# Jobs: hard rules

The one-line rule is in `CLAUDE.md`, or the entry names the check that holds it;
this is what breaking it looked like.

## jobs-rule-1: Every session the app starts carries the job guard

Main, a worker screen and a terminal worker build their settings through
`appSessionSettings` (workers/dispatch.ts), whose hooks carry `board guard
--jobs`, and their prompts say to register heavy runs. `dispatch.test.ts`
fails a settings or a prompt without them.

What breaking it looks like: a new way to start a worker builds its own
settings. Its agent runs `pnpm check` in its own call beside seven others; the
load reaches 60 on 16 cores and tsc is killed for memory, the 2.62.0 retro
again.

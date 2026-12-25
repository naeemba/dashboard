# Remote host: history

One line per merged change: date and why.

- 2026-10-28 #82 — A second screen: connect one Dashboard to another's session
  (remote-host-decision-1)
- 2026-11-01 #136 — Locals and parameters say channelArguments; the frame field
  stays args (remote-host-decision-2)
- 2026-11-01 #147 — Test files spell out args locals and parameters too
  (channelArguments, agentArguments, commandArguments, gitArguments,
  programArguments); frame fields stay args (remote-host-decision-2)
- 2026-11-01 #149 — A screen refused the folder dialog is told to type the path
  on the host (errors-rule-2)
- 2026-11-02 #173 — The host listens on 127.0.0.1 unless host.bind says
  otherwise, and compares tokens in constant time (remote-host-decision-3)
- 2026-11-29 — host:connect answers `{ refused }` or `{ joined }`, not '' for both
  a join and an overtaken connect, so an overtaken one no longer saves its host
  over the newer one's (errors-rule-2)
- 2026-12-26 — The port opens and closes with the feature, where only its heartbeat stopped
- 2026-12-26 — A closed host hears nothing more, and its screens leave at once: with the app still
  running, a socket yet to say hello could join after it

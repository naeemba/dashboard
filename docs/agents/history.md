# Agents: history

One line per merged change: date and why.

- 2026-12-25 — A connection to any agent over ACP, versions 1 and 2, in one
  message format, with a stand-in agent and Claude's recipe: the base v3 needs
  before a runner, a sandbox or a screen can work with more than Claude
- 2026-12-25 — The runner: agents work in the sandbox, in a process that outlives the app, with
  three permission levels and a hidden command to try it. Before, a turn could only end with the
  window (agents-decision-5, agents-decision-6)
- 2026-12-25 — Profiles and rules, and `dashboard profile` to say what a start would
  use: the person decides which agent does what, and an agent's limits are told
  before a start (agents-decision-7, agents-decision-8)
- 2026-12-25 — projects.yaml only tightens the sandbox and the level, and settings.json
  loosens one project, since an agent may write the first (agents-decision-9)
- 2026-12-25 — The runner opens each sandboxed agent's door and asks the person the app's own
  questions, so a push works while the app is closed (sandbox-decision-5)
- 2026-12-25 — New Agent opens a session of the runner's in a worker pane, on a screen that
  shows what its agent offers and nothing else: until now only a hidden command could talk
  to one (agents-decision-11)
- 2026-12-25 — Main, the manager and workers of the runner are told their place in the app's own
  words, and `dashboard guide` prints the rest: an agent without Claude's skills and tools had
  nothing to go by (agents-decision-10, agents-rule-3)
- 2026-12-25 — Agents of the runner reach the app: they are told of workers, the browser, jobs and
  messages, and main on the runner starts workers (command-decision-19)
- 2026-12-25 — OpenCode, the second agent, with a recipe from real runs, and every agent's project
  settings closed to each: an agent choice needs two, and one could write the other's hooks
  (agents-rule-4, agents-decision-12, agents-decision-13)
- 2026-12-25 — An agent is asked what it has in the sandbox, by the runner: a command that an agent
  had put behind OpenCode's sign-in ran with the person's full rights when the app asked OpenCode
  for its models (agents-decision-14)
- 2026-12-26 — OpenCode's agents get their own session database (`OPENCODE_DB`) and the person's
  `opencode.db` is held read-only: an active account an agent wrote there ran a command from its
  server at the person's next start (agents-decision-15)
- 2026-12-26 — Antigravity, the third agent, "not tried yet": agy was run with nobody signed in, the
  rest is from Google's pages, and someone who is signed in tries it with the first alpha. An
  agent's own words are told when it refuses for another reason than a missing sign-in
  (agents-decision-16)
- 2026-12-26 — An offer says when the agent is signed in or signed out, the runner says whether the
  sandbox works, and a recipe names who gets the code sent to a model, for the welcome screen
- 2026-12-26 — A pane of the runner's comes back from a restart as done, blocked or paused, as it
  was: it read as running, so main waited for a worker that was not working, which also kept its
  slot
- 2026-12-26 — An agent whose runner cannot start is refused at once with the reason, in place of
  after three waits of five seconds
- 2026-12-26 — With a `node` older than 22.12 no runner starts, and the reason names the version
  needed: on Node 20 the welcome screen called an agent ready, and New Agent then failed with
  "Promise.withResolvers is not a function"
- 2026-12-26 — The agent is picked in the message box, and a chat goes on with another agent in a
  new one. Before, a second agent took a rule written by hand, and nothing of a chat could come
  along (agents-decision-17)
- 2026-12-26 — A project's main, the workers it starts and the manager run on the agent the rules
  name: the choice reached New Agent only, so with no Claude on the machine a project's main did not
  work (agents-decision-18)
- 2026-12-27 — A mistake in the rules starts nothing and is told, where it opened a Claude screen: a
  mistyped agent in the profile meant to hold main to the sandbox gave a main with none, without a
  word (agents-decision-19)
- 2026-12-31 — Main's foot and the strip over it count its workers whichever agent main is, with the
  popup and its keys: only the Claude screen had them, so three workers under another agent never
  showed. A closed screen, Claude's too, is let go at the next worker change, where its conversation
  stayed in memory until the window reloaded

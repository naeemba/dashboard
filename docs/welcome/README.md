# Welcome

The screen a new user's first launch opens on: seven short steps over the whole window, from what
the app is to the keys to begin with. It works with or without Claude on the machine.

## On screen

It opens once, by itself, for a new user (welcome-decision-3). After that First steps under
Appearance in the settings, or Ctrl+Shift+I, opens it again. Each step keeps its choice as you go
on, so quitting halfway loses only the step you were on, and it does not come back by itself.

The keys: Enter goes on, Escape goes back (and closes it from the first step, but not on the first
launch), the arrows choose, Left and Right change a value, Space flips a switch or opens a list, C
copies the command shown. A click chooses and does not go on (welcome-decision-1).

It opens as dark or as light as the computer (Near Black or GitHub Light) for a new user, who has
chosen no theme; nobody else's theme is touched.

| Step | What it does |
|---|---|
| Welcome | Says what the app is, in one picture |
| Your agent | The agents on this machine, as main has found them. The choice is written in the everyday profile (welcome-decision-4) |
| First project | The five git repositories changed last, another folder, or not now. The project opens behind the screen, and the last step lands on it. Choosing again closes one this visit opened, never one that was open before |
| How much freedom agents get | The permission level and the sandbox's switches, in the same profile |
| How many workers at once | `workers.cap` and `workers.totalCap`, with a picture of who then waits |
| Look | The theme, the font, the text size, the sound and the error notifications, each at once |
| Ready | The keys to begin with; one whose feature is off, or that you took off, is not listed |

### Your agent

It lists the agents the app has a [recipe](../agents/README.md#recipes) for and no other. Main asks
each one the way `dashboard profile` does, in the sandbox. While the step is open it looks for new
programs every second, and asks again an agent that is signed out or cannot start every 5 seconds,
and one that works but does not say who is signed in every 30, as each question starts the agent.
With another window in front it looks every 15 seconds. Claude comes first where it is
signed in.

| It says | When |
|---|---|
| Signed in | The agent said so |
| Installed | It answered, and does not say whether you are signed in (OpenCode never does) |
| Not signed in | It said so. The agent's own sign-in command is under it, to copy (agents-rule-4) |
| Cannot start | With the reason, as `dashboard profile` words it |
| Not installed | With the command that installs it |

An agent whose recipe says `untried` ([Antigravity](../agents/README.md#antigravity)) also says "Not
tried yet" on its row, and is never chosen for you.

An agent whose recipe says `needsModel` opens a list of its models, each with who gets your code
(`modelHosts` in the recipe), and cannot be left without one. "Sent to" names the part before the
first `/`; one the recipe does not know is shown as it is written.

The model menu of an agent's message box and the settings' Agent row read this same list
([docs/agents](../agents/README.md#on-another-agent)).

### How much freedom agents get

| Choice | `level` | `sandbox` |
|---|---|---|
| Protected | `go-ahead` | none differ |
| Ask me | `ask` | none differ |
| No protection | `go-ahead` | `"sandbox": false` |
| Choose myself | kept, or `go-ahead` | pushing, local servers, Docker, workers merging |

A machine with no sandbox, Windows among them, has two choices under a plain warning: Ask me and No
questions. Main asks the runner, which tries the sandbox once by itself, so a Linux that has its
programs and refuses to run them says so with no agent installed. The step looks again while it is
open, as the answer can come after it; a try that got no answer is made again after 30 seconds. A
profile that none of these describes, such as a read-only one, is a row of its own, "As it is in
settings.json", and going on keeps it.

A new choice does not reach an agent already in use, a main screen included, until its `/new`, and
the step says so (agents-decision-18).

## What it does not say yes to yet

The screen says each of these where it matters (welcome-decision-2):

- With Claude chosen, the main screen of a project, the workers it dispatches and the manager are
  Claude screens. No sandbox holds those, and they ask as Claude Code is set to, whatever is chosen
  under How much freedom agents get. Any other agent runs all three in the sandbox
  ([agents](../agents/README.md#main-its-workers-and-the-manager)).
- With no sandbox, or with it off, an agent asks before it acts at every level.
- On Windows no agent starts from New Agent yet, and those three run Claude.
- There is no switch for the internet: a list of sites also cuts an agent off from its own model.

## Files

- What both sides say to each other: `src/shared/welcome/welcome.ts`
- Main's side, `src/main/welcome/`: `new-user.ts` (whether anybody used the app here before, and
  the first theme), `agent-watch.ts`, `recent-repositories.ts` (where it looks, how deep and for how
  long), `everyday-profile.ts` (the profile in the file's text), `welcome-channels.ts`
- The write: `src/main/actions/settings/profile.ts`, settings.profile
- The screen, `src/renderer/welcome/`: `show-welcome.ts` opens it, `welcome-view.ts` is the frame
  and the keys, `welcome-step.ts` what a step is, and the steps are `agent-step.ts`,
  `project-step.ts`, `freedom-step.ts`, `setting-steps.ts` and `end-steps.ts`
- Its decisions, each with a test: `agent-choice.ts`, `opened-project.ts`, `freedom.ts`,
  `worker-seats.ts`, `welcome-keys.ts`

Its rows, switches and boxes are [base parts](../conventions/README.md#base-parts).

## Scenarios

- Given no settings, no projects and no records, when the app opens, then the welcome screen is
  over it, dark on a dark computer.
- Given any one of those files, as after any version 2, when the app opens, then it is not.
- Given it was closed halfway, when the app opens again, then it does not come back, and the agent
  chosen is still the one New Agent opens.
- Given no agent is installed, when you install one with the step open, then it shows within a few
  seconds, with nothing pressed.
- Given OpenCode is chosen, when you press Enter with no model chosen, then the list stays and asks
  for one.
- Given OpenCode and a model are chosen, when you press Ctrl+Shift+Y, then OpenCode opens on that
  model, and a file it writes outside the project is refused.
- Given OpenCode is chosen and nothing was said to the main screens yet, when the step is left, then
  the open project's main and the manager are OpenCode at once.
- Given a click on the second agent, when nothing else is pressed, then it is chosen and the step is
  still there.
- Given a read-only profile written by hand, when you press Enter through every step, then it is
  still read-only.
- Given a profile with a mistake in it, when you go on from a step that writes it, then the screen
  says the mistake and settings.json stays as it was.

## Open questions

- A PATH that the login shell got after the app started, as from an installer that edits `.zshrc`,
  is read at the next launch, so such an agent shows only then.

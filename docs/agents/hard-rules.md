# Agents: hard rules

Each entry says what breaking the rule looks like.

## agents-rule-1: The core asks what an agent can do, never which one it is

An agent's name is in its recipe and nowhere else in `src/main/agents/` and
`src/shared/agents/`. Everything else reads `AgentAbilities`, or what a session
offers.

What breaking it looks like: a check for Claude decides whether a message may be
sent during a turn. Antigravity can take one as well, and its messages wait for
minutes for no reason. Or an update of Claude's drops the ability, and the
message is lost.

Held by `src/main/agents/agent-names.test.ts`. It covers the v3 folders only:
today's Claude screen names Claude everywhere, and goes in stage 3.

## agents-rule-2: The kit is used in the connection module and the stand-in agent only

`@agentclientprotocol/sdk` is imported in `src/main/agents/acp/` and in
`src/main/testing/stand-in-agent.ts`, and pinned to an exact version. Version 2
of the protocol is a preview: its authors say a release of the kit may change
it.

What breaking it looks like: a screen draws the kit's own tool call type. The
next kit renames a field, and the conversations already stored under the old
name are drawn with no title.

Held by `src/main/agents/agent-names.test.ts` and, for the pin, by
`package-pins.test.ts`.

## agents-rule-3: What an agent is told names the app's commands, and only those it can use

A text for an agent of the runner names no tool, skill, hook or slash command that only one agent
has, and no workflow. A part about an ability, a feature or a command the session does not have is
left out of it.

What breaking it looks like: a Gemini worker reads "load the browser skill first". It has no skills,
looks for one in the project, and spends its turn on that.

Held by `src/main/agents/instructions/agent-instructions.test.ts`, which also checks each command
the texts name, written out or as `noun verb`, and its flags against that verb's usage in the
command's own help. A flag named by itself has to be one of a command in the same text.

## agents-rule-4: Signing in is the agent's own business

The app starts the agent's own program as its makers ship it, and that program signs in and keeps
the sign-in. The app never reads, copies, stores or forwards a key or a token of the person's, for
any agent, Claude included. A recipe names the command that signs in and nothing more: no variable
that carries a key, no file that holds one. What a sign-in is like comes from what the agent says
over the protocol. Tests and trials keep to it as well: no copy of a sign-in for a test's home
folder.

What breaking it looks like: the app copies the sign-in into a session's own folder. The agent
renews it there, the old one stops counting, and the person is signed out everywhere else. Or a key
ends up in the records, and in a backup of them.

Held by `src/main/agents/recipes/recipes.test.ts` for the recipes, the runner and the shared format:
no variable a recipe sets is named like a key, and no code there names a file that holds one.

import { PRIORITIES } from '../../shared/board/board';
import { COLUMN_TYPES } from '../../shared/board/column-type';
import { LONGEST_BASH_MS } from '../jobs/job-cli';
import { DEFAULT_TOTAL_WORKER_CAP, DEFAULT_WORKER_CAP } from '../../shared/settings/settings';

// The one copy of what the `board` command takes, which both board-cli.ts and dashboard-cli.ts print.
// The seeded .dashboard/CLAUDE.md does not quote it: it tells an agent to run the command bare.
export const USAGE = `board — the Dashboard board of the project you are in

  board list [--all] [--column <name>] [--milestone <name>]
  board show <id>... [--brief]
  board add "<title>" [--column <name>] [--priority <level>] [--notes "<text>"] [--milestone <name>]
  board move <id> <column>
  board ship <id> [--first] [--after <card id>] [--model <name|alias>] [--effort <level>] [--mode <permission mode>]
  board review <id>
  board result <id> <pass|fail|question> "<reason>"
  board set <id> [--title "<text>"] [--branch <name>] [--pull-request <number>] [--assignee <person>] [--agent <name>] [--priority <level>] [--notes "<text>"] [--milestone <name>]
  board comment <id> "<text>"
  board column set "<column>" [--name <name>] [--after <column>] [--type <type>] [--instruction "<text>"] [--agent <id>] [--model <id>] [--working <column>] [--pass <column>] [--fail <column>] [--pull-request-opened <on|off>] [--pull-request-merged <on|off>] [--pull-request-closed <on|off>]
  board guard            a PreToolUse hook: reads its input on stdin, refuses a hand edit of the board

list leaves out the finished and cancelled columns, Done and Cancelled on a new board, unless --all or
--column names them. An <id> can be any start of one that only one card's id begins with, such as its
first eight characters.

A milestone is a free name a card is planned for: 2.85, or a parent and a child as v3/beta. An
empty --milestone clears it. list --milestone <name> lists that milestone's cards, a parent's
children's too. Asked to start the next cards, start those in the last column before work begins,
To do on a new board, of the milestone named, or of the one the person's board shows; when neither is
said, ask which: \`board list --column <name> --milestone <name>\` lists them.

Levels: ${PRIORITIES.join(', ')}. An empty --branch, --pull-request, --assignee or --agent clears
the field. A ship or a pane given to a card's agent sets its assignee (this checkout's git user.name)
and agent (the pane); a ship of a card someone else's name is on is refused unless it comes out of
a finished or cancelled column. Every command takes --project <name|aka> to work on that project's
board, from ~/.dashboard/projects.yaml, instead of the board of the folder you are in.

ship, review and a move into Ship or Review ask the running app, starting it when none answers: a
move into Ship ships the card to an agent in a worktree, and one into Review starts its review loop.
ship and review start them without a move; review is how to start a loop with the review.autoLoop
setting off, or of a card that an agent in the sandbox worked on, whose review the app never starts
by itself. An agent in the sandbox can run none of them. A start answers only once the project's
packages are installed in the card's worktree, which can take minutes: give those Bash calls the longest timeout (${LONGEST_BASH_MS} ms). With the worker cap
full (settings workers.cap, ${DEFAULT_WORKER_CAP} in a project, or workers.totalCap, ${DEFAULT_TOTAL_WORKER_CAP} in all, by default) each is
queued instead, answering \`queued <queue id>, <position>: <why it waits>\` at once, and the project's
main is told when it starts, and in which pane; \`pane queue <queue id>\` says where it went. A ship
that starts answers with its branch and pane: \`"<title>" shipped on <branch> in pane <id>\`.
ship --first puts it at the head of the queue, behind any queued review; --after holds it, letting
later ones go ahead, until that card is finished, cancelled or merged. --model, --effort and --mode are what the
card's agent runs on, as \`pane start\` takes them (\`pane\` prints the values). On a worktree's board
a move into Ship or Review is only a move.

A column can have an instruction, in the board's column-settings.json: a card that enters it, moved by
anyone and from any folder, gets a new agent on that instruction, in the card's worktree, queued as a ship
is; the run waits until the person has read an instruction that is new on this computer. In a column named
Ship or Review it runs in place of the ship or the review. That agent ends its run with result, once: the
reason goes on the card, and the card to the column named for pass or for fail, or nowhere when none is.
A question is shown to the person, whose answer goes to the same agent, and ends nothing. A card's second
fail in a column keeps it there for the person, and so does a seventh run, until they move it.

column set changes what the column's form on the board does, only the fields named, and adds a column
the board does not have, last unless --after says. Types: ${COLUMN_TYPES.join(', ')}. --name renames it;
--after "" puts it first; an empty value clears an instruction, agent, model, working, pass or fail. A pull
request switch takes on or off. Only main runs it, not a worker.

Everything else edits the board's files alone. add prints the new card's id: ship or move it once
add has answered, with that id, never in the same batch of calls.

A board git tracks is read and written on the default branch of the project's remote (the one
\`project set --base <remote>/<branch>\` named, else origin when there is one, else the only
remote, else the one the local main, then master, tracks), from the project or any worktree, and
the project's checkout is brought up to it. Offline, it is written here, with a warning. So no git
pull, commit or push is needed before or after a board command: it does its own.

A pull request moves its card to Review when it opens, Done when it merges and Doing when it is closed
unmerged. When any column has pullRequestOpened, pullRequestMerged or pullRequestClosed in
column-settings.json, it moves the card to those columns alone. On any board, a merge ends the
card's run.

A move is refused while a column's run is on the card: the run's result moves it, or the person does.

A card that will not be done is kept, not deleted: \`board move <id> <column>\` puts it in the
cancelled column, Cancelled on a new board, which starts nothing.

--notes replaces the card's description. To record what you found, use \`comment\`: it appends to the
card's trail and takes nothing away. \`show\` prints each card named with its description, its subtasks
and its trail; --brief prints each one's list line and the first lines of its description.`;

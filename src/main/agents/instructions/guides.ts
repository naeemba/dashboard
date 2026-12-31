import { isGuideOn, type GuideName } from '../../../shared/features/features';
import { pageGuide } from '../../pages/page-guide';
import { changesBoard, commentsOnCard, EVERYONE, type GuideReader, type Role } from './guide-reader';

// The guides an agent reads when it needs one: `dashboard guide <topic>` (docs/agents/README.md#instructions-and-guides).
// A guide stands by itself: the usages of the nouns are written for today's sessions, and name tools that only
// those have.

export const COMMAND = 'node "$DASHBOARD_COMMAND"';
// The guides a session has, by topic with commas between. Its command reads them here, since the sandbox hides
// the settings they come from.
export const GUIDES_VARIABLE = 'DASHBOARD_GUIDES';

type Guide = {
  // One line, for the list.
  about: string;
  // The feature list's name for it, so it goes with its feature. None for what is always there.
  feature?: GuideName;
  roles: readonly Role[];
  // Its commands ask the running app, which not every session reaches.
  asksApp?: true;
  // It is about what a session that only reads cannot do: write files, or have a worker do it.
  writes?: true;
  // It needs the open internet and this machine's servers (agent-rights.ts).
  browses?: true;
  text: string | ((reader: GuideReader) => string);
};

const board = (reader: GuideReader): string => `The board holds the project's cards, one file each under .dashboard/board/.
Never edit those files: the command keeps them whole${changesBoard(reader) ? ` and shares each change with
the project's remote, so it needs no commit, pull or push of yours` : ''}.

An <id> is a card's id, or any start of it that only one card has.

Reading:

    ${COMMAND} board list                      every open card, a line each
    ${COMMAND} board list --column <name>      one column; --all for every one
    ${COMMAND} board list --milestone <name>   the cards planned for it
    ${COMMAND} board show <id>                 its description, subtasks and comments

${reader.role === 'manager' ? 'You are in no project: add' : 'For another project, add'} \`--project <name>\`, as ~/.dashboard/projects.yaml
names it.

${changesBoard(reader) ? WRITING_ON_BOARD : commentsOnCard(reader) ? COMMENTING : `Do not change ${reader.role === 'manager' ? 'a' : 'the'} board. Put what belongs on a card in your last message.
`}`;

const COMMENTING = `Do not change the board, but for one thing: when your worktree was made for a card,
you can comment on that card.

    ${COMMAND} board comment <id> "<text>"     what you found; it takes nothing away

Put what belongs on another card in your last message.
`;

const WRITING_ON_BOARD = `Writing:

    ${COMMAND} board add "<title>" --column <name> --priority high --notes "<text>"
    ${COMMAND} board comment <id> "<text>"     what you found; it takes nothing away
    ${COMMAND} board set <id> --title "<text>" --priority low
    ${COMMAND} board move <id> <column>
    ${COMMAND} board column set "<column>" --instruction "<text>" --pass <column>

- \`--notes\` is the card's whole description: \`board set --notes\` replaces it.
- A card with a branch is moved by the app, from its pull request, to the columns
  set up for that. On a board without such a column it stays where it is: do not
  move it because its pull request opened, merged or closed. Main may move a card
  when the person asks.
- A card with no branch is moved by whoever works it.
- Leave a column with an instruction to the person: a card moved
  there starts work in the app, which refuses it from you. Say when a card is
  ready for one.
- A card that will not be done goes to the cancelled column. None is
  deleted.
`;

const OPEN_TO_READER = `What you can write: your temporary folder ($TMPDIR), your own cache and the folder
your program keeps its sessions in. The project and its git data can only be read,
and so can the package managers' stores: nothing can be installed.`;
const OPEN_TO_MANAGER = `What you can write: your own folder, your temporary folder ($TMPDIR), your own cache
and the package managers' stores. The projects can only be read.`;
const OPEN = `What you can write: your own folder, the project's git data, your temporary
folder ($TMPDIR), your own cache and the package managers' stores.`;
const CLOSED_TO_MANAGER = `What is closed inside your folder: the settings of coding agents.

`;
const CLOSED = `What is closed inside your folder: git's hooks and settings, and the settings of
coding agents. \`git config\` and \`git remote add\` fail there.

`;
const GIT_OF_MANAGER = `You are in no repository, and the app signs in to git, GitHub and GitLab only for the
agents of a project. So \`git fetch\`, \`git push\`, \`gh\` and \`glab\` fail here where
they need a sign-in.`;
const GIT_OF_READER = `- What only reads works: \`git log\`, \`git diff\`, \`git show\`. \`git commit\`, \`fetch\`,
  \`pull\` and \`push\` fail.
- \`git clone\` works in $TMPDIR, also of a private repository on a server the project
  has a remote on.
- \`gh\` and \`glab\` go through the app with the person's sign-in, for reading: pull
  and merge requests, issues, runs and pipelines. What changes one is refused.`;
const GIT = `- \`git commit\` works as always. \`git push\`, \`fetch\` and \`pull\` go through the
  app with the person's sign-in, to the remotes the project already has and to its
  submodules. A push is refused where your instructions say that pushing is off.
  Files of Git LFS go with them. \`git lfs lock\` fails, and a push does not see the
  locks of others: say so before you change a file that may be locked. When a push
  says \`(missing)\` of one, run \`git lfs fetch --all <remote>\` with a remote that has
  it, and never set \`lfs.allowincompletepush\`.
- \`git clone\` and \`git fetch\` read any repository on a server the project has a
  remote on, private ones too. An agent does not push there.
- \`git submodule update --init\` fails for a submodule the person never set up, as it
  writes the closed settings. This one works: \`git -c submodule.<name>.active=true
  -c submodule.<name>.url=<address> submodule update\`.
- \`gh\` and \`glab\` go the same way, for pull and merge requests, issues, runs and
  pipelines of this project, and for reading. What signs in, reads secrets or checks
  out a request (\`gh auth\`, \`glab variable\`, \`gh pr checkout\`) is refused.
- A merge, pull or switch that would change a closed file asks the person, and your
  command waits for the answer. If it gives up first, run the same command again
  later: the answer is kept.`;
const GIT_OF_WORKER = `${GIT}
- You push only to the branch you were started on, in a submodule too: to no other
  branch, and no tag. The project's main pushes anywhere else.`;

function sandbox({ role, readOnly }: GuideReader): string {
  const isManager = role === 'manager';
  const open = readOnly ? OPEN_TO_READER : isManager ? OPEN_TO_MANAGER : OPEN;
  const closed = readOnly ? '' : isManager ? CLOSED_TO_MANAGER : CLOSED;
  const git = isManager ? GIT_OF_MANAGER : readOnly ? GIT_OF_READER : role === 'worker' ? GIT_OF_WORKER : GIT;
  return `Your session runs in a sandbox: you, your commands and all they start have the
same limits. Some are the person's settings, so another session can have others.

${open}

The rest of the machine can be read, except keys, passwords and the app's own
records, which are hidden: a file you expect and do not find may be one of those.

${closed}Git, GitHub and GitLab:

${git}

When something is refused, read the reason and do not look for a way round it. If
the task needs it, say what was refused and why you need it, and go on with what
you can do. Changes that would run outside the sandbox are looked for after your
turns and undone, and the person is told.
`;
}

const WORKERS = `A worker is an agent in a pane of its own, with one task. Give it work the person
asked for. What you only need to look up, look up yourself.

    ${COMMAND} pane start --worktree "<prompt>"   a new worktree on a new branch
    ${COMMAND} pane start --card <id> "<prompt>"  the same for a card, in the card's worktree
    ${COMMAND} pane start "<prompt>"              in this checkout, only to read
    ${COMMAND} pane list                          every pane, and whether its worker runs
    ${COMMAND} pane report <id>                   the last message your worker ended a turn with
    ${COMMAND} pane send <id> "<text>"            say something to your worker
    ${COMMAND} pane finish <id>                   close it once its work is in
    ${COMMAND} pane queue                         what waits for a place, and why

- The prompt is all the worker knows: the goal, where to look, what you ruled out,
  and what counts as done. It does not see this conversation.
- It runs in a sandbox like yours, and can do nothing there that you cannot.
- With as many workers as the person allows, a start is queued, and you are told
  when it starts.
- You are told when a worker's turn ends, with its last message. Do not poll.
- A new worktree has no packages yet. The worker is told how to install them.
- Only the workers you started are yours to work with. One from an earlier
  conversation here can be read and closed, and is told nothing more.
- \`--after <card id>\` holds a start until that card is done or merged, for work that would
  change the same files.
`;

const BROWSER = `The project has a browser of its own in the app. A site the person signed in to
stays signed in there. Use it for any web page: to read one, to check a layout, to
fill in a form.

    ${COMMAND} browser open <url>                 a tab you hold; prints its id
    ${COMMAND} browser tabs                       every tab, and who holds it
    ${COMMAND} browser read <tab> --find "<text>" the parts of the page that match
    ${COMMAND} browser read <tab>                 the whole page as text
    ${COMMAND} browser snapshot <tab>             what can be clicked, each with a ref
    ${COMMAND} browser click <tab> <ref>
    ${COMMAND} browser type <tab> <ref> "<text>"
    ${COMMAND} browser eval <tab> --code "<js>"   run a script in the page
    ${COMMAND} browser resize <tab> 390x844       a phone's size
    ${COMMAND} browser screenshot <tab>           prints the picture's path
    ${COMMAND} browser close <tab>

- You act on the tabs you opened, or took with \`browser claim <tab>\`.
- click and type print what changed on the page, so no new snapshot is needed.
- The person signs in, never you: ask them, and reload once they have.
- Leave a filled form in its tab for the person. Never submit it unless told to.
- It opens no file of this machine. Serve the folder on a port, and open that.
- Close each tab you are done with.
`;

const JOBS = `Whole test suites, builds, type checks and lints go through the app's queue, which
runs a few at a time on this machine. A few test files, or one filter, run in a
command of your own.

    ${COMMAND} job run -- '<command>'   prints the job's id at once
    ${COMMAND} job list                 what runs, and what waits and why
    ${COMMAND} job cancel <id>

After \`job run\`, end your turn. The result comes to you as a message: the exit
code, the last lines and where the log is. Do not wait, poll or sleep for it.

A job runs in a sandbox like yours, with the environment your session started with.
Write any other variable in the command: \`job run -- 'CI=1 pnpm test'\`.
`;

const MESSAGES = `    ${COMMAND} message send <session> "<text>"

writes to another session, of this project or any other. The main agent of a project
is main-<project>. The app says it is from you and keeps it until it is read.

A session that may do more than you takes no message from you, as it would do what
you ask: the command says so. Put it in your last message then.

Work in another project goes to that project's main agent this way. A message from one
is a task the person gave you through it: do it, and send back what came of it.
`;

export const GUIDES = {
  board: { about: 'the project\'s cards, and the command for them', feature: 'board-command', roles: EVERYONE, text: board },
  sandbox: { about: 'what is closed to you, and how git and gh work in it', roles: EVERYONE, text: sandbox },
  pages: { about: 'write a page of the manager: a plan, a report, a chart', feature: 'dashboard-pages', roles: ['manager'], writes: true, text: pageGuide(`\`${COMMAND} page check <name>.md\``) },
  workers: { about: 'give tasks to other agents, each in a pane of its own', feature: 'dispatching', roles: ['main', 'manager'], asksApp: true, writes: true, text: WORKERS },
  browser: { about: 'open, read and work in web pages', feature: 'web-pages', roles: EVERYONE, asksApp: true, browses: true, text: BROWSER },
  jobs: { about: 'run whole test suites and builds in turn', feature: 'heavy-runs', roles: EVERYONE, asksApp: true, text: JOBS },
  messages: { about: 'write to other sessions', roles: EVERYONE, asksApp: true, text: MESSAGES },
} as const satisfies Record<string, Guide>;

export type GuideTopic = keyof typeof GUIDES;
const TOPICS = Object.keys(GUIDES) as GuideTopic[];
export const isGuideTopic = (word: string): word is GuideTopic => Object.hasOwn(GUIDES, word);

export function guideText(topic: GuideTopic, reader: GuideReader): string {
  const { text }: Guide = GUIDES[topic];
  return typeof text === 'string' ? text : text(reader);
}

const isOn = ({ feature }: Guide, project: string | null): boolean => feature === undefined || isGuideOn(feature, project);

export function guidesFor({ role, readOnly, project, reachesApp, browses }: GuideReader & { project: string; reachesApp: boolean; browses: boolean }): GuideTopic[] {
  return TOPICS.filter((topic) => {
    const guide: Guide = GUIDES[topic];
    return guide.roles.includes(role) && (reachesApp || guide.asksApp === undefined) && !(readOnly && guide.writes) && (browses || guide.browses === undefined) && isOn(guide, project);
  });
}

// `given` is GUIDES_VARIABLE's value. A terminal has none, and there every guide whose feature is on can be read.
export const guidesHere = (given: string | undefined, project: string | null): GuideTopic[] =>
  (given === undefined ? TOPICS.filter((topic) => isOn(GUIDES[topic], project)) : given.split(',').filter(isGuideTopic));

const lineOf = (topic: GuideTopic): string => `  ${topic.padEnd(9)} ${GUIDES[topic].about}`;
export const guideList = (topics: readonly GuideTopic[]): string => topics.map(lineOf).join('\n');

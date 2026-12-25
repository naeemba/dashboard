import { isGuideOn, type GuideName } from '../../../shared/features/features';
import { pageGuide } from '../../pages/page-guide';
import type { SandboxRole } from '../../sandbox/sandbox-request';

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
  roles: readonly SandboxRole['role'][];
  // Its commands ask the running app, which not every session reaches.
  asksApp?: true;
  text: string;
};

const EVERYONE = ['main', 'manager', 'worker'] as const;

const BOARD = `The board holds the project's cards, one file each under .dashboard/board/.
Never edit those files: the command keeps them whole and shares each change with
the project's remote, so it needs no commit, pull or push of yours.

An <id> is a card's id, or any start of it that only one card has.

Reading:

    ${COMMAND} board list                      every open card, a line each
    ${COMMAND} board list --column Todo        one column; --all for every one
    ${COMMAND} board list --milestone <name>   the cards planned for it
    ${COMMAND} board show <id>                 its description, subtasks and comments

Writing, unless your instructions say not to change the board. Then put what you
would write in your last message:

    ${COMMAND} board add "<title>" --column Todo --priority high --notes "<text>"
    ${COMMAND} board comment <id> "<text>"     what you found; it takes nothing away
    ${COMMAND} board set <id> --title "<text>" --priority low
    ${COMMAND} board move <id> <column>

- \`--notes\` is the card's whole description: \`board set --notes\` replaces it.
- A card with a branch is moved by the app, from its pull request. Move only a
  card without one.
- Leave the columns Ship and Review to the person: a card moved there starts
  work in the app.
- A card that will not be done goes to Cancelled. None is deleted.
- Elsewhere than in the project, add \`--project <name>\`, as
  ~/.dashboard/projects.yaml names it.
`;

const SANDBOX = `Your session runs in a sandbox: you, your commands and all they start have the
same limits. Some are the person's settings, so another session can have others.

What you can write: your own folder, the project's git data, your temporary
folder ($TMPDIR), your own cache and the package managers' stores. The rest of the
machine can be read, except keys, passwords and the app's own records, which are
hidden: a file you expect and do not find may be one of those.

What is closed inside your folder: git's hooks and settings, and the settings of
coding agents. \`git config\` and \`git remote add\` fail there.

Git and GitHub:

- \`git commit\` works as always. \`git push\`, \`fetch\` and \`pull\` go through the
  app with the person's sign-in, to the remotes the project already has. A push
  is refused where your instructions say that pushing is off, or that you only read.
- \`gh\` goes the same way, for pull requests, issues and runs of this project, and
  for reading. \`gh auth\`, \`gh secret\` and \`gh pr checkout\` are refused.
- A merge, pull or switch that would change a closed file asks the person, and your
  command waits for the answer. If it gives up first, run the same command again
  later: the answer is kept.

When something is refused, read the reason and do not look for a way round it. If
the task needs it, say what was refused and why you need it, and go on with what
you can do. Changes that would run outside the sandbox are looked for after your
turns and undone, and the person is told.
`;

const WORKERS = `A worker is an agent in a pane of its own, with one task. Give it work the person
asked for. What you only need to look up, look up yourself.

    ${COMMAND} pane start --worktree "<prompt>"   a new worktree on a new branch
    ${COMMAND} pane start "<prompt>"              in this checkout, for research
    ${COMMAND} pane list                          every pane, and whether its worker runs
    ${COMMAND} pane report <id>                   the last message a worker ended a turn with
    ${COMMAND} pane send <id> "<text>"            say something to a worker
    ${COMMAND} pane finish <id>                   close it once its work is in
    ${COMMAND} pane queue                         what waits for a place, and why

- The prompt is all the worker knows: the goal, where to look, what you ruled out,
  and what counts as done. It does not see this conversation.
- With as many workers as the person allows, a start is queued, and you are told
  when it starts.
- You are told when a worker's turn ends, with its last message. Do not poll.
- \`--worktree\` answers once the packages are installed there, which can take
  minutes: give the command that long.
- \`--after <card id>\` holds a start until that card is done, for work that would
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
`;

const MESSAGES = `    ${COMMAND} message send <session> "<text>"

writes to another session, of this project or any other. The main agent of a project
is main-<project>. The app says it is from you and keeps it until it is read.

Work in another project goes to that project's main agent this way. A message from one
is a task the person gave you through it: do it, and send back what came of it.
`;

export const GUIDES = {
  board: { about: 'the project\'s cards: read, add and change them', feature: 'board-command', roles: EVERYONE, text: BOARD },
  sandbox: { about: 'what is closed to you, and how git and gh work in it', roles: EVERYONE, text: SANDBOX },
  pages: { about: 'write a page of the manager: a plan, a report, a chart', feature: 'dashboard-pages', roles: ['manager'], text: pageGuide(`\`${COMMAND} page check <name>.md\``) },
  workers: { about: 'give tasks to other agents, each in a pane of its own', feature: 'dispatching', roles: ['main', 'manager'], asksApp: true, text: WORKERS },
  browser: { about: 'open, read and work in web pages', feature: 'web-pages', roles: EVERYONE, asksApp: true, text: BROWSER },
  jobs: { about: 'run whole test suites and builds in turn', feature: 'heavy-runs', roles: EVERYONE, asksApp: true, text: JOBS },
  messages: { about: 'write to other sessions', roles: EVERYONE, asksApp: true, text: MESSAGES },
} as const satisfies Record<string, Guide>;

export type GuideTopic = keyof typeof GUIDES;
const TOPICS = Object.keys(GUIDES) as GuideTopic[];
export const isGuideTopic = (word: string): word is GuideTopic => Object.hasOwn(GUIDES, word);

const isOn = ({ feature }: Guide, project: string | null): boolean => feature === undefined || isGuideOn(feature, project);

export function guidesFor({ role, project, reachesApp }: { role: SandboxRole['role']; project: string; reachesApp: boolean }): GuideTopic[] {
  return TOPICS.filter((topic) => {
    const guide: Guide = GUIDES[topic];
    return guide.roles.includes(role) && (reachesApp || guide.asksApp === undefined) && isOn(guide, project);
  });
}

// `given` is GUIDES_VARIABLE's value. A terminal has none, and there every guide whose feature is on can be read.
export const guidesHere = (given: string | undefined, project: string | null): GuideTopic[] =>
  (given === undefined ? TOPICS.filter((topic) => isOn(GUIDES[topic], project)) : given.split(',').filter(isGuideTopic));

const lineOf = (topic: GuideTopic): string => `  ${topic.padEnd(9)} ${GUIDES[topic].about}`;
export const guideList = (topics: readonly GuideTopic[]): string => topics.map(lineOf).join('\n');

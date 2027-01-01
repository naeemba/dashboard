import { baseName } from '../../../shared/app/base-name';
import { workingFolder, type SandboxRole } from '../../sandbox/sandbox-request';
import { DIAGRAM_RULE } from '../../chat/diagram-rule';
import { projectBrief } from '../../workers/project-brief';
import type { PermissionLevel } from '../profiles/profile';
import { changesBoard, commentsOnCard } from './guide-reader';
import { COMMAND, guideList, guidesFor, type GuideTopic } from './guides';
import type { InstructionPart, SessionAbility } from './instruction-parts';

// What the app tells an agent of the runner about its place, from one source for the main agent, the manager
// and a worker (docs/agents/README.md#instructions-and-guides). It names the app's own commands and nothing that only one agent
// has, and a part about something this session cannot do is left out.
//
// Today's Claude screen has texts of its own (workers/dispatch.ts).

export type InstructedSession = {
  role: SandboxRole;
  project: string;
  level: PermissionLevel;
  pushing: boolean;
  // The app's browser is for it to use.
  browses: boolean;
  // Its commands reach the running app.
  reachesApp: boolean;
};

const PLACE: Record<SandboxRole['role'], (session: InstructedSession) => string> = {
  // A worker without a worktree of its own is one that reads here too.
  main: ({ project, level }) => (level === 'read-only' ? `You are an agent in the Dashboard app, in the checkout of the project ${baseName(project)}, ${project},`
    + ' where the person and other agents work. The last message of your turn is your answer, and may be all that is read.' : `You are the main agent of the project ${baseName(project)} in the Dashboard app. You work in the`
    + ` project's own checkout, ${project}, and the person gives you tasks in this session. Other agents may work in`
    + ' worktrees of the project at the same time: leave their folders and branches alone.'),
  manager: ({ project }) => 'You are the manager in the Dashboard app: you help the person across all of their projects, and'
    + ` work in none of them. Your folder is ${project}, and projects.yaml there lists every project with what is known`
    + ' of it.',
  worker: ({ role, project, reachesApp }) => `You are a worker in the Dashboard app, with one task in the project ${baseName(project)}. You`
    + ` work in ${workingFolder(role)}, a git worktree made for that task, on a branch of its own. Change nothing outside it:`
    + ` ${project} is the project's own checkout, for reading only.\n\n`
    + `The last message of your turn is your report, and may be all that is read. ${reachesApp ? 'The app gives it to the agent that gave you the task, if one did. ' : ''}Say what is different now, what you did not`
    + ' check, and what somebody has to decide.',
};

const READ_ONLY = 'This session only reads: every change to the project is refused, and so is every push. Answer with what you'
  + ' found, and with what you would change.';

const sandboxPart = (readOnly: boolean): string => `You run in a sandbox. ${readOnly ? 'Much' : 'Your own folder is open to you, and much of the rest'} of the machine is closed or hidden.`
  + ` When something is refused, pass the reason on and do not look for a way round it. \`${COMMAND} guide sandbox\` says`
  + ' what is closed.';
const PUSHING = '`git push` works as in any terminal, and so do `gh` for a project on GitHub and `glab` for one on GitLab:'
  + ' the app signs in for you.';
const PUSHING_OF_WORKER = `${PUSHING} You push only to the branch you were started on.`;
const NO_PUSHING = 'Pushing is turned off for this session: commit your work, and say in your last message that it is not pushed.';

const MESSAGE_DURING_TURN = 'A message can reach you in the middle of a turn. Take it into account at once, and go on with your'
  + ' task unless it says otherwise.';

const BOARD = `The project's board is read and changed only with \`${COMMAND} board\`, never by editing the files in`
  + ' .dashboard/board/.';
const BOARD_TO_READ = `Read the project's cards with \`${COMMAND} board list\` and \`${COMMAND} board show <id>\`. Do not change the`
  + ' board: put what belongs on a card in your last message.';
const BOARD_TO_COMMENT = `Read the project's cards with \`${COMMAND} board list\` and \`${COMMAND} board show <id>\`. When your worktree`
  + ` was made for a card, write what you find on that one with \`${COMMAND} board comment <id> "<text>"\`. Change nothing else on the`
  + ' board: put what belongs there in your last message.';
const BOARDS = `Read the cards of a project with \`${COMMAND} board list --project <name>\`. Do not change a board: its files are`
  + ' closed to you. Say in your last message what belongs on which one.';

const WORKERS = 'You can give tasks to workers, agents in panes of their own. Work the person asked for that changes the project'
  + ' goes to a worker. What you only need to look up, look up yourself.';
const BROWSER = `Look at web pages in the project's own browser, with \`${COMMAND} browser\`.`;
const JOBS = `Whole test suites, builds, type checks and lints go through the app's queue, with \`${COMMAND} job run\`, never in a`
  + ' command of your own.';

const when = (isSo: boolean, text: string, needs?: SessionAbility): InstructionPart[] => (isSo ? [{ text, needs }] : []);

export function agentInstructions(session: InstructedSession): { parts: InstructionPart[]; guides: GuideTopic[] } {
  const { role: place, project, level, pushing, browses, reachesApp } = session;
  const { role } = place;
  const reader = { role, readOnly: level === 'read-only' };
  const guides = guidesFor({ ...reader, project, reachesApp, browses });
  // The part about a guide's subject goes where the guide goes.
  const on = (topic: GuideTopic, text: string): InstructionPart[] => when(guides.includes(topic), text);
  // The sandbox part names its own guide, and goes when no sandbox holds the session.
  const listed = guides.filter((topic) => topic !== 'sandbox');
  // Without the line about the main checkout's codegraph index: the sandbox lets no worker open it from there.
  const ofProject = role === 'worker' ? projectBrief(project) : '';
  return {
    guides,
    parts: [
      { text: PLACE[role](session) },
      ...when(reader.readOnly, READ_ONLY),
      { text: sandboxPart(reader.readOnly), needs: 'sandbox' },
      // The manager is in no repository.
      ...when(!reader.readOnly && role !== 'manager', !pushing ? NO_PUSHING : role === 'worker' ? PUSHING_OF_WORKER : PUSHING, 'sandbox'),
      { text: MESSAGE_DURING_TURN, needs: 'messageDuringTurn' },
      // Only a session in a pane has a line to the app, and only a pane draws the chat.
      ...when(reachesApp, DIAGRAM_RULE),
      ...on('board', role === 'manager' ? BOARDS : changesBoard(reader) ? BOARD : commentsOnCard(reader) && reachesApp && pushing ? BOARD_TO_COMMENT : BOARD_TO_READ),
      ...on('workers', WORKERS),
      ...on('browser', BROWSER),
      ...on('jobs', JOBS),
      ...when(listed.length > 0, `Before you use one of these, read its guide with \`${COMMAND} guide <topic>\`:\n\n${guideList(listed)}`),
      ...when(ofProject !== '', ofProject),
    ],
  };
}

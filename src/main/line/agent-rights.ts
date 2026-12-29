import type { Refused } from '../../shared/app/bridge';
import { isRecord } from '../../shared/app/is-record';
import { isFrictionLevel } from '../../shared/friction/friction-entry';
import { isRefused } from '../actions/action';
import { BOARD_REQUEST } from '../board/board-cli';
import { addressUrl } from '../browser/address';
import { BROWSER_REQUEST } from '../browser/browser-cli';
import { FEEDBACK_REQUEST } from '../friction/feedback-cli';
import { JOB_REQUEST } from '../jobs/job-cli';
import { MESSAGE_REQUEST } from '../messages/message-cli';
import { parsedJson } from '../app/parsed-json';
import { isFilledText } from '../actions/input';
import { isInside } from '../panes/shell-directory';
import { OFFER_REQUEST } from '../runner/offer-requests';
import { doesNoMore } from '../sandbox/looser-switches';
import type { SandboxRole, SandboxSwitches } from '../sandbox/sandbox-request';
import type { AskingAgent } from '../workers/asking-agent';
import { parseSessionCommand, type SessionRequest } from '../workers/session-cli';

// What an agent of the runner's may ask of the app (docs/command/README.md#from-the-sandbox). The app has the
// person's full rights, so whatever is not allowed here is refused: a new command is refused until it gets
// a rule.
//
// Who asks is known by the secret of its line. What a request says of its pane, its project or its folder is
// replaced by what the app knows of the session.

export type AskingSession = {
  asker: AskingAgent;
  // Its pane, and the project of its page, as this run of the app has them.
  pane: string;
  project: string;
  role: SandboxRole['role'];
  // The folder it works in.
  folder: string;
  readOnly: boolean;
  switches: SandboxSwitches;
};

export type RightsPorts = {
  // Who hears of the worker in the pane, and the page it is on the books of. Undefined when that is no agent.
  hearsOf(pane: string): { asker: AskingAgent; project: string } | undefined;
  // The same of a start in the queue.
  askedFor(queueId: string): { asker: AskingAgent; project: string } | undefined;
  // What the session of that name may do, when it is one of the runner's.
  receiver(name: string): Pick<AskingSession, 'project' | 'readOnly' | 'switches'> | undefined;
  // The card the worktree was made for.
  cardOf(worktree: string): { id: string; project: string } | undefined;
  // The project whose browser has the tab, and whether it shows a file of this machine.
  tabOf(tab: number): { project: string; showsFile: boolean } | undefined;
  // A path with its links followed.
  realPath(folder: string): string;
};

const no = (refused: string): Refused => ({ refused });

const isSame = (one: { asker: AskingAgent; project: string } | undefined, who: AskingSession): boolean =>
  one !== undefined && one.project === who.project && one.asker.place === who.asker.place;

function paneRights(args: readonly string[], who: AskingSession, ports: RightsPorts): readonly string[] | Refused {
  if (who.role === 'worker' || who.readOnly) return no('Only a main agent or the manager works with panes, and not one that only reads. Say in your last message what needs a worker.');
  const isManager = who.role === 'manager';
  const parsed = parseSessionCommand(args);
  if (!parsed.ok) return no(parsed.message);
  const { command } = parsed;
  switch (command.kind) {
    case 'start': return command.as === null || command.as === 'agent' ? startRights(args, isManager) : no(ONLY_AGENTS);
    case 'list': return command.all && !isManager ? no('--all is the manager\'s: it lists the panes of every project') : args;
    case 'status': case 'queue': return args;
    case 'unqueue': return isSame(ports.askedFor(command.queueId), who) ? args : no(`${command.queueId} is not a start you asked for`);
    case 'report': case 'finish': case 'release': return isSame(ports.hearsOf(command.id), who) ? args : no(`${command.id} has no worker of yours`);
    // Its worker is held to what this session may do. One from an earlier conversation here is held to that one's.
    case 'send': return isSame(ports.hearsOf(command.id), who) && ports.hearsOf(command.id)?.asker.session === who.asker.session
      ? args : no(`${command.id} has no worker that you started in this conversation`);
    default: return no(`pane ${args[0]} is not for an agent in the sandbox`);
  }
}

const ONLY_AGENTS = 'An agent in the sandbox starts only agents in the sandbox: leave out --screen and --terminal';
// Looks at the very words the app gets: `--agent` put ahead of them can change what the rest mean.
function startRights([verb, ...words]: readonly string[], isManager: boolean): readonly string[] | Refused {
  const args = words.includes('--agent') ? [verb, ...words] : [verb, '--agent', ...words];
  const parsed = parseSessionCommand(args);
  if (!parsed.ok) return no(parsed.message);
  const { command } = parsed;
  if (command.kind !== 'start' || command.as !== 'agent') return no(ONLY_AGENTS);
  const { from, project } = command;
  if (project !== null && !isManager) return no('--project is the manager\'s: another project\'s main agent starts the workers there');
  // Git would read it as a flag of its own.
  return from?.startsWith('-') ? no('--from needs a branch or a commit') : args;
}

function jobRights(args: readonly string[], who: AskingSession, folder: string): readonly string[] | Refused {
  const asked = parsedJson(args[3]);
  if (!isRecord(asked)) return no('the job request was not one the app could read');
  const { verb, command, wait, id } = asked;
  const { asker: { session }, pane, project } = who;
  const words = (request: Record<string, unknown>): readonly string[] => [JOB_REQUEST, pane, project, JSON.stringify(request)];
  if (verb === 'list') return words({ verb });
  if (verb === 'cancel') return words({ verb, id, session });
  // Its environment is the session's own (job-sandbox.ts).
  return verb === 'run' ? words({ verb, command, wait, folder, environment: {}, session }) : no('the job request was not one the app could read');
}

// The app's browser is open to every site and to this machine's servers, whatever the sandbox closes.
export const mayBrowse = ({ internet, localServers }: SandboxSwitches): boolean => internet === 'open' && localServers;
const BROWSER_CLOSED = 'The app\'s browser is on the open internet and reaches this machine\'s servers, and this session\'s sandbox is limited there. Say in your last message what you wanted to look at.';

function browserRights(args: readonly string[], who: AskingSession, ports: RightsPorts): readonly string[] | Refused {
  if (!mayBrowse(who.switches)) return no(BROWSER_CLOSED);
  const asked = parsedJson(args[2]);
  if (!isRecord(asked)) return no('the browser request was not one the app could read');
  if ('project' in asked && asked.project !== null && who.role !== 'manager') return no('--project is the manager\'s');
  if (typeof asked.url === 'string') {
    const url = addressUrl(asked.url);
    // The app would read it with the person's rights, a key among them.
    if (typeof url !== 'string' && !isRefused(url)) return no('The browser opens no file for an agent in the sandbox. Serve the folder on a port of your own, and open that.');
  }
  const tab = 'tab' in asked ? ports.tabOf(Number(asked.tab)) : undefined;
  // Each project's browser has sign-ins of its own, and a tab's number is the same in all of them.
  if (tab !== undefined && tab.project !== who.project && who.role !== 'manager') return no(`Tab ${String(asked.tab)} is in another project's browser`);
  if (tab?.showsFile) return no(`Tab ${String(asked.tab)} shows a file of this machine, which an agent in the sandbox does not get to see`);
  // As it came, since an upload's files are in it.
  return [BROWSER_REQUEST, who.pane, args[2], who.project];
}

function messageRights(args: readonly string[], who: AskingSession, ports: RightsPorts): readonly string[] | Refused {
  const receiver = ports.receiver(args[1] ?? '');
  if (receiver !== undefined && receiver.project !== who.project && (who.role === 'worker' || who.readOnly)) return no(`${args[1]} is in another project. Say in your last message what it should know.`);
  // The receiver does what a message says, so one to a session that may do more would be a way out.
  const isHeld = receiver !== undefined && doesNoMore(receiver, who);
  return isHeld ? args : no(`${args[1]} may do more than you, or is no agent in a sandbox, so it takes no message from you. Say it in your last message.`);
}

// A review runs what the agent wrote (workers-decision-26).
const ONLY_THE_PERSON_STARTS = 'A review and a ship run with the person\'s rights, so an agent in the sandbox starts neither, and moves no card. Say in your last message that the card is ready for the person to start its review.';
// What a main that may start workers does instead: such a start is held to what the main itself may do.
// The manager is in no project, so its start names the card's.
const startOnCard = (isManager: boolean): string => `A ship runs with the person's rights, so an agent in the sandbox starts none. Start a worker on the card with \`pane start ${isManager ? '--project <name> ' : ''}--card <id> "<what to do>"\`: it gets the card's worktree, and reports to you.`;

function boardRights([word, verb, , id, text, ...more]: readonly string[], who: AskingSession, ports: RightsPorts): readonly string[] | Refused {
  if (verb === 'ship' && who.role !== 'worker' && !who.readOnly) return no(startOnCard(who.role === 'manager'));
  if (verb === 'review' || verb === 'ship' || verb === 'move') return no(ONLY_THE_PERSON_STARTS);
  if (verb === 'result' && who.role === 'worker') return resultRights([id, text, ...more], who, ports);
  if (verb !== 'comment' || who.role !== 'worker' || who.readOnly) return no('An agent in the sandbox does not ask this of the app');
  if (!who.switches.pushing) return no('A comment is pushed with the board, and pushing is turned off for this session. Say it in your last message.');
  const card = ports.cardOf(who.folder);
  if (card === undefined) return no('Your worktree was made for no card, so there is none for you to comment on. Say it in your last message.');
  if (!id || !card.id.startsWith(id)) return no(`You comment on your own card only, ${card.id}`);
  return [word, verb, card.project, card.id, text ?? '', ...more];
}

// The result of its own card's run, which the app takes only while a column has one on it. The app moves the
// card where the person said, so this is allowed whatever the session may do; its words go to the project's
// remote with the board, and only with pushing on.
const REASON_KEPT_BACK = 'its reason is in its last message, since its session may not push';
function resultRights([id, result, reason, ...more]: readonly (string | undefined)[], who: AskingSession, ports: RightsPorts): readonly string[] | Refused {
  const card = ports.cardOf(who.folder);
  if (card === undefined || !id || !card.id.startsWith(id)) return no('You report the result of the card your worktree was made for, and of no other');
  if (more.length > 0 || !isFilledText(reason)) return no('usage: board result <id> <pass|fail> "<reason>"');
  return [BOARD_REQUEST, 'result', card.project, card.id, result ?? '', who.switches.pushing && !who.readOnly ? reason : REASON_KEPT_BACK];
}

// The request names the switches the asked agent runs with, which could be looser than its own.
const ASKS_NO_AGENT = 'An agent in the sandbox may not have the app start another one to ask it. Say in your last message what you wanted to know: the person can run `dashboard profile` in a terminal of their own.';

export function asAgent(request: SessionRequest, who: AskingSession, ports: RightsPorts): SessionRequest | Refused {
  const asked = ports.realPath(request.directory);
  const directory = isInside(asked, who.folder) ? asked : who.folder;
  const { args } = request;
  if (!args.every((word) => typeof word === 'string')) return no('the request was not one the app could read');
  const allowed = ((): readonly string[] | Refused => {
    switch (args[0]) {
      case JOB_REQUEST: return jobRights(args, who, directory);
      case BROWSER_REQUEST: return browserRights(args, who, ports);
      case MESSAGE_REQUEST: return messageRights(args, who, ports);
      case BOARD_REQUEST: return boardRights(args, who, ports);
      case FEEDBACK_REQUEST: return isFrictionLevel(args[1]) && isFilledText(args[2]) ? args : no('feedback takes a level and a text');
      case OFFER_REQUEST: return no(ASKS_NO_AGENT);
      default: return paneRights(args, who, ports);
    }
  })();
  return isRefused(allowed) ? allowed : { directory, args: allowed, version: request.version, pane: who.pane, paneProject: who.project, asker: who.asker };
}

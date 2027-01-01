import { describe, expect, it } from 'vitest';
import { BOARD_REQUEST } from '../board/board-cli';
import { BROWSER_REQUEST } from '../browser/browser-cli';
import { FEEDBACK_REQUEST } from '../friction/feedback-cli';
import { JOB_REQUEST } from '../jobs/job-cli';
import { MESSAGE_REQUEST } from '../messages/message-cli';
import { OFFER_REQUEST } from '../runner/offer-requests';
import { FIRST_SWITCHES } from '../sandbox/sandbox-request';
import { asAgent, type AskingSession, type RightsPorts } from './agent-rights';

const main: AskingSession = {
  asker: { session: 's1', place: 3 }, pane: '2:3', project: '/work/api', role: 'main', folder: '/work/api', readOnly: false, switches: FIRST_SWITCHES,
};
const manager: AskingSession = { ...main, role: 'manager', project: '/home/me/.dashboard', folder: '/home/me/.dashboard' };
const worker: AskingSession = { ...main, role: 'worker', folder: '/work/api.worktrees/fix' };
const reader: AskingSession = { ...main, readOnly: true };

const ports: RightsPorts = {
  hearsOf: (pane) => ({
    '2:4': { asker: { session: 's1', place: 3 }, project: '/work/api' },
    '2:5': { asker: { session: 'before', place: 3 }, project: '/work/api' },
    '2:6': { asker: { session: 'other', place: 4 }, project: '/work/api' },
    '5:4': { asker: { session: 's1', place: 3 }, project: '/work/web' },
  })[pane],
  askedFor: (queueId) => (queueId === 'q1' ? { asker: { session: 's1', place: 3 }, project: '/work/api' } : undefined),
  receiver: (name) => ({
    same: { project: '/work/api', readOnly: false, switches: FIRST_SWITCHES },
    merges: { project: '/work/api', readOnly: false, switches: { ...FIRST_SWITCHES, workerMerging: true } },
    reads: { project: '/work/web', readOnly: true, switches: FIRST_SWITCHES },
    'main-web': { project: '/work/web', readOnly: false, switches: FIRST_SWITCHES },
    docker: { project: '/work/api', readOnly: false, switches: { ...FIRST_SWITCHES, docker: true } },
  })[name],
  cardOf: (worktree) => (worktree === '/work/api.worktrees/fix' ? { id: 'c1f2', project: '/work/api' } : undefined),
  tabOf: (tab) => ({ 7: { project: '/work/api', showsFile: true }, 8: { project: '/work/api', showsFile: false }, 9: { project: '/work/web', showsFile: false } })[tab],
  realPath: (folder) => (folder === '/work/api/link' ? '/work/web' : folder),
};

function ask(who: AskingSession, ...args: string[]) {
  return asAgent({ directory: '/work/api/src', args, pane: '0:0', paneProject: '/work/other', asker: { session: 'forged', place: 1 } }, who, ports);
}
const refusal = { refused: expect.any(String) as string };
const allowed = (...args: string[]) => expect.objectContaining({ args }) as unknown;

describe('what an agent in the sandbox may ask', () => {
  it('goes by what the app knows of the session, not by what the request says', () => {
    expect(ask(main, 'list')).toEqual({ directory: '/work/api/src', args: ['list'], version: undefined, pane: '2:3', paneProject: '/work/api', asker: { session: 's1', place: 3 } });
    expect(ask(worker, FEEDBACK_REQUEST, 'warn', 'It broke')).toMatchObject({ directory: '/work/api.worktrees/fix' });
    expect(asAgent({ directory: '/work/api/link', args: ['list'] }, main, ports)).toMatchObject({ directory: '/work/api' });
  });

  it('starts every worker as an agent in the sandbox', () => {
    expect(ask(main, 'start', '--worktree', 'Fix it')).toEqual(allowed('start', '--agent', '--worktree', 'Fix it'));
    expect(ask(main, 'start', '--agent', 'Fix it')).toEqual(allowed('start', '--agent', 'Fix it'));
    expect(ask(main, 'start', '--from', 'fix-login', '--worktree', 'Go on')).toEqual(allowed('start', '--agent', '--from', 'fix-login', '--worktree', 'Go on'));
    for (const words of [['--screen'], ['--terminal'], ['--terminal', '--agent'], ['--model', 'large'], ['--mode', 'auto'], ['--project', 'web'], ['--worktree', '--from=--detach'], ['--worktree', '--from', '-f'],
      // Words that the first parse takes for a value, and a parse without `--agent` would not.
      ['--worktree', '--title', '--agent', '--after', '--project', 'web'], ['--worktree', '--title', '--agent', '--from', '--screen']]) {
      expect(ask(main, 'start', ...words, 'Fix it'), words.join(' ')).toEqual(refusal);
    }
    expect(ask(manager, 'start', '--project', 'web', 'Fix it')).toEqual(allowed('start', '--agent', '--project', 'web', 'Fix it'));
  });

  it('works on its own workers only, and tells one something only in the conversation that started it', () => {
    for (const verb of ['report', 'finish', 'release']) {
      expect(ask(main, verb, '2:4')).toEqual(allowed(verb, '2:4'));
      expect(ask(main, verb, '2:5')).toEqual(allowed(verb, '2:5'));
      for (const pane of ['2:6', '5:4', '2:0', '2:9']) expect(ask(main, verb, pane), `${verb} ${pane}`).toEqual(refusal);
    }
    expect(ask(main, 'send', '2:4', 'And this')).toEqual(allowed('send', '2:4', 'And this'));
    for (const pane of ['2:5', '2:6', '5:4', '2:0']) expect(ask(main, 'send', pane, 'And this'), pane).toEqual(refusal);
    expect(ask(main, 'unqueue', 'q1')).toEqual(allowed('unqueue', 'q1'));
    expect(ask(main, 'unqueue', 'q2')).toEqual(refusal);
    expect([ask(main, 'list', '--all'), ask(manager, 'list', '--all')]).toEqual([refusal, allowed('list', '--all')]);
  });

  it('works with no pane as a worker, or when it only reads', () => {
    for (const words of [['start', 'Fix it'], ['list'], ['queue'], ['report', '2:4'], ['send', '2:4', 'x']]) {
      expect([ask(worker, ...words), ask(reader, ...words)], words.join(' ')).toEqual([refusal, refusal]);
    }
  });

  // A command the app gets later is refused until it has a rule here.
  it('refuses all that has no rule', () => {
    const words = [
      ['run', '2:4', '--agent', 'x'], ['claim'], ['model', '2:4', 'large'], ['notify', '2:4', 'done'], ['failed', '2:4', '--project', '/work/api', '--error', 'x'],
      ['landed', '--branch', 'fix'], ['ci', 'wait', '2:4'], ['agent-request', 'start', '{}'], ['app-restart'], ['project', 'open', 'web'], ['new-command'], [],
      ...['ship', 'review', 'move', 'comment'].map((verb) => [BOARD_REQUEST, verb, '/work/api', 'c1f2', 'x']),
    ];
    for (const each of words) for (const who of [main, manager]) expect(ask(who, ...each), each.join(' ')).toEqual(refusal);
    expect(ask(worker, BOARD_REQUEST, 'move', '/work/api', 'c1f2', 'Done')).toEqual(refusal);
    expect(asAgent({ directory: '/work/api', args: [{ kind: 'list' }] as unknown as string[] }, main, ports)).toEqual(refusal);
  });

  // The app would run it with the person's rights.
  it('starts no ship, whoever asks, and says who does', () => {
    const onCard = new Map([[main, /`pane start --card <id>/], [manager, /`pane start --project <name> --card <id>/]]);
    for (const verb of ['ship', 'move']) for (const who of [main, manager, worker, reader]) {
      const instead = (verb === 'ship' ? onCard.get(who) : undefined) ?? /ready for the person to move/;
      expect(ask(who, BOARD_REQUEST, verb, '/work/api', 'c1f2', 'Review'), verb).toEqual({ refused: expect.stringMatching(instead) as string });
    }
  });

  it('has no agent asked what it has, whoever asks, and says so in words of its own', () => {
    for (const who of [main, manager, worker, reader]) {
      expect(ask(who, OFFER_REQUEST, 'claude', '{"model":null,"sandbox":{}}')).toEqual({ refused: expect.stringMatching(/^An agent in the sandbox may not have the app start another one/) as string });
    }
  });

  it('runs a job in its own sandbox, from its own folder, with none of its words about either', () => {
    const job = (who: AskingSession, request: object) => {
      const answer = ask(who, JOB_REQUEST, '0:0', '/work/other', JSON.stringify(request));
      return 'refused' in answer ? answer : [...answer.args.slice(0, 3), JSON.parse(answer.args[3]) as unknown];
    };
    expect(job(worker, { verb: 'run', command: 'pnpm test', folder: '/home/me', environment: { PATH: '/tmp/mine' }, session: 'other' }))
      .toEqual([JOB_REQUEST, '2:3', '/work/api', { verb: 'run', command: 'pnpm test', folder: '/work/api.worktrees/fix', environment: {}, session: 's1' }]);
    expect(job(main, { verb: 'cancel', id: 'j1', source: 'user' })).toEqual([JOB_REQUEST, '2:3', '/work/api', { verb: 'cancel', id: 'j1', session: 's1' }]);
    expect(job(reader, { verb: 'list' })).toEqual([JOB_REQUEST, '2:3', '/work/api', { verb: 'list' }]);
    expect(job(main, { verb: 'other' })).toEqual(refusal);
  });

  it('opens web pages, and no file of the machine', () => {
    const look = (who: AskingSession, command: object) => ask(who, BROWSER_REQUEST, '0:0', JSON.stringify(command), '/work/other');
    expect(look(worker, { verb: 'open', url: 'example.com', project: null })).toEqual(allowed(BROWSER_REQUEST, '2:3', '{"verb":"open","url":"example.com","project":null}', '/work/api'));
    for (const url of ['/home/me/.ssh/id_rsa', '~/keys.html', 'file:///home/me/x.html', 'dashboard-file://granted/x.html']) expect(look(main, { verb: 'open', url, project: null }), url).toEqual(refusal);
    expect([look(main, { verb: 'tabs', project: '/work/web' }), look(main, { verb: 'claim', tab: 7 }), look(main, { verb: 'read', tab: '7' })]).toEqual([refusal, refusal, refusal]);
    const claim = (tab: number) => [BROWSER_REQUEST, '2:3', JSON.stringify({ verb: 'claim', tab })];
    expect(look(main, { verb: 'claim', tab: 8 })).toEqual(allowed(...claim(8), '/work/api'));
    expect([look(main, { verb: 'claim', tab: 9 }), look(worker, { verb: 'read', tab: 9 })]).toEqual([refusal, refusal]);
    expect(look(manager, { verb: 'claim', tab: 9 })).toEqual(allowed(...claim(9), manager.project));
    for (const switches of [{ internet: ['example.com'] }, { localServers: false }]) {
      expect(look({ ...main, switches: { ...FIRST_SWITCHES, ...switches } }, { verb: 'tabs', project: null })).toEqual(refusal);
    }
  });

  it('writes to no session that may do more', () => {
    const write = (who: AskingSession, to: string) => ask(who, MESSAGE_REQUEST, to, 'Hello');
    expect([write(worker, 'same'), write(main, 'merges')]).toEqual([allowed(MESSAGE_REQUEST, 'same', 'Hello'), allowed(MESSAGE_REQUEST, 'merges', 'Hello')]);
    expect([write(worker, 'merges'), write(main, 'docker'), write(reader, 'same'), write(main, 'main-api')]).toEqual([refusal, refusal, refusal, refusal]);
    // Another project's main is main's to write to, and nobody else's.
    expect(write(main, 'main-web')).toEqual(allowed(MESSAGE_REQUEST, 'main-web', 'Hello'));
    expect([write(worker, 'main-web'), write(reader, 'reads')]).toEqual([refusal, refusal]);
    expect(write({ ...main, switches: { ...FIRST_SWITCHES, internet: [] } }, 'same')).toEqual(refusal);
  });

  it('asks for the usage of message, whatever it may do', () => {
    expect([main, worker, reader].map((who) => ask(who, MESSAGE_REQUEST))).toEqual([allowed(MESSAGE_REQUEST), allowed(MESSAGE_REQUEST), allowed(MESSAGE_REQUEST)]);
  });

  it('comments as a worker on the card of its own worktree', () => {
    const comment = (who: AskingSession, id: string) => ask(who, BOARD_REQUEST, 'comment', '/work/web', id, 'Found it');
    expect(comment(worker, 'c1')).toEqual(allowed(BOARD_REQUEST, 'comment', '/work/api', 'c1f2', 'Found it'));
    expect([
      comment(worker, 'd4'), comment(worker, ''), comment({ ...worker, folder: '/work/api.worktrees/other' }, 'c1'),
      comment({ ...worker, readOnly: true }, 'c1'), comment({ ...worker, switches: { ...FIRST_SWITCHES, pushing: false } }, 'c1'),
    ]).toEqual([refusal, refusal, refusal, refusal, refusal]);
  });

  it('reports the result of its own card\'s run as a worker, marked private when it may not push', () => {
    const result = (who: AskingSession, id: string, ...words: string[]) => ask(who, BOARD_REQUEST, 'result', '/work/web', id, ...words);
    expect(result(worker, 'c1', 'fail', 'It broke')).toEqual(allowed(BOARD_REQUEST, 'result', '/work/api', 'c1f2', 'fail', 'It broke'));
    for (const who of [{ ...worker, readOnly: true }, { ...worker, switches: { ...FIRST_SWITCHES, pushing: false } }]) {
      expect(result(who, 'c1', 'fail', 'It broke')).toEqual(allowed(BOARD_REQUEST, 'result', '/work/api', 'c1f2', 'fail', 'It broke', '--private'));
    }
    expect([result(worker, 'd4', 'pass', 'Fine'), result(worker, 'c1', 'pass'), result(main, 'c1', 'pass', 'Fine')]).toEqual([refusal, refusal, refusal]);
  });
});

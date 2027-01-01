import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ChatContent } from '../../shared/app/bridge';
import { sessionMessage } from '../../shared/chat/session-message';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { paneFromId, terminalId } from '../../shared/panes/terminals';
import { DEFAULT_EXCHANGE_LIMIT } from '../../shared/settings/settings';
import { screenKey } from '../../shared/workers/screen-key';
import { MANAGER_FOLDER } from '../manager/manager-terminals';
import { holdProjectName } from '../workers/project-names';
import { copyAsKilled, testRecords } from '../testing/kept-state';
import { temporaryFolder } from '../testing/temporary-folder';
import { NOT_FOR_IT } from '../runner/agent-panes';
import { appMail } from './app-mail';
import { MESSAGE_REQUEST, messageUsage, OUTSIDE_PANE } from './message-cli';
import { messageRequests } from './message-requests';
import { informationOnly } from './notice';

const SCREEN = '1:2';
const TERMINAL = '1:3';
const SHELL = '1:4';
const RUNNER = '1:5';
// The page's main, where an agent of the runner's is one.
const RUNNERS_MAIN = '7:0';

// api on slot 1 with a screen, a terminal agent, a shell and an agent of the runner's; web on slot 2, open or not.
function app({ records = testRecords(), web = true, webFolder = '/work/web', refused = null as string | null, isMainRunners = true, session = 's1', limit = DEFAULT_EXCHANGE_LIMIT } = {}) {
  const given: [string, string][] = [];
  const told: string[] = [];
  // The panes a main gave work, with the main's slot.
  const worked: string[] = [];
  const paths = new Map<number, string>([[1, '/work/api'], [MANAGER_SLOT, MANAGER_FOLDER], [7, '/work/shop']]);
  if (web) paths.set(2, webFolder);
  const names = new Map([[1, 'main-api'], [2, 'main-web'], [MANAGER_SLOT, 'manager'], [screenKey(SCREEN), SCREEN], [7, 'main-shop']]);
  const words = (content: ChatContent) => content.map((part) => (part.type === 'text' ? part.text : '')).join(' + ');
  const slotOfProject = (projectPath: string) => [...paths].find(([, each]) => each === projectPath)?.[0] ?? -1;
  const sessionIn = (pane: string) => {
    if (pane === RUNNER) return 'worker';
    return pane === RUNNERS_MAIN && isMainRunners ? session : undefined;
  };
  const agentIn = (pane: string) => [SCREEN, TERMINAL, RUNNER].includes(pane);
  const mail = appMail({
    database: records.database, failed: (error) => { throw error; }, now: () => Date.now(), slotOfProject,
    projectPath: (slot) => paths.get(slot),
    openSlots: () => [...paths.keys()], openPanes: (slot) => (slot === 1 ? [2, 3, 4, 5] : []),
    agentIn, screenIn: (pane) => pane === SCREEN, sessionIn,
    hand: (key) => (_id, content) => { given.push([names.get(key) ?? '?', words(content)]); return 'queued'; },
    address: (key) => {
      if (key === screenKey(SCREEN)) return { project: '/work/api', place: 2 };
      const project = paths.get(key);
      return project === undefined ? null : { project, place: 0 };
    },
    tellAgent: (pane, text, writtenFor) => {
      if (pane !== RUNNER && pane !== RUNNERS_MAIN) return undefined;
      if (writtenFor !== undefined && writtenFor !== sessionIn(pane)) return Promise.resolve(NOT_FOR_IT);
      given.push([pane, text]);
      return Promise.resolve(refused === null ? null : { refused });
    },
    type: (pane, text) => { given.push([pane, text]); },
    prompt: (pane, text, from) => {
      const stopped = mail.stopped(from, pane);
      if (stopped === null) mail.tellTerminal(pane, text, from);
      return stopped;
    },
    gaveWork: (pane, slot) => { worked.push(`${pane} by ${slot}`); },
    tellPerson: (text) => { told.push(text); },
    exchangeLimit: () => limit,
  });
  const answer = messageRequests({ slotOfProject, agentIn, addressOfPane: mail.addressOfPane, send: mail.sendMessage, exchangeLimit: () => limit }, async () => ({ ok: true, output: 'another door' }));
  const from = (pane: string) => ({ directory: '/work', pane, paneProject: paths.get(paneFromId(pane).slot) });
  const says = (pane: string, to: string, text: string) => answer({ ...from(pane), args: [MESSAGE_REQUEST, to, text] });
  return {
    mail, given, told, worked, answer, from, says,
    refuse: (reason: string | null) => { refused = reason; },
    setLimit: (changed: number) => { limit = changed; },
    closes: (slot: number) => { mail.projectClosed(paths.get(slot) ?? ''); paths.delete(slot); },
    states: () => records.database.prepare('SELECT state FROM messages ORDER BY id').all().map((row) => row.state),
    restart: (changed: { isMainRunners?: boolean; session?: string } = {}) => app({ records: testRecords(copyAsKilled(records.file)), webFolder, ...changed }),
  };
}

describe('a message for an agent of the runner\'s', () => {
  it('counts as delivered once the agent has it', async () => {
    const { mail, given, states } = app();
    mail.tellTerminal(RUNNER, 'the build is green');
    expect(states()).toEqual(['handed']);
    await Promise.resolve();
    expect(given).toEqual([[RUNNER, 'the build is green']]);
    expect(states()).toEqual(['delivered']);
  });

  it('reaches one that is its page\'s main, by its slot', async () => {
    const { mail, given, states } = app();
    mail.tell(7, 'worker 3 is done');
    await Promise.resolve();
    expect(given).toEqual([[RUNNERS_MAIN, 'worker 3 is done']]);
    expect(states()).toEqual(['delivered']);
  });

  it('goes from an agent in the sandbox to a main that is one too, and to no Claude screen there since', async () => {
    const before = app({ refused: 'the agent is still starting' });
    await before.says(RUNNER, 'main-shop', 'push it');
    before.mail.tell(7, 'terminal 5 finished');
    await Promise.resolve();
    expect(before.states()).toEqual(['written', 'written']);

    const still = before.restart();
    still.mail.agentUp(RUNNERS_MAIN);
    expect(still.given.map(([to]) => to)).toEqual([RUNNERS_MAIN, RUNNERS_MAIN]);

    const { mail, given, told, states } = before.restart({ isMainRunners: false });
    mail.deliver({ project: '/work/shop', place: 0 });
    expect(given).toEqual([['main-shop', expect.stringContaining('terminal 5 finished')]]);
    expect(states()).toEqual(['dropped', 'handed']);
    expect(told).toEqual([expect.stringContaining('main-shop')]);
  });

  it('is dropped and told to the person when an agent that may do more is there now', async () => {
    const before = app({ refused: 'the agent is still starting' });
    await before.says(RUNNER, 'main-shop', 'push it');
    before.mail.tell(7, 'terminal 5 finished');
    await Promise.resolve();
    const { mail, given, told, states } = before.restart({ session: 's2' });
    mail.agentUp(RUNNERS_MAIN);
    await Promise.resolve();
    expect(given).toEqual([[RUNNERS_MAIN, expect.stringContaining('terminal 5 finished')]]);
    expect(states()).toEqual(['dropped', 'delivered']);
    expect(told).toEqual([expect.stringMatching(/main-shop.*may do more/)]);
  });

  it('waits again alone when another is still on its way', async () => {
    const { mail, states, refuse } = app();
    refuse('Not installed');
    mail.tellTerminal(RUNNER, 'the build is green');
    refuse(null);
    mail.tellTerminal(RUNNER, 'rebase on main');
    expect(states()).toEqual(['handed', 'handed']);
    // The first is answered before the second.
    await Promise.resolve();
    expect(states()).toEqual(['written', 'delivered']);
  });

  it('waits when the agent did not get it, and is given again once one is up', async () => {
    const { mail, given, states } = app({ refused: 'Not installed' });
    mail.tellTerminal(RUNNER, 'the build is green');
    await Promise.resolve();
    expect(states()).toEqual(['written']);
    mail.agentUp(RUNNER);
    expect(given).toHaveLength(2);
    expect(given[1][1]).toContain('the build is green');
  });
});

describe('a message from one session to another', () => {
  it('reaches a main of another project, a worker\'s screen and a worker\'s terminal, from the session that sent it', async () => {
    const { says, given } = app();
    expect(await says('1:0', 'main-web', 'the schema changed')).toEqual({ ok: true, output: 'sent to main-web' });
    await says(SCREEN, 'main-api', 'which port?');
    await says('2:0', 'api-terminal-4', 'rebase on main');
    expect(given.map(([to]) => to)).toEqual(['main-web', 'main-api', TERMINAL]);
    expect(given.map(([, text]) => sessionMessage(text))).toEqual([
      { sender: 'main-api', said: 'the schema changed' },
      { sender: 'api-terminal-3', said: 'which port?' },
      { sender: 'main-web', said: 'rebase on main' },
    ]);
  });

  it('knows the pane of a name, while its project is open', () => {
    expect([app().mail.paneNamed('main-api'), app().mail.paneNamed('main-web'), app({ web: false }).mail.paneNamed('main-web'), app().mail.paneNamed('nobody')])
      .toEqual(['1:0', '2:0', undefined, undefined]);
  });

  it('is kept for the main of a project that is closed, and given to it once that opens', async () => {
    // Known by its name since it was open once.
    const webFolder = path.join(temporaryFolder('closed-'), 'web');
    mkdirSync(webFolder);
    holdProjectName(webFolder);
    const closed = app({ web: false, webFolder });
    expect(await closed.says('1:0', 'main-web', 'the schema changed')).toEqual({ ok: true, output: expect.stringContaining('kept for main-web') });
    expect(closed.given).toEqual([]);
    const later = closed.restart();
    expect(later.mail.owed(2)).toBe(true);
    later.mail.deliver({ project: webFolder, place: 0 });
    expect(later.given.map(([to]) => to)).toEqual(['main-web']);
  });

  it('is refused for a closed project whose folder is gone, which never opens to be given it', async () => {
    holdProjectName('/work/moved-away');
    const { says, states } = app();
    expect(await says('1:0', 'main-moved-away', 'hi')).toEqual({ ok: false, output: expect.stringContaining('no session is called main-moved-away') });
    expect(states()).toEqual([]);
  });

  it('is work for the worker when a main sent it, never when another worker did', async () => {
    const { says, worked } = app();
    await says('2:0', 'api-terminal-3', 'one more fix');
    await says(TERMINAL, 'api-terminal-3', 'which port?');
    await says('1:0', 'main-web', 'hi');
    expect(worked).toEqual([`${SCREEN} by 2`]);
  });

  it('is refused for a name nobody has, for itself, for an empty text, and from a shell or outside the app', async () => {
    const { says, answer, from, given } = app();
    expect(await says('1:0', 'main-nowhere', 'hi')).toEqual({ ok: false, output: expect.stringContaining('no session is called main-nowhere. Open now: main-api, api-terminal-3, api-terminal-4, api-terminal-6, main-') });
    expect(await says('1:0', 'main-api', 'hi')).toEqual({ ok: false, output: 'main-api is this session' });
    expect((await says('1:0', 'main-web', '')).ok).toBe(false);
    expect(await says(SHELL, 'main-api', 'hi')).toEqual({ ok: false, output: OUTSIDE_PANE });
    expect(await answer({ directory: '/work', args: [MESSAGE_REQUEST, 'main-api', 'hi'] })).toEqual({ ok: false, output: OUTSIDE_PANE });
    expect(await answer({ ...from('1:0'), args: ['list'] })).toEqual({ ok: true, output: 'another door' });
    expect(given).toEqual([]);
  });

  it('is answered with the usage and its limit when it names no session', async () => {
    const { answer, from } = app({ limit: 25 });
    expect(await answer({ ...from(RUNNER), args: [MESSAGE_REQUEST] })).toEqual({ ok: true, output: messageUsage(25) });
  });

  it('is held to a limit changed in the middle of an exchange', async () => {
    const { says, setLimit } = app({ limit: 2 });
    await says('1:0', 'api-terminal-3', 'and you?');
    await says(SCREEN, 'main-api', 'and you?');
    expect((await says('1:0', 'api-terminal-3', 'and you?')).ok).toBe(false);
    setLimit(3);
    expect((await says('1:0', 'api-terminal-3', 'and you?')).ok).toBe(true);
    expect((await says(SCREEN, 'main-api', 'and you?')).ok).toBe(false);
  });

  it('is stopped after 10 back and forth, and goes on once something ends the exchange', async () => {
    const { says, told, mail } = app();
    const talk = async () => {
      for (let sent = 0; sent < DEFAULT_EXCHANGE_LIMIT; sent++) {
        const answered = await (sent % 2 ? says(SCREEN, 'main-api', 'and you?') : says('1:0', 'api-terminal-3', 'and you?'));
        expect(answered.ok).toBe(true);
      }
    };
    await talk();
    expect(await says('1:0', 'api-terminal-3', 'and you?')).toEqual({ ok: false, output: expect.stringContaining('not sent') });
    expect(told).toHaveLength(1);
    mail.personSpoke(1);
    await talk();
    mail.reported(SCREEN, 1);
    await talk();
    mail.personTyped(SCREEN);
    expect((await says('1:0', 'api-terminal-3', 'and you?')).ok).toBe(false);
    mail.personSpoke(screenKey(SCREEN));
    await talk();
    mail.cardDone('/work/api');
    await talk();
  });
});

describe('the count of 10', () => {
  const fill = async (says: ReturnType<typeof app>['says']) => {
    for (let sent = 0; sent < DEFAULT_EXCHANGE_LIMIT; sent++) await (sent % 2 ? says(SCREEN, 'main-api', 'and you?') : says('1:0', 'api-terminal-3', 'and you?'));
    expect((await says('1:0', 'api-terminal-3', 'and you?')).ok).toBe(false);
  };

  it('goes with the worker, so the next one in its pane starts at none', async () => {
    const { says, mail } = app();
    await fill(says);
    mail.forgetPane(SCREEN);
    expect((await says('1:0', 'api-terminal-3', 'a new task')).ok).toBe(true);
  });

  it('goes with a closed project\'s workers, and stays between two mains', async () => {
    const { says, mail } = app();
    await fill(says);
    for (let sent = 0; sent < DEFAULT_EXCHANGE_LIMIT; sent++) await (sent % 2 ? says('2:0', 'main-api', 'and you?') : says('1:0', 'main-web', 'and you?'));
    mail.projectClosed('/work/api');
    expect((await says('1:0', 'api-terminal-3', 'a new task')).ok).toBe(true);
    expect((await says('1:0', 'main-web', 'and you?')).ok).toBe(false);
  });
});

describe('what the app says to a session', () => {
  it('is not kept for a closed project when it wakes nobody, and is when it does', () => {
    const { mail, closes, states } = app();
    closes(2);
    mail.tellProject('/work/web', informationOnly('review started'));
    expect(states()).toEqual([]);
    mail.tellProject('/work/web', 'a review stopped');
    expect(states()).toEqual(['written']);
  });

  it('reaches a main by its slot or its project, the manager\'s too', () => {
    const { mail, given } = app();
    mail.tell(1, 'a worker stopped');
    mail.tellProject('/work/web', 'a review stopped');
    mail.tellProject(MANAGER_FOLDER, 'q1 started');
    mail.tell(9, 'nobody there');
    expect(given).toEqual([['main-api', 'a worker stopped'], ['main-web', 'a review stopped'], ['manager', 'q1 started']]);
  });

  it('is typed into a plain shell and kept nowhere, so it is never typed again', () => {
    const { mail, given, states } = app();
    mail.tellTerminal(SHELL, 'close it');
    expect(given).toEqual([[SHELL, 'close it']]);
    expect(states()).toEqual([]);
    mail.tellTerminal(TERMINAL, 'job j1 done');
    expect(states()).toEqual(['delivered']);
  });

  it('tells a draft once it is due', () => {
    const { mail, given } = app();
    const key = mail.draftTo(1, 'worker stopped');
    expect(given).toEqual([]);
    mail.sendDraftTo(1, key, 'worker stopped, #5 open');
    expect(given).toEqual([['main-api', 'worker stopped, #5 open']]);
  });
});

describe('after a restart', () => {
  // Every page that opens at launch asks after every main (startMainsWaitedOn), one already given its message included.
  it('asks after a main again without undoing what it was given meanwhile', () => {
    const before = app();
    before.mail.tell(1, 'a worker stopped');
    const { mail, given, states } = before.restart();
    expect(mail.owed(1)).toBe(true);
    mail.deliver({ project: '/work/api', place: 0 });
    expect(given).toEqual([['main-api', expect.stringMatching(/^a worker stopped \+ .*before/)]]);
    expect(mail.owed(1)).toBe(false);
    expect(states()).toEqual(['handed']);
  });

  it('gives a worker again only what its lost session never took, and asking what it is owed changes nothing', () => {
    const { mail, states } = app();
    mail.tellTerminal(SCREEN, 'job j1 done');
    expect([mail.owed(screenKey(SCREEN)), states()]).toEqual([false, ['handed']]);
    mail.sessionLost(screenKey(SCREEN));
    expect([mail.owed(screenKey(SCREEN)), states()]).toEqual([true, ['written']]);
  });

  it('has nothing to start a main for when all it has are notices that wake nobody', () => {
    const before = app();
    before.mail.tell(1, informationOnly('review started'));
    expect(before.restart().mail.owed(1)).toBe(false);
  });

  it('types what waited for a terminal\'s agent once the panes are back, and leaves a screen\'s to its start', () => {
    const records = testRecords();
    const { mail, given } = app({ records });
    const write = records.database.prepare(`INSERT INTO messages (key, time, receiver_project, receiver_place, text, urgency, state)
      VALUES (?, '2026-12-25T00:00:00.000Z', '/work/api', ?, ?, 'wakes', 'written')`);
    write.run('a', 3, 'job j1 done');
    write.run('b', 2, 'job j2 done');
    mail.panesBack(1);
    mail.panesBack(9);
    expect(given).toEqual([[TERMINAL, 'job j1 done']]);
    expect(mail.owed(screenKey(SCREEN))).toBe(true);
    mail.forgetPane(SCREEN);
    expect(mail.owed(screenKey(SCREEN))).toBe(false);
  });

  it('never forgets a main\'s messages with a pane, and answers no address for a page that is not open', () => {
    const { mail, restart } = app();
    mail.tell(1, 'a worker stopped');
    mail.forgetPane(terminalId(1, 0));
    expect(restart().mail.owed(1)).toBe(true);
    expect(mail.addressOfPane('9:1')).toBeNull();
    expect(mail.draftTo(9, 'x')).toBe('');
  });
});

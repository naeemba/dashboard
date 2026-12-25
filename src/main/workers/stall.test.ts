import { describe, expect, it } from 'vitest';
import { silentMinutes, stalledState, stallRedraws, stallWatch, type StallSweepPorts } from './stall';

const MINUTE = 60_000;

describe('silentMinutes', () => {
  it('is null until the silence reaches the setting, then the whole minutes', () => {
    expect(silentMinutes(0, 19 * MINUTE + 59_999, 20)).toBeNull();
    expect(silentMinutes(0, 20 * MINUTE, 20)).toBe(20);
    expect(silentMinutes(0, 27.5 * MINUTE, 20)).toBe(27);
  });
});

describe('stallWatch', () => {
  const watch = () => {
    const clock = { now: 0 };
    return { clock, stalls: stallWatch(() => 20, () => clock.now) };
  };

  it('never calls a worker no hook has spoken for stalled', () => {
    const { clock, stalls } = watch();
    clock.now = 100 * MINUTE;
    expect(stalls.silentFor('2:1')).toBeNull();
    clock.now = 200 * MINUTE;
    expect(stalls.silentFor('2:1')).toBeNull();
  });

  // A sweep over the panes given, telling each stall into `said`, once the clock has been moved on to
  // `minute` a sweep a minute, as the app's interval does while awake, or at once when asleep.
  type Watch = ReturnType<typeof watch>;
  const sweeper = ({ clock, stalls }: Watch, panes: string[], said: string[], fromUser: (id: string) => boolean = () => false) => (minute: number, { asleep = false } = {}) => {
    const ports = (shown: string[]): StallSweepPorts => ({
      panes: () => shown,
      silentAtWork: (id) => stalls.silentFor(id),
      fromUser,
      tellPane: (id, stall) => { said.push(`${id} ${stall.minutes}${stall.tool ? ` ${stall.tool.name}` : ''}`); return () => { said.push(`${id} withdrawn`); }; },
    });
    for (; !asleep && clock.now < (minute - 1) * MINUTE; clock.now += MINUTE) stalls.sweep(ports([]));
    clock.now = minute * MINUTE;
    return stalls.sweep(ports(panes));
  };

  it('tells a stall once, takes it back at a sign of life, and tells the next one again', () => {
    const watched = watch();
    const { stalls } = watched;
    const said: string[] = [];
    const sweep = sweeper(watched, ['2:1'], said);
    stalls.sign('2:1');
    expect(sweep(21)).toBe(true);
    expect(stalls.silentFor('2:1')).toEqual({ minutes: 21, since: 0 });
    sweep(40);
    expect(said).toEqual(['2:1 21']);
    stalls.sign('2:1');
    expect(said).toEqual(['2:1 21', '2:1 withdrawn']);
    expect(stalls.silentFor('2:1')).toBeNull();
    expect(sweep(40)).toBe(false);
    sweep(60);
    expect(said).toEqual(['2:1 21', '2:1 withdrawn', '2:1 20']);
  });

  it('lists a turn you typed stalled and never tells it', () => {
    const watched = watch();
    const said: string[] = [];
    watched.stalls.sign('2:1');
    expect(sweeper(watched, ['2:1'], said, () => true)(21)).toBe(true);
    expect(said).toEqual([]);
  });

  it('forgets a worker let go of, taking its notice back, so the next one at its number starts afresh', () => {
    const watched = watch();
    const { stalls } = watched;
    const said: string[] = [];
    stalls.sign('2:1');
    sweeper(watched, ['2:1'], said)(30);
    stalls.forget('2:1');
    expect(said).toEqual(['2:1 30', '2:1 withdrawn']);
    expect(stalls.silentFor('2:1')).toBeNull();
  });

  // The clock moved on to `minute` as an awake machine moves it: a read after a longer gap is a wake.
  const awake = (watched: Watch) => (minute: number) => { sweeper(watched, [], [])(minute); };

  it('waits out the pause ceiling for a worker inside a tool call, and names the call', () => {
    const watched = watch();
    const { stalls } = watched;
    const at = awake(watched);
    stalls.sign('2:1', { toolStarted: { id: 'call-1', name: 'Bash', about: 'pnpm check' } });
    at(29);
    expect(stalls.silentFor('2:1')).toBeNull();
    at(31);
    expect(stalls.silentFor('2:1')).toEqual({ minutes: 31, since: 0, tool: { name: 'Bash', about: 'pnpm check', minutes: 31 } });
  });

  it('keeps each call run side by side until its own end, naming the oldest, and drops them all when a turn ends', () => {
    const watched = watch();
    const { stalls } = watched;
    const at = awake(watched);
    const test = { toolStarted: { id: 'call-1', name: 'Bash', about: 'pnpm test' } };
    stalls.sign('2:1', test);
    at(24);
    stalls.sign('2:1', { toolStarted: { id: 'call-2', name: 'Bash', about: 'pnpm typecheck' } });
    stalls.sign('2:1', { toolEnded: 'call-2' });
    at(50);
    expect(stalls.silentFor('2:1')).toBeNull();
    at(55);
    expect(stalls.silentFor('2:1')).toEqual({ minutes: 31, since: 24 * MINUTE, tool: { name: 'Bash', about: 'pnpm test', minutes: 55 } });
    stalls.sign('2:1', { toolEnded: 'call-1' });
    at(80);
    expect(stalls.silentFor('2:1')).toEqual({ minutes: 25, since: 55 * MINUTE });
    stalls.sign('2:1', test);
    stalls.sign('2:1');
    at(105);
    expect(stalls.silentFor('2:1')).toEqual({ minutes: 25, since: 80 * MINUTE });
  });

  it('counts a call told of again from the start it is told with', () => {
    const watched = watch();
    const { stalls } = watched;
    const at = awake(watched);
    at(90);
    stalls.sign('2:1');
    stalls.sign('2:1', { toolStarted: { id: 'call-1', name: 'Bash', about: 'pnpm test', since: 0 } });
    at(120);
    expect(stalls.silentFor('2:1')).toEqual({ minutes: 30, since: 90 * MINUTE, tool: { name: 'Bash', about: 'pnpm test', minutes: 120 } });
  });

  it('counts only the minutes the machine was awake, after a gap between sweeps', () => {
    const watched = watch();
    const { clock, stalls } = watched;
    const said: string[] = [];
    const sweep = sweeper(watched, ['2:1', '2:2', '2:3'], said);
    stalls.sign('2:1');
    stalls.sign('2:2', { toolStarted: { id: 'call-1', name: 'Bash', about: 'pnpm test' } });
    sweep(5);
    // Asleep from minute 5 to 44; 2:3's hook on waking is the look that moves the clocks on.
    clock.now = 44 * MINUTE;
    stalls.sign('2:3');
    expect(sweep(45, { asleep: true })).toBe(false);
    expect(stalls.silentFor('2:3')).toBeNull();
    sweep(59);
    expect(said).toEqual(['2:1 21']);
    sweep(65);
    sweep(70);
    expect(said).toEqual(['2:1 21', '2:3 21', '2:2 32 Bash']);
    expect(stalls.silentFor('2:2')).toEqual({ minutes: 32, since: 38 * MINUTE, tool: { name: 'Bash', about: 'pnpm test', minutes: 32 } });
  });

  it('counts only the awake minutes for a read after waking, before any sweep', () => {
    const watched = watch();
    const { clock, stalls } = watched;
    stalls.sign('2:1', { toolStarted: { id: 'call-1', name: 'Bash', about: 'pnpm test' } });
    awake(watched)(2);
    clock.now = 44 * MINUTE;
    expect(stalls.silentFor('2:1')).toBeNull();
    awake(watched)(75);
    expect(stalls.silentFor('2:1')).toEqual({ minutes: 34, since: 41 * MINUTE, tool: { name: 'Bash', about: 'pnpm test', minutes: 34 } });
  });

  it('tells every stall on sweeps a minute apart, however many workers are silent at once', () => {
    const watched = watch();
    const said: string[] = [];
    watched.stalls.sign('2:1');
    watched.stalls.sign('2:2');
    sweeper(watched, ['2:1', '2:2'], said)(30);
    expect(said).toEqual(['2:1 30', '2:2 30']);
  });
});

describe('unanswered', () => {
  const watch = () => {
    const clock = { now: 0 };
    return { clock, stalls: stallWatch(() => 20, () => clock.now) };
  };

  it('is a silence of 15 minutes with no call running, before the stall\'s 20', () => {
    const { clock, stalls } = watch();
    stalls.sign('2:0');
    // Read each minute, as the sweep does: a longer gap is the machine asleep.
    const read = () => {
      clock.now += MINUTE;
      return stalls.unanswered('2:0');
    };
    for (let minute = 1; minute < 15; minute++) expect(read()).toBeNull();
    expect(read()).toEqual({ minutes: 15, since: 0 });
    expect(stalls.silentFor('2:0')).toBeNull();
  });

  // A long check, or a question to you, is a call running: its silence is the tool's.
  it('is never a silence inside a tool call, nor one with no clock', () => {
    const { clock, stalls } = watch();
    stalls.sign('2:1', { toolStarted: { id: 'c1', name: 'AskUserQuestion', about: '' } });
    clock.now = 60 * MINUTE;
    expect(stalls.unanswered('2:1')).toBeNull();
    expect(stalls.unanswered('2:2')).toBeNull();
  });
});

describe('over', () => {
  // A worker you stopped with Escape waits on you: neither stalled nor a request unanswered.
  it('stops the clock until the next hook', () => {
    const clock = { now: 0 };
    const stalls = stallWatch(() => 20, () => clock.now);
    stalls.sign('2:1');
    stalls.over('2:1');
    for (; clock.now < 30 * MINUTE; clock.now += MINUTE) expect([stalls.silentFor('2:1'), stalls.unanswered('2:1')]).toEqual([null, null]);
    stalls.sign('2:1');
    let stall = null;
    for (let minute = 0; minute < 20; minute++) {
      clock.now += MINUTE;
      stall = stalls.silentFor('2:1');
    }
    expect(stall?.minutes).toBe(20);
  });
});

describe('stalledState', () => {
  it('says the silence, and the call still running when there is one', () => {
    expect(stalledState({ minutes: 20, since: 0 })).toBe('stalled, silent 20 minutes');
    expect(stalledState({ minutes: 31, since: 0, tool: { name: 'Bash', about: 'pnpm check', minutes: 33 } })).toBe('stalled, silent 31 minutes, Bash running 33 minutes');
  });
});

describe('stallRedraws', () => {
  it('redraws while a worker is stalled and once on the sweep after the last stall ends', () => {
    const redraws = stallRedraws();
    expect([false, true, true, false, false].map(redraws)).toEqual([false, true, true, true, false]);
  });
});

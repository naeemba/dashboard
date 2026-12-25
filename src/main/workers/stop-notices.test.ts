import { describe, expect, it } from 'vitest';
import { stopNotices } from './stop-notices';

// A clock moved by hand: `pass` runs every timer due by then.
function clock() {
  let now = 0;
  const timers: { at: number; run: () => void; cancelled: boolean }[] = [];
  const noticed: string[] = [];
  const paused: string[] = [];
  // The notices written down before they are due, `2:1` or `2:1 paused`, and the ones called off.
  const due: string[] = [];
  const calledOff: string[] = [];
  const takenBack: string[] = [];
  // What the pane's finished mark was told: `2:1 read` or `2:1 unread`.
  const finished: string[] = [];
  // The workers whose main is mid-turn.
  const busy = new Set<string>();
  const notices = stopNotices({
    midTurn: (id) => busy.has(id),
    after(ms, run) {
      const timer = { at: now + ms, run, cancelled: false };
      timers.push(timer);
      return () => { timer.cancelled = true; };
    },
    notice: (id, pause) => {
      noticed.push(id);
      if (pause) paused.push(id);
      return () => { takenBack.push(id); };
    },
    due: (id, pause) => { due.push(pause ? `${id} paused` : id); },
    calledOff: (id) => { calledOff.push(id); },
    finished: (id, read) => { finished.push(`${id} ${read ? 'read' : 'unread'}`); },
  }, 100, 10, 1000);
  function pass(ms: number) {
    now += ms;
    for (const timer of timers.filter((each) => !each.cancelled && each.at <= now)) {
      timer.cancelled = true;
      timer.run();
    }
  }
  return { notices, noticed, paused, due, calledOff, takenBack, finished, busy, pass };
}

describe('stopNotices', () => {
  it('tells main once a worker has stayed stopped for the whole grace period', () => {
    const { notices, noticed, pass } = clock();
    notices.state('2:1', 'done');
    pass(99);
    expect(noticed).toEqual([]);
    pass(1);
    expect(noticed).toEqual(['2:1']);
  });

  it('has a stop\'s notice written down the moment it is heard, and called off when it is not told', () => {
    const { notices, noticed, due, calledOff, pass } = clock();
    notices.state('2:1', 'done');
    expect(due).toEqual(['2:1']);
    notices.state('2:1', 'running');
    expect(calledOff).toEqual(['2:1']);
    pass(200);
    expect(noticed).toEqual([]);
  });

  it('keeps it written while main is mid-turn, and calls it off when that turn reads the report', () => {
    const { notices, noticed, due, calledOff, busy, pass } = clock();
    busy.add('2:1');
    notices.state('2:1', 'done');
    pass(100);
    expect([due, noticed, calledOff]).toEqual([['2:1'], [], []]);
    notices.reported('2:1');
    expect(calledOff).toEqual(['2:1']);
  });

  it('says nothing for a pause the worker wakes from inside the grace period', () => {
    const { notices, noticed, pass } = clock();
    notices.state('2:1', 'done');
    pass(50);
    notices.state('2:1', 'running');
    pass(200);
    expect(noticed).toEqual([]);
  });

  it('starts the grace period again at each turn end', () => {
    const { notices, noticed, pass } = clock();
    notices.state('2:1', 'done');
    pass(80);
    notices.state('2:1', 'done');
    pass(80);
    expect(noticed).toEqual([]);
    pass(20);
    expect(noticed).toEqual(['2:1']);
  });

  it('gives one notice per stop, and another only after the worker worked again', () => {
    const { notices, noticed, pass } = clock();
    notices.state('2:1', 'done');
    pass(100);
    notices.state('2:1', 'done');
    pass(100);
    expect(noticed).toEqual(['2:1']);
    notices.state('2:1', 'running');
    notices.state('2:1', 'done');
    pass(100);
    expect(noticed).toEqual(['2:1', '2:1']);
  });

  it('says nothing for a stop the worker reported, before or after it', () => {
    const { notices, noticed, pass } = clock();
    notices.reported('2:1');
    notices.state('2:1', 'running');
    notices.state('2:1', 'done');
    pass(100);
    notices.state('2:2', 'done');
    pass(50);
    notices.reported('2:2');
    pass(100);
    expect(noticed).toEqual([]);
    // The report covered one stop, not every one after it.
    notices.state('2:1', 'running');
    notices.state('2:1', 'done');
    pass(100);
    expect(noticed).toEqual(['2:1']);
  });

  it('keeps no report read after its stop was noticed, so the next stop is still told', () => {
    const { notices, noticed, pass } = clock();
    notices.state('2:1', 'done');
    pass(100);
    notices.reported('2:1');
    notices.state('2:1', 'running');
    notices.state('2:1', 'done');
    pass(100);
    expect(noticed).toEqual(['2:1', '2:1']);
  });

  it('says nothing for a stop that turns into a permission ask', () => {
    const { notices, noticed, pass } = clock();
    notices.state('2:1', 'done');
    notices.state('2:1', 'blocked');
    pass(100);
    expect(noticed).toEqual([]);
  });

  // The notice carries the worker's report: a review started in its pane inside the settle forgets it.
  it('tells a stop not yet told at once when the worker is forgotten, and not a pause', () => {
    const { notices, noticed, takenBack, pass } = clock();
    notices.state('2:2', 'done');
    notices.forget('2:2');
    expect(noticed).toEqual(['2:2']);
    notices.state('2:3', 'done', { background: 1, scheduled: 0 });
    notices.forget('2:3');
    pass(1000);
    expect(noticed).toEqual(['2:2']);
    expect(takenBack).toEqual([]);
  });

  describe('with a Stop hook that says what the session waits on', () => {
    const nothing = { background: 0, scheduled: 0 };

    it('tells main as soon as the report has had time to land, and gives no grace period', () => {
      const { notices, noticed, pass } = clock();
      notices.state('2:1', 'done', nothing);
      pass(9);
      expect(noticed).toEqual([]);
      pass(1);
      expect(noticed).toEqual(['2:1']);
    });

    it('says nothing for a stop that still waits on background work or a wakeup, until one that waits on nothing', () => {
      const { notices, noticed, pass } = clock();
      notices.state('2:1', 'done', { background: 2, scheduled: 0 });
      notices.state('2:2', 'done', { background: 0, scheduled: 1 });
      pass(900);
      expect(noticed).toEqual([]);
      // The task woke it and it ended again without running a tool.
      notices.state('2:1', 'done', nothing);
      pass(10);
      expect(noticed).toEqual(['2:1']);
    });

    it('says nothing for a stop whose report main read in time, even one sent before a pause', () => {
      const { notices, noticed, pass } = clock();
      notices.state('2:1', 'done', nothing);
      pass(5);
      notices.reported('2:1');
      notices.reported('2:2');
      notices.state('2:2', 'done', { background: 1, scheduled: 0 });
      notices.state('2:2', 'done', nothing);
      pass(100);
      expect(noticed).toEqual([]);
    });

    it('tells main once a pause has lasted the ceiling, since nothing may ever wake it', () => {
      const { notices, noticed, paused, pass } = clock();
      notices.state('2:1', 'done', { background: 1, scheduled: 0 });
      notices.reported('2:2');
      notices.state('2:2', 'done', { background: 1, scheduled: 0 });
      pass(1000);
      expect(paused).toEqual(['2:1']);
      // Still the same pause: told once.
      notices.state('2:1', 'done', { background: 1, scheduled: 0 });
      pass(1000);
      expect(noticed).toEqual(['2:1']);
      // Woken at last and ended with nothing in flight: main heard only that it waits, so this stop
      // is told too, as a stop.
      notices.state('2:1', 'done', nothing);
      pass(10);
      expect(noticed).toEqual(['2:1', '2:1']);
      expect(paused).toEqual(['2:1']);
    });

    it('does not tell a pause again when its CI wait ends after main was told of it', () => {
      const { notices, noticed, pass } = clock();
      notices.state('2:1', 'done', { background: 2, scheduled: 0 });
      pass(1000);
      notices.recheck('2:1');
      pass(1000);
      expect(noticed).toEqual(['2:1']);
    });

    it('gives no pause notice on a CI wait ending after the worker stopped', () => {
      const { notices, noticed, paused, pass } = clock();
      notices.state('2:1', 'done', { background: 1, scheduled: 0 });
      pass(1000);
      notices.state('2:1', 'done', nothing);
      pass(10);
      notices.reported('2:1');
      notices.recheck('2:1');
      pass(1000);
      expect(noticed).toEqual(['2:1', '2:1']);
      expect(paused).toEqual(['2:1']);
    });

    it('takes back a notice main has queued when the report is read after it', () => {
      const { notices, noticed, takenBack, pass } = clock();
      notices.state('2:1', 'done', nothing);
      pass(10);
      notices.reported('2:1');
      expect(noticed).toEqual(['2:1']);
      expect(takenBack).toEqual(['2:1']);
      // Taken back once: a second read of a report has nothing left to take back.
      notices.reported('2:1');
      expect(takenBack).toEqual(['2:1']);
    });
    // A finished stop's queued notice is the worker's report, so letting the worker go keeps it; a
    // pause's is only that the worker waits, moot once it is gone.
    describe('when main releases the worker', () => {
      it('keeps a finished stop\'s queued notice, and tells the next worker in the pane of its own stop', () => {
        const { notices, noticed, takenBack, pass } = clock();
        notices.state('2:1', 'done', nothing);
        pass(10);
        notices.forget('2:1');
        notices.state('2:1', 'running');
        pass(1000);
        expect(noticed).toEqual(['2:1']);
        notices.state('2:1', 'done', nothing);
        pass(10);
        expect(noticed).toEqual(['2:1', '2:1']);
        expect(takenBack).toEqual([]);
      });

      it('takes back a pause\'s queued notice', () => {
        const { notices, paused, takenBack, pass } = clock();
        notices.state('2:1', 'done', { background: 1, scheduled: 0 });
        pass(1000);
        notices.forget('2:1');
        expect(paused).toEqual(['2:1']);
        expect(takenBack).toEqual(['2:1']);
      });
    });

    // Queued, a notice main takes the moment its turn ends, before the app reads that turn's result.
    describe('while main is mid-turn', () => {
      it('holds the notice and drops it when the turn read the worker\'s report', () => {
        const { notices, noticed, busy, pass } = clock();
        busy.add('2:1');
        notices.state('2:1', 'done', nothing);
        pass(10);
        expect(noticed).toEqual([]);
        notices.reported('2:1');
        busy.delete('2:1');
        notices.turnOver();
        expect(noticed).toEqual([]);
      });

      it('tells the notice when the turn ends without the report, and only to that main', () => {
        const { notices, noticed, paused, busy, pass } = clock();
        busy.add('2:1');
        busy.add('3:1');
        notices.state('2:1', 'done', nothing);
        notices.state('3:1', 'done', { background: 1, scheduled: 0 });
        pass(1000);
        busy.delete('3:1');
        notices.turnOver();
        expect(noticed).toEqual(['3:1']);
        expect(paused).toEqual(['3:1']);
        busy.delete('2:1');
        notices.turnOver();
        expect(noticed).toEqual(['3:1', '2:1']);
        // Told once: a second turn end has nothing held.
        notices.turnOver();
        expect(noticed).toHaveLength(2);
      });

      it('drops a held notice when the worker works again, and tells it when the worker is forgotten', () => {
        const { notices, noticed, busy, pass } = clock();
        busy.add('2:1');
        busy.add('2:2');
        notices.state('2:1', 'done', nothing);
        notices.state('2:2', 'done', nothing);
        pass(10);
        notices.state('2:1', 'running');
        notices.forget('2:2');
        expect(noticed).toEqual(['2:2']);
        notices.turnOver();
        expect(noticed).toEqual(['2:2']);
      });

      it('gives a held pause a fresh ceiling when its CI wait ends, not the notice at turn end', () => {
        const { notices, noticed, paused, busy, pass } = clock();
        busy.add('2:1');
        notices.state('2:1', 'done', { background: 1, scheduled: 0 });
        pass(1000);
        notices.recheck('2:1');
        busy.delete('2:1');
        notices.turnOver();
        expect(noticed).toEqual([]);
        pass(1000);
        expect(paused).toEqual(['2:1']);
      });

      it('tells only the stop when a held pause is followed by a stop in the same turn', () => {
        const { notices, noticed, paused, busy, pass } = clock();
        busy.add('2:1');
        notices.state('2:1', 'done', { background: 1, scheduled: 0 });
        pass(1000);
        // The turn ends before the stop comes due: the pause it replaced is no longer held.
        notices.state('2:1', 'done', nothing);
        busy.delete('2:1');
        notices.turnOver();
        pass(2000);
        expect(noticed).toEqual(['2:1']);
        expect(paused).toEqual([]);
      });
    });
  });
});

describe('stopNotices finished', () => {
  it('marks a worker finished and read once its notice is told to an idle main', () => {
    const { notices, finished, pass } = clock();
    notices.state('2:1', 'done', { background: 0, scheduled: 0 });
    expect(finished).toEqual([]);
    pass(10);
    expect(finished).toEqual(['2:1 read']);
  });

  it('never marks a worker finished on a stop paused on its own work, even past the ceiling', () => {
    const { notices, finished, noticed, pass } = clock();
    notices.state('2:1', 'done', { background: 1, scheduled: 0 });
    pass(1000);
    expect(noticed).toEqual(['2:1']);
    expect(finished).toEqual([]);
  });

  it('marks it finished unread while main is mid-turn, and read when the turn takes the notice', () => {
    const { notices, finished, busy, pass } = clock();
    busy.add('2:1');
    notices.state('2:1', 'done', { background: 0, scheduled: 0 });
    pass(10);
    expect(finished).toEqual(['2:1 unread']);
    busy.delete('2:1');
    notices.turnOver();
    expect(finished).toEqual(['2:1 unread', '2:1 read']);
  });

  it('marks it read when main reads its report while the notice is held', () => {
    const { notices, finished, noticed, busy, pass } = clock();
    busy.add('2:1');
    notices.state('2:1', 'done', { background: 0, scheduled: 0 });
    pass(10);
    notices.reported('2:1');
    expect(finished).toEqual(['2:1 unread', '2:1 read']);
    expect(noticed).toEqual([]);
  });

  it('marks it finished and read at once when main read its report before the stop', () => {
    const { notices, finished } = clock();
    notices.reported('2:1');
    notices.state('2:1', 'done', { background: 0, scheduled: 0 });
    expect(finished).toEqual(['2:1 read']);
  });

  it('leaves it unread when the notice went to no main, a turn you typed', () => {
    const finished: string[] = [];
    const notices = stopNotices({
      midTurn: () => false,
      after: (_ms, run) => { run(); return () => undefined; },
      notice: () => undefined,
      due: () => undefined,
      calledOff: () => undefined,
      finished: (id, read) => { finished.push(`${id} ${read ? 'read' : 'unread'}`); },
    });
    notices.state('2:1', 'done', { background: 0, scheduled: 0 });
    expect(finished).toEqual(['2:1 unread']);
  });

  it('marks a held stop finished once when its notice then goes to no main', () => {
    const busy = new Set(['2:1', '2:2']);
    const finished: string[] = [];
    const notices = stopNotices({
      midTurn: (id) => busy.has(id),
      after: (_ms, run) => { run(); return () => undefined; },
      notice: () => undefined,
      due: () => undefined,
      calledOff: () => undefined,
      finished: (id, read) => { finished.push(`${id} ${read ? 'read' : 'unread'}`); },
    });
    notices.state('2:1', 'done', { background: 0, scheduled: 0 });
    notices.state('2:2', 'done', { background: 0, scheduled: 0 });
    busy.delete('2:1');
    notices.turnOver();
    notices.forget('2:2');
    expect(finished).toEqual(['2:1 unread', '2:2 unread']);
  });
});

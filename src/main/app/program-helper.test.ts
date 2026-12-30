import { describe, expect, it } from 'vitest';
import { programHelper, type HelperProcess, type HelperReply, type HelperRequest } from './program-helper';
import type { ProgramAnswer, ProgramCall } from './run-file';

const printing = (text: string): ProgramCall => ({ file: process.execPath, args: ['-e', `process.stdout.write('${text}')`], options: {} });
const printed = (stdout: string): ProgramAnswer => ({ stdout, stderr: '', failure: null });

// A helper process that answers only when the test says so.
class FakeHelper implements HelperProcess {
  readonly asked: HelperRequest[] = [];
  private readonly onMessage: ((reply: HelperReply) => void)[] = [];
  private readonly onExit: (() => void)[] = [];
  postMessage(request: HelperRequest): void { this.asked.push(request); }
  on(event: 'message' | 'exit', listener: (reply: HelperReply) => void): void {
    if (event === 'message') this.onMessage.push(listener);
    else this.onExit.push(listener as () => void);
  }
  reply(reply: HelperReply): void { this.onMessage.forEach((listener) => listener(reply)); }
  exit(): void { this.onExit.forEach((listener) => listener()); }
}

function startedHelpers() {
  const helpers: FakeHelper[] = [];
  const run = programHelper(() => {
    const helper = new FakeHelper();
    helpers.push(helper);
    return helper;
  });
  return { helpers, run };
}

describe('programHelper', () => {
  it('hands each call the answer to it, from one helper', async () => {
    const { helpers, run } = startedHelpers();
    const answers = [run(printing('a')), run(printing('b'))];
    expect(helpers).toHaveLength(1);
    const [first, second] = helpers[0].asked;
    helpers[0].reply('ready');
    helpers[0].reply({ id: second.id, answer: printed('from b') });
    helpers[0].reply({ id: first.id, answer: printed('from a') });
    expect(await Promise.all(answers)).toEqual([printed('from a'), printed('from b')]);
  });

  it('runs the call here while no helper can be started', async () => {
    let starts = 0;
    const run = programHelper(() => { starts += 1; return null; });
    expect(await run(printing('here'))).toEqual(printed('here'));
    await run(printing('here'));
    expect(starts).toBe(2);
  });

  it('fails a call its helper stopped on, never running it twice, and starts another for the next', async () => {
    const { helpers, run } = startedHelpers();
    const stopped = run(printing('twice'));
    helpers[0].reply('ready');
    helpers[0].exit();
    expect(await stopped).toMatchObject({ stdout: '', failure: { message: expect.stringContaining('stopped before it answered') } });
    void run(printing('next'));
    expect(helpers[1].asked).toHaveLength(1);
  });

  it('runs calls here from then on when the helper stops before it is ready', async () => {
    const { helpers, run } = startedHelpers();
    const waiting = run(printing('waiting'));
    helpers[0].exit();
    expect(await waiting).toEqual(printed('waiting'));
    expect(await run(printing('later'))).toEqual(printed('later'));
    expect(helpers).toHaveLength(1);
  });
});

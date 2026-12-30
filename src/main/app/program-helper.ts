import { runHere, type ProgramAnswer, type ProgramCall } from './run-file';

// Main's side of the program helper, the process main's short programs are started from (run-file.ts says why).

export type HelperRequest = { id: number; call: ProgramCall };
// `ready` once, before any answer.
export type HelperReply = 'ready' | { id: number; answer: ProgramAnswer };

// What is needed of the process. Electron's UtilityProcess is one; a test hands in its own.
export type HelperProcess = {
  postMessage(request: HelperRequest): void;
  on(event: 'message', listener: (reply: HelperReply) => void): unknown;
  on(event: 'exit', listener: () => void): unknown;
};

// `start` answers null while no process can be started yet, and the call then runs in main. A helper that
// stops is started again by the next call.
export function programHelper(start: () => HelperProcess | null): (call: ProgramCall) => Promise<ProgramAnswer> {
  let helper: HelperProcess | null = null;
  // The calls the helper has not answered yet.
  const waiting = new Map<number, { call: ProgramCall; resolve(answer: ProgramAnswer): void }>();
  // One that stopped before it was ready would do so every time: from then on programs run in main.
  let isBroken = false;
  let lastId = 0;

  function startHelper(): HelperProcess | null {
    const started = start();
    if (started === null) return null;
    let isReady = false;
    started.on('message', (reply) => {
      if (reply === 'ready') {
        isReady = true;
        return;
      }
      waiting.get(reply.id)?.resolve(reply.answer);
      waiting.delete(reply.id);
    });
    started.on('exit', () => {
      helper = null;
      isBroken = !isReady;
      const left = [...waiting.values()];
      waiting.clear();
      for (const { call, resolve } of left) {
        // Never run a second time once it may have run: a comment pushed twice is two.
        if (isReady) resolve({ stdout: '', stderr: '', failure: { message: `the process that runs ${call.file} stopped before it answered` } });
        else void runHere(call).then(resolve);
      }
    });
    return started;
  }

  return (call) => {
    if (!isBroken) helper ??= startHelper();
    const running = helper;
    if (running === null) return runHere(call);
    return new Promise((resolve) => {
      const id = ++lastId;
      waiting.set(id, { call, resolve });
      running.postMessage({ id, call });
    });
  };
}

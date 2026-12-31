import type { SandboxRole } from '../sandbox/sandbox-request';
import { PUSHING_OFF } from './door-protocol';
import type { MayMerge } from './forge-command';
import type { Frame } from './frames';

// Which branches an agent pushes to. A worker has only the one it was started on: another card's branch can be one
// a run outside the sandbox works on, with the person's rights (sandbox-decision-11).

export type PushesTo = MayMerge;

export const pushesToFor = (role: SandboxRole['role'], isOpen: boolean, startBranch: string | null): PushesTo =>
  !isOpen ? 'none' : role === 'worker' ? { ownBranch: startBranch } : 'any';

const ONLY_OWN = 'a worker pushes only to the branch it was started on';
// Whether git failed for this refusal. Over ssh git adds that it lost the connection, which it did not.
export const isPushRefusal = (gitWords: string): boolean => gitWords.includes(ONLY_OWN);

// For one who pushes nowhere at all.
export function noPushRefusal(pushesTo: PushesTo): string | null {
  if (pushesTo === 'none') return PUSHING_OFF;
  if (pushesTo === 'any' || pushesTo.ownBranch !== null) return null;
  return `${ONLY_OWN}, and this one was started on none. The project's main has to push it`;
}

export function pushRefusal(pushesTo: PushesTo, reference: string): string | null {
  if (typeof pushesTo === 'string' || pushesTo.ownBranch === null) return noPushRefusal(pushesTo);
  const { ownBranch } = pushesTo;
  if (reference === `refs/heads/${ownBranch}`) return null;
  return `${ONLY_OWN}, ${ownBranch}, and not to ${reference}. The project's main pushes anywhere else`;
}

// What git sends first in a push over ssh, each in a packet with its length before it: a commit where a shallow clone
// ends, or the old hash, the new one and the reference, with what git can do behind the first. Only whole lines of
// that form: a server may read another one its own way.
const SHALLOW = /^shallow ([\da-f]{40}|[\da-f]{64})\n?$/;
const UPDATE = /^(?:[\da-f]{40} [\da-f]{40}|[\da-f]{64} [\da-f]{64}) ([^\0\n]+)(?:\0[^\n]*)?\n?$/;
const LENGTH = /^[\da-f]{4}$/;
const HEADER = 4;
const LAST = '0000';

function packetRefusal(pushesTo: PushesTo, line: string): string | null {
  if (SHALLOW.test(line)) return null;
  if (line.startsWith('push-cert')) return 'a worker\'s push is not signed. Run it with --no-signed';
  const reference = UPDATE.exec(line)?.[1];
  return reference === undefined ? 'this is no push as git sends one' : pushRefusal(pushesTo, reference);
}

// The frames of a push, with each packet passed on once it is looked at. The server does nothing before the last of
// them, so a push to two branches of which one is refused changes neither. What follows is the objects, and passes as
// it is. Once refused it reads on and passes nothing: leaving would close the connection before the reply is sent.
export async function* onlyTo(pushesTo: PushesTo, incoming: AsyncIterable<Frame>, refuse: (why: string) => void): AsyncGenerator<Frame> {
  let left = Buffer.alloc(0);
  let state: 'packets' | 'objects' | 'refused' = 'packets';
  for await (const one of incoming) {
    if (state === 'refused') continue;
    if (state === 'objects' || one.kind !== 'input') {
      yield one;
      continue;
    }
    left = Buffer.concat([left, one.data]);
    while (state === 'packets' && left.length >= HEADER) {
      const header = left.toString('latin1', 0, HEADER);
      if (header === LAST) {
        state = 'objects';
        break;
      }
      const length = LENGTH.test(header) ? Number.parseInt(header, 16) : 0;
      if (left.length < length) break;
      const refusal = packetRefusal(pushesTo, left.toString('utf8', HEADER, length));
      if (refusal !== null) {
        state = 'refused';
        refuse(refusal);
        break;
      }
      yield { kind: 'input', data: left.subarray(0, length) };
      left = left.subarray(length);
    }
    if (state === 'objects') yield { kind: 'input', data: left };
  }
}

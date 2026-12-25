import { once } from 'node:events';
import { Transform, type Writable } from 'node:stream';

// What an agent's helper and the app say over one connection, several streams at once: each piece with its
// kind and its length before it.
//
// From the helper: one `request`, then `input` for the program that runs outside and `end` after the last of
// it. From the app: the program's `output` and `error`, and one `reply` when it is over.

const KINDS = ['request', 'input', 'end', 'output', 'error', 'reply'] as const;
export type FrameKind = (typeof KINDS)[number];
export type Frame = { kind: FrameKind; data: Buffer };

const HEADER = 5;
// A stream comes in pieces far below this; a request holds the texts of a pull request. More is no helper of
// ours, and would be kept in memory until it is whole.
const LONGEST = 32 * 1024 * 1024;

export function frame(kind: FrameKind, data: Buffer | string = ''): Buffer {
  const body = typeof data === 'string' ? Buffer.from(data) : data;
  const header = Buffer.alloc(HEADER);
  header[0] = KINDS.indexOf(kind);
  header.writeUInt32BE(body.length, 1);
  return Buffer.concat([header, body]);
}

export async function writeTo(sink: Writable, data: Buffer | string): Promise<void> {
  if (!sink.destroyed && sink.writable && !sink.write(data)) await Promise.race([once(sink, 'drain'), once(sink, 'close')]);
}

export const framed = (kind: FrameKind): Transform =>
  new Transform({ transform: (piece: Buffer, _encoding, done) => done(null, frame(kind, piece)) });

export async function* frames(stream: AsyncIterable<Buffer>): AsyncGenerator<Frame, undefined> {
  let left = Buffer.alloc(0);
  // Put together once a frame is whole: a long one comes in hundreds of pieces.
  let pieces: Buffer[] = [];
  let missing = HEADER;
  for await (const piece of stream) {
    pieces.push(piece);
    missing -= piece.length;
    if (missing > 0) continue;
    left = Buffer.concat([left, ...pieces]);
    pieces = [];
    while (left.length >= HEADER) {
      const kind = KINDS[left[0]];
      const end = HEADER + left.readUInt32BE(1);
      if (kind === undefined || end > LONGEST) throw new Error('What came is not in the form the app and its helpers use');
      if (left.length < end) break;
      yield { kind, data: left.subarray(HEADER, end) };
      left = left.subarray(end);
    }
    missing = (left.length < HEADER ? HEADER : HEADER + left.readUInt32BE(1)) - left.length;
  }
}

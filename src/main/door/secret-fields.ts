import { Transform } from 'node:stream';
import type { Flag } from './forge-command';
import { wordsOf } from './graphql';

// `gh` and `glab` run with the person's sign-in, so an answer can hold a secret an agent must not have: with a
// project's `runners_token` it registers a runner that gets the project's CI secrets (sandbox-decision-9).
// The fields are known by how their names end, in the REST documents of both forges and in GraphQL. This pattern is
// read by JavaScript, by jq and by Go, so it has only what all three know.
const SECRET_NAME = '(token|secret|password|(api|access|client|private|secret|signing)_?key(_pass)?)$|^pin$';
const SECRET = new RegExp(SECRET_NAME, 'i');

export const HIDDEN = 'hidden from agents';

// The end of a name is enough, and a text before a colon can be of any length.
const NAME_LENGTH = 64;
const [NEWLINE, SPACE, QUOTE, COLON, BACKSLASH] = Buffer.from('\n ":\\');

// Hides the text of each such field in JSON that passes through, and leaves every other byte as it is. Nothing is
// held back: an answer can be of any length, and the runner serves other agents too.
export function hidingFields(): Transform {
  // After a name comes its colon, and then a text that is a secret or not. `hidden`: its place is taken already,
  // which an empty one's is not.
  let state: 'outside' | 'named' | 'colon' | 'text' | 'secret' | 'hidden' = 'outside';
  let isEscaped = false;
  let name = '';
  return new Transform({
    transform(piece: Buffer, _encoding, done) {
      let shownFrom = 0;
      let textFrom = 0;
      const readName = (end: number): void => { name = (name + piece.toString('latin1', Math.max(textFrom, end - NAME_LENGTH), end)).slice(-NAME_LENGTH); };
      // By index: `entries()` takes three times as long.
      for (let at = 0; at < piece.length; at += 1) {
        const byte = piece[at];
        if (state === 'outside' || state === 'named' || state === 'colon') {
          if (byte === QUOTE) {
            state = state === 'colon' && SECRET.test(name) ? 'secret' : 'text';
            if (state === 'secret') this.push(piece.subarray(shownFrom, at + 1));
            name = '';
            textFrom = at + 1;
          } else if (byte === COLON && state === 'named') state = 'colon';
          else if (byte > SPACE) state = 'outside';
          continue;
        }
        // No text goes over a line's end in JSON, so an odd quote in a header is over with its line.
        if (byte === NEWLINE || (byte === QUOTE && !isEscaped)) {
          if (state !== 'text') shownFrom = at;
          const isName = state === 'text' && byte === QUOTE;
          if (isName) readName(at);
          state = isName ? 'named' : 'outside';
        } else if (state === 'secret') {
          this.push(HIDDEN);
          state = 'hidden';
        }
        isEscaped = byte === BACKSLASH && !isEscaped;
      }
      if (state === 'text') readName(piece.length);
      if (state !== 'secret' && state !== 'hidden') this.push(piece.subarray(shownFrom));
      done();
    },
  });
}

// Before the agent's own jq program, which can give a field any name or shape. `|` binds the least of all jq has,
// so nothing the agent writes gets at what stands before it. The line's end closes a comment.
const hideFirst = (program: string): string =>
  `walk(if type == "object" then with_entries(if (.value | type == "string" and . != "") and (.key | test("${SECRET_NAME}"; "i")) then .value = "${HIDDEN}" else . end) else . end) | (${program}\n)`;

// `hidesFields`: what is printed is the forge's answer as it came, and has to go through `hidingFields`. Else a jq
// program runs, and gets the answer with the secrets hidden. What it prints is not looked at again,
// as a comment it reads can have `"token": "x"` in it. (Neither program runs it on an error, which is only a message.)
export function hideInFlags(flags: readonly Flag[]): { flags: Flag[]; hidesFields: boolean } {
  const isProgram = (flag: Flag | undefined): boolean => flag?.name === 'jq' && (flag.value ?? '').trim() !== '';
  return {
    flags: flags.map((flag) => (isProgram(flag) ? { ...flag, value: hideFirst(flag.value ?? '') } : flag)),
    hidesFields: !isProgram(flags.findLast(({ name }) => name === 'jq')) || flags.some(({ name, value }) => name === 'output' && value === 'ndjson'),
  };
}

// In GraphQL a query gives a field another name (`x: runnersToken`), so it is refused for what it asks.
// `also`: the names one forge has beside those.
export function secretFieldRefusal(query: string, also?: RegExp): string | null {
  const field = wordsOf(query).find((word) => SECRET.test(word) || also?.test(word) === true);
  return field === undefined ? null : `this query asks for ${field}, and secrets are hidden from agents`;
}

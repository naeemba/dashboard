import { Transform } from 'node:stream';
import { wordsOf } from './graphql';

// `gh` and `glab` run with the person's sign-in, so an answer can hold a secret an agent must not have: with a
// project's `runners_token` it registers a runner that gets the project's CI secrets (sandbox-decision-9).
// The fields are known by how their names end, in the REST documents of both forges and in GraphQL. This pattern is
// read by JavaScript, by jq and by Go, so it has only what all three know.
const SECRET_NAME = '(token|secret|password|(api|access|client|private|secret|signing)_?key(_pass)?)$|^pin$';
const isSecret = (name: string): boolean => new RegExp(SECRET_NAME, 'i').test(name);

export const HIDDEN = 'hidden from agents';

// The end of a name is enough, and a text before a colon can be of any length.
const NAME_LENGTH = 64;
const [NEWLINE, QUOTE, COLON, BACKSLASH] = Buffer.from('\n":\\');
const SPACES = new Set(Buffer.from(' \t\r\n'));

// Hides the text of each such field in JSON that passes through, and leaves every other byte as it is. Nothing is
// held back: an answer can be of any length, and the runner serves other agents too.
export function hidingFields(): Transform {
  let place: 'outside' | 'text' | 'secret' = 'outside';
  let isEscaped = false;
  let isEmpty = true;
  // The text read last, and what has come since: nothing yet, or its colon.
  let name = '';
  let since: 'name' | 'colon' | null = null;
  return new Transform({
    transform(piece: Buffer, _encoding, done) {
      let shownFrom = 0;
      let textFrom = 0;
      const readName = (end: number): void => { name = (name + piece.toString('latin1', Math.max(textFrom, end - NAME_LENGTH), end)).slice(-NAME_LENGTH); };
      // By index: `entries()` takes three times as long.
      for (let at = 0; at < piece.length; at += 1) {
        const byte = piece[at];
        if (place === 'outside') {
          if (byte === QUOTE) {
            place = since === 'colon' && isSecret(name) ? 'secret' : 'text';
            [name, since, isEscaped, isEmpty, textFrom] = ['', null, false, true, at + 1];
            if (place === 'secret') this.push(piece.subarray(shownFrom, at + 1));
          } else if (byte === COLON && since === 'name') since = 'colon';
          else if (!SPACES.has(byte)) since = null;
          continue;
        }
        // No text goes over a line's end in JSON, so an odd quote in a header is over with its line.
        const isOver = byte === NEWLINE || (byte === QUOTE && !isEscaped);
        if (isOver) {
          if (place === 'secret') shownFrom = at;
          else if (byte === QUOTE) {
            readName(at);
            since = 'name';
          }
          place = 'outside';
        } else if (place === 'secret' && isEmpty) this.push(HIDDEN);
        isEmpty = false;
        isEscaped = byte === BACKSLASH && !isEscaped;
      }
      if (place === 'text') readName(piece.length);
      if (place !== 'secret') this.push(piece.subarray(shownFrom));
      done();
    },
  });
}

type Flag = { name: string; value: string | null };

// Before the agent's own jq program, which can give a field any name or shape. `|` binds the least of all jq has,
// so nothing the agent writes gets at what stands before it. The line's end closes a comment.
const hideFirst = (program: string): string =>
  `walk(if type == "object" then with_entries(if (.value | type == "string" and . != "") and (.key | test("${SECRET_NAME}"; "i")) then .value = "${HIDDEN}" else . end) else . end) | (${program}\n)`;

// `isSeen`: the jq program runs and gets the answer with the secrets hidden. What it prints is not looked at again,
// as a comment it reads can have `"token": "x"` in it. (Neither program runs it on an error, which is only a message.)
// Else what is printed is the forge's answer as it came, for `hidingFields`.
export function hideInFlags(flags: readonly Flag[]): { flags: Flag[]; isSeen: boolean } {
  const isProgram = (flag: Flag | undefined): boolean => flag?.name === 'jq' && (flag.value ?? '').trim() !== '';
  return {
    flags: flags.map((flag) => (isProgram(flag) ? { ...flag, value: hideFirst(flag.value ?? '') } : flag)),
    isSeen: isProgram(flags.findLast(({ name }) => name === 'jq')) && !flags.some(({ name, value }) => name === 'output' && value === 'ndjson'),
  };
}

// In GraphQL a query gives a field another name (`x: runnersToken`), so it is refused for what it asks.
export function secretFieldRefusal(query: string): string | null {
  const field = wordsOf(query).find(isSecret);
  return field === undefined ? null : `this query asks for ${field}, and secrets are hidden from agents`;
}

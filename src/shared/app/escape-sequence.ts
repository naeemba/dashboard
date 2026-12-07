// The sequences a command writes to colour a word, move the cursor or set a terminal title, for
// whoever turns a command's output into plain text: all of CSI, intermediate bytes included, OSC up to
// its end (or to the end of its line when it never ends, so one cannot swallow the lines after it),
// and the caret text some logs carry in place of a colour's escape character.
// eslint-disable-next-line no-control-regex -- matching the escape characters is the whole job here
export const ESCAPE_SEQUENCE = /\u001B\][^\u0007\u001B\n]*(?:\u0007|\u001B\\)?|\u001B\[[0-?]*[ -/]*[@-~]|\^\[\[[0-9;]*m/g;

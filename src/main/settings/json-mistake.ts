// The first mistake in a text JSON.parse refuses, with the line to correct, or null for one it reads.
// Not JSON.parse's own message: for `14,` before a closing } it names the line of the }, and for a list
// that ends in a comma it names no place at all. It also quotes the text, and this never does, but for the
// name a value belongs to: settings.json holds the host's token, and the mistake goes to the log.
export function jsonMistake(text: string): string | null {
  if (text.trim() === '') return 'line 1: the file is empty; {} is one with no settings';
  try {
    new Reader(text).whole();
    return null;
  } catch (error: unknown) {
    if (error instanceof Mistake) return `line ${lineAt(text, error.at)}: ${error.message}`;
    throw error;
  }
}

const lineAt = (text: string, at: number): number => text.slice(0, at).split('\n').length;

class Mistake extends Error {
  constructor(readonly at: number, what: string) { super(what); }
}

const NUMBER_OR_WORD = /^(-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?|true|false|null)$/;
// Everything up to the next space or mark, for a word or a number nobody can read.
const WORD = /[^\s,:{}[\]"]+/y;
const NOT_SPACE = /[^ \t\r\n]|$/g;

class Reader {
  private at = 0;
  // Just past the last value or mark, where a comma or a colon that is missing belongs.
  private end = 0;

  constructor(private readonly text: string) {}

  whole(): void {
    this.value('at the start');
    if (this.next() !== '') this.fail('more after the end');
  }

  private fail(what: string, at = this.at): never {
    throw new Mistake(at, what);
  }

  private shown(): string {
    WORD.lastIndex = this.at;
    return WORD.exec(this.text)?.[0] ?? this.text[this.at];
  }

  // The next mark, past any space, '' at the end. Whatever JSON has no such thing as is refused here.
  private next(): string {
    NOT_SPACE.lastIndex = this.at;
    this.at = NOT_SPACE.exec(this.text)?.index ?? this.text.length;
    const mark = this.text[this.at] ?? '';
    if (mark === '\uFEFF') this.fail('a byte order mark; save the file as UTF-8 without one');
    if (mark === '#' || /^\/[/*]/.test(this.text.slice(this.at, this.at + 2))) this.fail('a comment; JSON takes none');
    if (mark === '\'') this.fail('a text in single quotes; it takes double ones');
    return mark;
  }

  private value(where: string): void {
    const mark = this.next();
    if (mark === '{') this.group('}', () => this.entry());
    else if (mark === '[') this.group(']', () => { this.value('in the list'); return 'a value in the list'; });
    else if (mark === '"') this.string();
    else if (/^[,:}\]]?$/.test(mark)) this.fail(`no value ${where}`, this.end);
    else {
      const word = this.shown();
      if (!NUMBER_OR_WORD.test(word)) this.fail(/^[-+.\d]/.test(word) ? 'a number JSON does not take' : 'a text with no double quotes');
      this.at += word.length;
    }
    this.end = this.at;
  }

  // What the value is called in a mistake after it.
  private entry(): string {
    const mark = this.next();
    if (mark !== '"') this.fail(mark === ':' ? 'no name before the colon' : 'a name with no double quotes');
    const name = this.string();
    this.end = this.at;
    if (this.next() !== ':') this.fail('a name with no colon after it', this.end);
    this.at += 1;
    this.value(`after ${name}`);
    return `the value of ${name}`;
  }

  private group(close: '}' | ']', item: () => string): void {
    const open = this.at;
    const opened = `the ${this.text[open]} of line ${lineAt(this.text, open)}`;
    const closes = (mark: string): boolean => {
      if (mark === '') this.fail(`the file ends before ${opened} is closed`);
      if ((mark === '}' || mark === ']') && mark !== close) this.fail(`a ${mark} where ${opened} needs its ${close}`);
      return mark === close;
    };
    this.at += 1;
    for (let comma: number | null = null; ;) {
      const mark = this.next();
      if (closes(mark)) {
        if (comma !== null) this.fail('a comma with nothing after it', comma);
        break;
      }
      if (mark === ',') this.fail('one comma too many');
      const what = item();
      const after = this.next();
      if (closes(after)) break;
      if (after !== ',') this.fail(`no comma after ${what}`, this.end);
      comma = this.at;
      this.at += 1;
    }
    this.at += 1;
  }

  // The text with its quotes.
  private string(): string {
    const start = this.at;
    for (this.at += 1; ; this.at += 1) {
      const mark = this.text[this.at] ?? '\n';
      if (mark === '"') break;
      if (mark === '\n' || mark === '\r') this.fail('a text with no closing quote', start);
      if (mark === '\t') this.fail('a tab inside a text; it is written \\t');
      if (mark < ' ') this.fail('a control character inside a text');
      if (mark !== '\\') continue;
      this.at += 1;
      const escaped = this.text[this.at] ?? '\n';
      if (escaped === 'u' && !/^[\da-fA-F]{4}$/.test(this.text.slice(this.at + 1, this.at + 5))) this.fail('a \\u without its four digits');
      if (escaped === '\n' || escaped === '\r') this.fail('a text with no closing quote', start);
      if (!'"\\/bfnrtu'.includes(escaped)) this.fail(`a \\ before ${escaped}; a \\ itself is written \\\\`);
    }
    this.at += 1;
    return this.text.slice(start, this.at);
  }
}

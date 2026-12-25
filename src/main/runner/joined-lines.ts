import type { SessionLine } from '../../shared/agents/session-line';

// A message is told a few words at a time, each a line of its own. A screen that reads a whole
// conversation gets each run of them as one line, which stands where the last of them did.
export function joinedLines(lines: SessionLine[]): SessionLine[] {
  const joined: SessionLine[] = [];
  let growing: { line: SessionLine; texts: string[] } | null = null;
  const settle = (): void => {
    if (growing === null) return;
    const { line, texts } = growing;
    if (texts.length > 1 && line.kind === 'event' && line.record.kind === 'message') {
      joined.push({ ...line, record: { ...line.record, append: [{ type: 'text', text: texts.join('') }] } });
    } else joined.push(line);
    growing = null;
  };
  for (const line of lines) {
    const text = wordsOf(line);
    if (text === null || growing === null || !isSameMessage(growing.line, line)) {
      settle();
      if (text === null) joined.push(line);
      else growing = { line, texts: [text] };
      continue;
    }
    growing.line = { ...growing.line, order: line.order };
    growing.texts.push(text);
  }
  settle();
  return joined;
}

// The words the line adds to its message, null for one that does anything else.
function wordsOf(line: SessionLine): string | null {
  if (line.kind !== 'event' || line.record.kind !== 'message') return null;
  const { content, append, from, meta } = line.record;
  if (content !== undefined || from !== undefined || meta !== undefined || append?.length !== 1) return null;
  const [part] = append;
  return part.type === 'text' ? part.text : null;
}

function isSameMessage(one: SessionLine, other: SessionLine): boolean {
  if (one.kind !== 'event' || other.kind !== 'event' || one.record.kind !== 'message' || other.record.kind !== 'message') return false;
  return one.session === other.session && one.record.id === other.record.id && one.record.who === other.record.who;
}

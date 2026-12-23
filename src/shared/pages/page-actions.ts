// What Enter, or a click, on a page's row does, read off the attributes page-schema.ts gave it.

export type PageAction =
  | { kind: 'tick'; line: number; checked: boolean; ask: string | null }
  | { kind: 'ask'; text: string }
  | { kind: 'open'; target: { project: string } | { page: string } | { url: string } }
  | { kind: 'none' };

export function pageAction(data: Readonly<Record<string, string | undefined>>): PageAction {
  switch (data.action) {
    case 'tick': {
      const checked = data.checked !== 'true';
      // The question goes only with a tick, never an untick.
      return { kind: 'tick', line: Number(data.line), checked, ask: checked ? data.ask ?? null : null };
    }
    case 'ask': return data.ask ? { kind: 'ask', text: data.ask } : { kind: 'none' };
    case 'open': {
      const open = data.open ?? '';
      if (open.startsWith('project:')) return { kind: 'open', target: { project: open.slice('project:'.length) } };
      if (open.startsWith('page:')) return { kind: 'open', target: { page: open.slice('page:'.length) } };
      return /^https?:\/\//.test(open) ? { kind: 'open', target: { url: open } } : { kind: 'none' };
    }
    default: return { kind: 'none' };
  }
}

// The text the manager's agent is sent, the page named so it knows which file to change.
export const askText = (text: string, file: string): string => `${text}\n\n(Asked from the manager page ~/.dashboard/pages/${file}.)`;

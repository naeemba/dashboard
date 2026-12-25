import type { PermissionResult } from '@anthropic-ai/claude-agent-sdk';
import { askForm, createAskRows, paragraph, type AskRow } from './chat-ask-rows';
import { toolBody } from './chat-entries';
import { declined, permissionChoices, permissionTitle, questionAnswer, questionsOf } from './chat-permission';
import { DECLINED, ELICITATION, type PermissionAsk } from '../../shared/chat/chat-elicitation';
import { isOpenableLink } from '../../shared/panes/links';

// The box over the prompt that holds what Claude is waiting on: a tool call to allow or decline, or
// AskUserQuestion's questions, or an MCP server's form, one at a time. The rows are chat-ask-rows.ts's,
// and what each answers with is chat-permission.ts's.

export type AskPanel = {
  element: HTMLElement;
  show(ask: PermissionAsk | null): void;
  focus(): void;
};

export function createAskPanel(onAnswer: (id: string, result: PermissionResult) => void, openLink: (url: string) => void): AskPanel {
  const rows = createAskRows();
  const { element, row, typedRow, draw } = rows;

  function permission(ask: PermissionAsk): void {
    const { choices, start } = permissionChoices(ask);
    const about = ask.description ? [paragraph(ask.description)] : [];
    draw(permissionTitle(ask), [...about, ...toolBody(ask.toolName, ask.input, null)], choices.map((choice) => {
      if ('result' in choice) return row(choice.label, '', () => onAnswer(ask.id, choice.result));
      return typedRow(choice.label, 'Type it and press Enter', (typed) => onAnswer(ask.id, declined(typed)));
    }), start);
  }

  function questions(ask: PermissionAsk): void {
    const asked = questionsOf(ask.input);
    const picked: string[][] = asked.map(() => []);
    const advance = (at: number) => (at + 1 < asked.length ? question(at + 1) : onAnswer(ask.id, questionAnswer(ask.input, picked)));
    function question(at: number): void {
      const { question: text, header, multiSelect, options } = asked[at];
      const next: AskRow[] = options.map((option) => row(
        `${multiSelect ? (picked[at].includes(option.label) ? '[x] ' : '[ ] ') : ''}${option.label}`,
        option.description,
        () => {
          if (!multiSelect) {
            picked[at] = [option.label];
            return advance(at);
          }
          picked[at] = picked[at].includes(option.label) ? picked[at].filter((label) => label !== option.label) : [...picked[at], option.label];
          const keep = rows.selected();
          question(at);
          rows.select(keep);
        },
      ));
      next.push(typedRow('Other', 'Something else — type it and press Enter', (typed) => {
        if (!typed) return;
        picked[at] = multiSelect ? [...picked[at], typed] : [typed];
        advance(at);
      }));
      if (multiSelect) next.push(row('Done', '', () => advance(at)));
      draw(`${header ? `${header} · ` : ''}${text}`, [], next, 0);
    }
    if (asked.length === 0) onAnswer(ask.id, questionAnswer(ask.input, []));
    else question(0);
  }

  // A link is opened here and accepted; a form is askForm's.
  function elicitation(ask: PermissionAsk): void {
    const title = ask.title ?? '';
    const about = ask.description ? [paragraph(ask.description)] : [];
    const decline = () => row('Decline', '', () => onAnswer(ask.id, DECLINED));
    const accept = (updatedInput: Record<string, unknown>) => onAnswer(ask.id, { behavior: 'allow', updatedInput });
    if (ask.input.mode === 'url') {
      const url = String(ask.input.url ?? '');
      if (!isOpenableLink(url)) {
        draw(title, [...about, paragraph(url), paragraph('This link cannot be opened from here.')], [decline()], 0);
        return;
      }
      draw(title, [...about, paragraph(url)], [row('Open the link', '', () => {
        openLink(url);
        accept({});
      }), decline()], 0);
      return;
    }
    askForm(rows, { title, about, schema: ask.input.requestedSchema, accept, decline: () => onAnswer(ask.id, DECLINED) });
  }

  return {
    element,
    show(ask) {
      if (ask === null) rows.hide();
      else if (ask.toolName === 'AskUserQuestion') questions(ask);
      else if (ask.toolName === ELICITATION) elicitation(ask);
      else permission(ask);
    },
    focus: () => rows.select(rows.selected()),
  };
}

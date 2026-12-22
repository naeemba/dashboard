import type { Preview } from './preview';

export type PreviewPanel = {
  element: HTMLElement;
  // `focus` is the answer the keyboard is on, or null while it is on the list.
  draw(preview: Preview | null, focus: number | null, hint: string): void;
};

// The column beside the manager's list: the selected line's detail, which preview.ts decides. A click
// on an answer moves the keyboard there and gives it, as Enter does there (conventions-rule-1).
export function createPreviewPanel(onPick: (index: number) => void): PreviewPanel {
  const element = document.createElement('section');
  element.className = 'manager-panel manager-preview';
  const heading = document.createElement('h2');
  const text = document.createElement('pre');
  text.className = 'manager-tail';
  const answers = document.createElement('ul');
  answers.className = 'manager-list manager-preview-answers';
  const hint = document.createElement('p');
  hint.className = 'manager-muted manager-preview-hint';
  element.append(heading, text, answers, hint);
  // The timer redraws every half minute; an unchanged preview is left alone, so text someone selected
  // in it to copy stays selected.
  let drawn = '';
  return {
    element,
    draw(preview, focus, hintText) {
      const key = JSON.stringify([preview, focus, hintText]);
      if (key === drawn) return;
      drawn = key;
      element.hidden = preview === null;
      if (preview === null) return;
      heading.textContent = preview.heading;
      text.textContent = preview.lines.join('\n');
      text.hidden = preview.lines.length === 0;
      answers.replaceChildren(...preview.answers.map((answer, index) => {
        const item = document.createElement('li');
        item.textContent = answer;
        item.classList.toggle('highlighted', index === focus);
        item.addEventListener('click', () => onPick(index));
        return item;
      }));
      hint.textContent = hintText;
      hint.hidden = preview.answers.length === 0;
    },
  };
}

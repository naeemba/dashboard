// Which row of a strip an element is: its kind and its key, or its words for a heading or `+N more`. An
// agent's row and the summary under it share a key.
const nameOf = (element: HTMLElement): string => `${element.classList[0]} ${element.dataset.key ?? element.textContent}`;

function patch(shown: Element, wanted: Element): void {
  if (shown.isEqualNode(wanted)) return;
  for (const name of shown.getAttributeNames()) if (!wanted.hasAttribute(name)) shown.removeAttribute(name);
  for (const name of wanted.getAttributeNames()) {
    const value = wanted.getAttribute(name) ?? '';
    if (shown.getAttribute(name) !== value) shown.setAttribute(name, value);
  }
  if (wanted.childElementCount > 0 && shown.childElementCount === wanted.childElementCount) {
    [...wanted.children].forEach((child, index) => patch(shown.children[index], child));
  } else if (!shown.isEqualNode(wanted)) shown.replaceChildren(...wanted.childNodes);
}

// Makes the list hold the rows wanted. A row it already has stays the same element with only what changed
// written to it, so its tooltip stays up under the pointer and the list keeps its scroll place. True when
// a row came, went or moved.
export function patchRows(list: HTMLElement, wanted: readonly HTMLElement[]): boolean {
  const before = [...list.children] as HTMLElement[];
  const byName = new Map(before.map((element) => [nameOf(element), element]));
  const rows = wanted.map((row) => {
    const kept = byName.get(nameOf(row));
    if (!kept) return row;
    byName.delete(nameOf(row));
    patch(kept, row);
    return kept;
  });
  const staying = new Set(rows);
  for (const element of before) if (!staying.has(element)) element.remove();
  rows.forEach((row, index) => {
    if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null);
  });
  return before.length !== rows.length || rows.some((row, index) => row !== before[index]);
}

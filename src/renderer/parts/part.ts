// An element with its class and what is in it; a part that is not there is left out.
export function part(tag: string, className = '', ...content: (Node | string | null | undefined)[]): HTMLElement {
  const element = document.createElement(tag);
  if (className !== '') element.className = className;
  element.append(...content.filter((each) => each !== null && each !== undefined));
  return element;
}

import embed, { vega } from 'vega-embed';
import { expressionInterpreter } from 'vega-interpreter';

// One page chart, drawn by vega-embed through vega-interpreter (ast: true), since the window's
// Content-Security-Policy allows no eval. Loaded only once a page has a chart (pages-view.ts).

// Every load refused: a page's chart takes its data inline as `values`, never a file or an address.
const loader = vega.loader();
loader.sanitize = () => Promise.reject(new Error('a page chart takes its data inline, as "values"'));

export async function embedChart(element: HTMLElement, spec: object): Promise<void> {
  const style = getComputedStyle(element);
  const text = style.getPropertyValue('--text').trim() || style.color;
  const line = style.getPropertyValue('--line').trim() || text;
  await embed(element, spec as Parameters<typeof embed>[1], {
    ast: true, expr: expressionInterpreter, actions: false, renderer: 'svg', loader,
    config: {
      background: 'transparent',
      axis: { labelColor: text, titleColor: text, domainColor: line, tickColor: line, gridColor: line },
      legend: { labelColor: text, titleColor: text },
      title: { color: text },
      view: { stroke: 'transparent' },
    },
  });
}

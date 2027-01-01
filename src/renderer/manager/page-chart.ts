import embed, { vega } from 'vega-embed';
import { expressionInterpreter } from 'vega-interpreter';

// One page chart, drawn by vega-embed through vega-interpreter (ast: true), since the window's
// Content-Security-Policy allows no eval. Loaded only once a page has a chart (pages-view.ts).

// Every load refused: a page's chart takes its data inline as `values`, never a file or an address.
const loader = vega.loader();
loader.sanitize = () => Promise.reject(new Error('a page chart takes its data inline, as "values"'));

// The theme's own tokens, which the SVG's inline styles resolve as they are painted, so a drawn chart
// follows a theme change.
const text = 'var(--text)';
const line = 'var(--line)';

// Rejects for a spec that is not JSON too, so one broken chart is that chart's error alone.
export async function embedChart(element: HTMLElement, spec: string): Promise<void> {
  await embed(element, JSON.parse(spec) as Parameters<typeof embed>[1], {
    ast: true, expr: expressionInterpreter, actions: false, renderer: 'svg', loader,
    config: {
      // Resolved: Vega measures its words on a canvas, which reads no custom property.
      font: getComputedStyle(element).fontFamily,
      background: 'transparent',
      axis: { labelColor: text, titleColor: text, domainColor: line, tickColor: line, gridColor: line },
      legend: { labelColor: text, titleColor: text },
      title: { color: text },
      view: { stroke: 'transparent' },
    },
  });
}

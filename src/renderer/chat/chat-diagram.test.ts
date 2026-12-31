import { describe, expect, it } from 'vitest';
import { drawDiagram, withLine } from './chat-diagram';

function svgOf(source: string): string {
  const drawing = drawDiagram(source, 'Inter');
  if ('refused' in drawing) throw new Error(drawing.refused);
  return drawing.svg;
}

function refusalOf(source: string): string {
  const drawing = drawDiagram(source, 'Inter');
  return 'refused' in drawing ? drawing.refused : 'drawn';
}

describe('drawDiagram', () => {
  it('draws mermaid text in the font it is given', () => {
    const svg = svgOf('flowchart TB\n  A[Start] --> B[End]');
    expect(svg).toMatch(/^<svg .*>Start<.*>End<.*<\/svg>$/s);
    expect(svg).toContain('Inter');
  });

  it('gives two diagrams of the same text ids of their own', () => {
    const id = (): string | undefined => / id="([^"]+)"/.exec(svgOf('sankey-beta\na,b,3\nb,c,2'))?.[1];
    const first = id();
    expect(first).toBeDefined();
    expect(id()).not.toBe(first);
  });

  it('refuses a mistake with its line number', () => {
    expect(refusalOf('flowchart TB\n  A --> B\n  C[Open --> D')).toMatch(/line 3\b/i);
  });

  it('names the line of a mistake whose message does not', () => {
    expect(refusalOf('agentflow-beta\n  A@{shape: nosuch}')).toBe('Line 2: No such shape: nosuch.');
  });

  it('refuses a kind it does not know, and text over the limit, with the reason', () => {
    expect(refusalOf('nosuchdiagram\n  a')).toContain('No diagram type');
    expect(refusalOf(`flowchart TB\n  A --> B\n%% ${'x'.repeat(60_000)}`)).toContain('limit');
  });
});

describe('withLine', () => {
  it('names the line only when it is known and the reason does not name it', () => {
    expect(withLine('Too many fields.', 3)).toBe('Line 3: Too many fields.');
    expect(withLine('Parse error on line 3: x', 3)).toBe('Parse error on line 3: x');
    expect(withLine('Unlike line 31, this fails.', 3)).toBe('Line 3: Unlike line 31, this fails.');
    expect(withLine('No diagram type.', 0)).toBe('No diagram type.');
  });
});

describe('a hostile diagram', () => {
  // Each is one Pele draws: a refusal would pass without showing that the drawing is safe.
  it.each([
    ['a script tag', 'flowchart TB\n  A["<script>alert(1)</script>"] --> B'],
    ['an image with an error handler', 'flowchart TB\n  A["<img src=x onerror=alert(1)>"] --> B'],
    ['a javascript: link', 'flowchart TB\n  A --> B\n  click A "javascript:alert(1)"'],
    ['a web link', 'flowchart TB\n  A --> B\n  click A href "https://example.com" _blank'],
    ['a click callback', 'flowchart TB\n  A --> B\n  click A call steal()'],
    ['a remote image', 'flowchart TB\n  A@{ img: "https://example.com/p.png", label: "x" } --> B'],
    ['a remote style', 'stateDiagram-v2\n  [*] --> B\n  classDef remote fill:url(https://example.com/p.svg)\n  class B remote'],
    ['text that turns the safety off', '%%{init: {"securityLevel": "loose", "links": true, "images": true, '
      + '"flowchart": {"htmlLabels": true}, "themeCSS": "@import url(https://example.com/a.css);"}}%%\n'
      + 'flowchart TB\n  A["<img src=x onerror=alert(1)>"] --> B\n  click A href "https://example.com"'],
    ['text that breaks out of the SVG', 'flowchart TB\n  A["</text></svg><script>alert(1)</script><img src=x>"] --> B'],
  ])('with %s runs, loads and opens nothing', (_kind, source) => {
    const svg = svgOf(source);
    expect(svg).toContain('>B</text>');
    expect(svg).not.toMatch(/<(script|style|a|image|img|use|foreignObject|iframe)\b/i);
    expect(svg).not.toMatch(/<[^>]*\s(on\w+|href|xlink:href|src)\s*=/i);
    expect(svg).not.toMatch(/javascript:|steal|example\.com|@import/i);
    expect(svg.match(/<\/?svg\b/g)).toEqual(['<svg', '</svg']);
    expect(svg.endsWith('</svg>')).toBe(true);
  });
});

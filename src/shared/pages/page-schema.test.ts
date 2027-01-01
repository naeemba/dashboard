import { describe, expect, it } from 'vitest';
import { checkPage as checkTree, pageTitle, parsePage, renderPage as renderTree } from './page-schema';
import { NO_LIVE, type PageLive } from './page-live';
import { pageOrder, tickLine, WELCOME_PAGE } from './page-files';

const checkPage = (text: string) => checkTree(parsePage(text));
const renderPage = (text: string, data: PageLive) => renderTree(parsePage(text), data);

const live: PageLive = {
  today: '2026-12-23',
  milestone: (name, project) => (name === 'v2.85' ? { name: project ? `${project} ${name}` : name, done: 7, total: 12 } : null),
  usage: { used: 41, text: '41% of week · under' },
  workers: [{ project: 'dashboard', name: 'terminal 3', state: 'waiting' }],
  pullRequests: [{ project: 'dashboard', number: 727, title: 'Board top row', status: 'checks failed', failing: true }],
  jobs: { running: 1, queued: 2, failed: 0, commands: ['pnpm check'] },
};

describe('checkPage', () => {
  it('passes a page using every tag', () => {
    const page = `---
title: Plan
---
# Plan

{% live source="milestone" name="v2.85" /%}
{% live source="usage" /%}
{% progress value=$milestone.done max=$milestone.total label="Cards" /%}
{% stat label="Merged" value=12 /%}
{% callout type="warning" %}Careful{% /callout %}
{% reminder date="2026-12-30" ask="Cut it?" %}Cut v2.85{% /reminder %}
{% button open="page:release" %}Release{% /button %}

- [x] Done
- [ ] Next {% ask="How did it go?" %}

\`\`\`vega-lite
{"mark": "bar"}
\`\`\`
`;
    expect(checkPage(page)).toEqual([]);
  });

  it('names each mistake on its own one-based line', () => {
    const page = [
      '{% chart /%}',
      '{% live source="weather" /%}',
      '- plain {% ask="x" %}',
      '{% button %}Both missing{% /button %}',
      '{% reminder date="next week" ask="x" %}x{% /reminder %}',
      '{% progress value=$nothing.here /%}',
      '```vega-lite',
      '{ not json',
      '```',
      '{% live source="milestone" /%}',
      '{% button open="file:///etc" %}x{% /button %}',
      '[notes](notes.md)',
    ].join('\n\n');
    expect(checkPage(page).map((found) => found.line)).toEqual([1, 3, 5, 7, 9, 11, 13, 19, 21, 23]);
  });

  it('takes an inline image, and no other', () => {
    expect(checkPage('![shot](data:image/png;base64,iVBORw0=)')).toEqual([]);
    for (const address of ['https://example.com/x.png', 'shot.png']) expect(checkPage(`![shot](${address})`), address).toHaveLength(1);
  });

  it.each([
    '![s](data:image/svg+xml;base64,PHN2Zz4=)', '![s](file:///tmp/a.png)', '[log](file:///tmp/a.log)', '[`log`](<file:///tmp/a b.log>)',
    '![s][shot]\n\n[shot]: data:image/svg+xml;base64,PHN2Zz4=',
  ])('refuses an address the parser leaves as text: %s', (page) => {
    expect(checkPage(page)).toHaveLength(1);
  });

  it('passes such an address shown as code', () => {
    expect(checkPage('`[log](file:///tmp/a.log)`\n\n```\n[log](file:///tmp/a.log)\n```')).toEqual([]);
    expect(checkPage('```\n{% callout %}\n[log](file:///tmp/a.log)\n{% /callout %}\n```')).toEqual([]);
  });

  it('passes a sentence that only looks like such an address', () => {
    expect(checkPage('Blocked [PR 12]: data: not in yet')).toEqual([]);
  });

  it('passes the welcome page', () => {
    expect(checkPage(WELCOME_PAGE)).toEqual([]);
  });
});

describe('renderPage', () => {
  it('draws a task item as a tick row on its zero-based line, with its question', () => {
    const html = renderPage('# T\n\n- [x] Done\n- [ ] Land it {% ask="What was the result?" %}\n', live);
    expect(html).toContain('<li class="page-task checked" data-action="tick" data-line="2" data-checked="true"><span class="page-box">☑</span>Done</li>');
    expect(html).toContain('data-line="3" data-checked="false" data-ask="What was the result?"><span class="page-box">☐</span>Land it </li>');
  });

  it('leaves a plain item a plain item', () => {
    expect(renderPage('- milk\n', live)).toContain('<li>milk</li>');
  });

  it('fills live blocks and the variables from what the app knows', () => {
    const html = renderPage('{% live source="milestone" name="v2.85" project="dashboard" /%}\n\n{% stat label="Left" value=$milestone.total /%}\n\n{% live source="prs" /%}\n\n{% live source="jobs" /%}\n\n{% live source="workers" /%}\n\n{% live source="usage" /%}', live);
    expect(html).toContain('dashboard v2.85');
    expect(html).toContain('<progress value="7" max="12"></progress><span class="page-progress-figure">7/12 done</span>');
    expect(html).toContain('<span class="page-stat-value">12</span>');
    expect(html).toContain('#727 Board top row (dashboard) — checks failed');
    expect(html).toContain('1 running · 2 waiting · 0 failed');
    expect(html).toContain('dashboard · terminal 3 — waiting');
    expect(html).toContain('41% of week · under');
  });

  it('says so when no card has the milestone', () => {
    expect(renderPage('{% live source="milestone" name="v9" /%}', NO_LIVE)).toContain('v9: no card has this milestone');
  });

  it('draws a figure it does not know yet as …, never null or 0', () => {
    for (const variable of ['$milestone.done', '$usage.used']) {
      expect(renderPage(`{% progress value=${variable} label="x" /%}`, NO_LIVE), variable)
        .toContain('<progress></progress><span class="page-progress-figure">…</span>');
      expect(renderPage(`{% stat value=${variable} label="x" /%}`, NO_LIVE), variable).toContain('<span class="page-stat-value">…</span>');
    }
  });

  it('draws a link as a row that opens, beside the tick of the item it is in', () => {
    const html = renderPage('- [ ] Land [#727](https://example.com/727)\n', live);
    expect(html).toContain('data-action="tick"');
    expect(html).toContain('<a href="https://example.com/727" data-action="open" data-open="https://example.com/727">#727</a>');
  });

  it.each([
    ['<page:my plan>', 'page:my plan'], ['page:برنامه', 'page:برنامه'], ['<project:My Project>', 'project:My Project'],
    ['page:%ff', 'page:%ff'], ['https://example.com/a%20b', 'https://example.com/a%20b'],
  ])('opens the name a link was written with: %s', (address, open) => {
    expect(renderPage(`[x](${address})`, live)).toContain(`data-open="${open}"`);
  });

  it('shows a reminder from its date, not before', () => {
    const page = '{% reminder date="2026-12-23" ask="Cut it?" %}Cut v2.85{% /reminder %}';
    expect(renderPage(page, live)).toContain('data-action="ask" data-ask="Cut it?"');
    expect(renderPage(page, { ...live, today: '2026-12-22' })).not.toContain('page-reminder');
  });

  it('draws a chart as its spec for the view to mount, and escapes it', () => {
    const html = renderPage('```vega-lite\n{"title": "<b>"}\n```\n', live);
    expect(html).toContain('<div class="page-chart" data-spec="{&quot;title&quot;: &quot;&lt;b&gt;&quot;}\n"></div>');
  });

  it('renders no HTML a page holds', () => {
    expect(renderPage('<script>alert(1)</script>\n', live)).not.toContain('<script>');
  });

  it('draws buttons with their action', () => {
    const html = renderPage('{% button ask="Draft notes" %}Draft{% /button %} {% button open="project:dashboard" %}Open{% /button %}', live);
    expect(html).toContain('<button type="button" class="base-button page-button" data-action="ask" data-ask="Draft notes">Draft</button>');
    expect(html).toContain('data-action="open" data-open="project:dashboard">Open</button>');
  });
});

describe('pageTitle', () => {
  const titled = (frontmatter: string) => pageTitle('plan.md', parsePage(`---\n${frontmatter}\n---\n# x`));

  it('takes the frontmatter title as YAML reads it, a number as it was typed', () => {
    expect(titled('title: "v2.85 plan"')).toBe('v2.85 plan');
    expect(titled('title: Plan # note')).toBe('Plan');
    expect(titled('title: 2.80')).toBe('2.80');
  });

  it('falls back to the file name with no title, an empty one, or frontmatter that does not parse', () => {
    expect(pageTitle('general.md', parsePage('# x'))).toBe('General');
    expect(titled('title:\nowner: me')).toBe('Plan');
    expect(titled('title: [')).toBe('Plan');
  });
});

describe('pageOrder', () => {
  it('puts general first, then the rest by name', () => {
    expect(pageOrder(['plan.md', 'general.md', 'alpha.md'])).toEqual(['general.md', 'alpha.md', 'plan.md']);
  });
});

describe('tickLine', () => {
  const text = '# T\n\n- [ ] one\n  * [x] two\n1. [ ] three\n- plain\n';

  const tick = (line: number, checked: boolean) => tickLine(text, line, text.split('\n')[line] ?? '', checked);

  it('ticks and unticks the mark on that line alone', () => {
    expect(tick(2, true)).toBe(text.replace('- [ ] one', '- [x] one'));
    expect(tick(3, false)).toBe(text.replace('* [x] two', '* [ ] two'));
    expect(tick(4, true)).toBe(text.replace('1. [ ] three', '1. [x] three'));
  });

  it('refuses a line that is no task item', () => {
    expect(tick(5, true)).toHaveProperty('refused');
    expect(tick(40, true)).toHaveProperty('refused');
  });

  it('refuses another task item that took the place of the one drawn', () => {
    expect(tickLine(text, 2, '- [ ] zero', true)).toHaveProperty('refused');
  });

  it.each([
    ['> - [ ] quoted', 1], ['1. > - [ ] deep', 1], ['- - [ ] twice', 1], ['---\ntitle: x\n---\n\n- [ ] a\n\n  more\n- [x] b', 2],
    ['- **[ ] bold**', 0], ['- \n  - [ ] nested', 1], ['- \n  [ ] next line', 0], ['- # [ ] heading', 0], ['- [ ]glued', 0],
    ['- \\[ ] escaped', 0], ['- &#91; ] entity', 0],
  ])('can tick every item drawn with a checkbox: %j', (page, boxes) => {
    const lines = [...renderPage(page, live).matchAll(/data-line="(\d+)"/g)].map((match) => Number(match[1]));
    expect(lines).toHaveLength(boxes);
    for (const line of lines) expect(tickLine(page, line, page.split('\n')[line], true), String(line)).toBeTypeOf('string');
  });
});

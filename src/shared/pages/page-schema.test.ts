import { describe, expect, it } from 'vitest';
import { checkPage, pageTitle, renderPage } from './page-schema';
import { NO_LIVE, type PageLive } from './page-live';
import { pageOrder, tickLine, WELCOME_PAGE } from './page-files';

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
    ].join('\n\n');
    expect(checkPage(page).map((found) => found.line)).toEqual([1, 3, 5, 7, 9, 11, 13, 19, 21]);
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

  it('says so when no card has the milestone, and before a reading', () => {
    const html = renderPage('{% live source="milestone" name="v9" /%}\n\n{% progress value=$milestone.done label="x" /%}', NO_LIVE);
    expect(html).toContain('v9: no card has this milestone');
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
    expect(html).toContain('<button type="button" class="page-button" data-action="ask" data-ask="Draft notes">Draft</button>');
    expect(html).toContain('data-action="open" data-open="project:dashboard">Open</button>');
  });
});

describe('pageTitle', () => {
  it('takes the frontmatter title, else the file name', () => {
    expect(pageTitle('plan.md', '---\ntitle: "v2.85 plan"\n---\n# x')).toBe('v2.85 plan');
    expect(pageTitle('general.md', '# x')).toBe('General');
  });
});

describe('pageOrder', () => {
  it('puts general first, then the rest by name', () => {
    expect(pageOrder(['plan.md', 'general.md', 'alpha.md'])).toEqual(['general.md', 'alpha.md', 'plan.md']);
  });
});

describe('tickLine', () => {
  const text = '# T\n\n- [ ] one\n  * [x] two\n1. [ ] three\n- plain\n';

  it('ticks and unticks the mark on that line alone', () => {
    expect(tickLine(text, 2, true)).toBe(text.replace('- [ ] one', '- [x] one'));
    expect(tickLine(text, 3, false)).toBe(text.replace('* [x] two', '* [ ] two'));
    expect(tickLine(text, 4, true)).toBe(text.replace('1. [ ] three', '1. [x] three'));
  });

  it('refuses a line that is no task item any more', () => {
    expect(tickLine(text, 5, true)).toHaveProperty('refused');
    expect(tickLine(text, 40, true)).toHaveProperty('refused');
  });
});

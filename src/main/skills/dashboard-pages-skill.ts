// The text of the dashboard-pages skill, which install-skills.ts writes to
// ~/.claude/skills/dashboard-pages/SKILL.md: what the manager's agent reads to build a page. The tags
// it lists are page-schema.ts's, which dashboard-pages-skill.test.ts holds it to.
import { LIVE_SOURCES } from '../../shared/pages/page-live';

export const DASHBOARD_PAGES_SKILL = `---
name: dashboard-pages
description: Read before writing or fixing a manager page, a Markdoc file in ~/.dashboard/pages that the Dashboard app draws as a tab of the manager (a plan, a report, a milestone's progress, a checklist, a chart)
---

A manager page is a Markdoc file in \`~/.dashboard/pages/<name>.md\`: Markdown
plus the \`{% tag %}\` below and nothing else. Each file is a tab of the manager;
\`general.md\` is the first, the rest follow by name. The tab is named by the
frontmatter's \`title:\`, else the file name. The app draws the file again as
soon as it is written, so write it whole and the person sees it.

## The steps

1. Write the page to \`~/.dashboard/pages/<name>.md\`, using only the format
   below.
2. Run \`dashboard page check <name>.md\` (the \`page_check\` tool). It prints each
   error as \`<file>:<line>: <message>\`, or \`ok\`.
3. Fix each error on its line and check again. Done when it prints \`ok\`.

## The format

Markdown: headings, paragraphs, lists, tables, links, code fences. HTML in a
page is drawn as text.

- Task item: \`- [ ] Land #727\` or \`- [x] Done\`. The person ticks it with
  Enter, and the app rewrites that \`[ ]\` in the file.
- Ask on tick: \`- [ ] Land #727 {% ask="What was the result of landing #727?" %}\`.
  When the person ticks it, the question is sent to you, the manager's agent,
  with the page's file named. Leave no blank line inside a list that uses \`ask\`:
  with one, the check says \`Invalid attribute: 'ask'\`.
- Link: \`[#727](https://github.com/...)\`, \`[the plan](page:plan)\` or
  \`[dashboard](project:dashboard)\`. Nothing else opens: a relative path is an error.
- Image: only inline, \`![shot](data:image/png;base64,...)\` (or jpeg, gif, webp).
  A web address is an error: link to it instead. A file cannot be shown or
  linked.
- Chart: a \`\`\`vega-lite fence holding one Vega-Lite JSON spec, its data inline
  as \`"data": {"values": [...]}\`. A \`url\` is refused; the chart takes no
  expressions of its own beyond Vega-Lite's.
- \`{% live source="milestone" name="v2.85" project="dashboard" /%}\`: a block the
  app fills on every draw. \`source\` is one of ${LIVE_SOURCES.map((source) => `\`${source}\``).join(', ')};
  \`name\` is required for a milestone, \`project\` is optional (all open projects
  without it).
- Variables, filled the same way: \`$milestone.done\`, \`$milestone.total\` (the
  page's first live milestone), \`$usage.used\`, \`$workers.total\`,
  \`$workers.waiting\`, \`$workers.exited\`, \`$prs.open\`, \`$prs.failing\`,
  \`$jobs.running\`, \`$jobs.queued\`, \`$jobs.failed\`, \`$today\`.
- \`{% progress value=3 max=10 label="Cards done" /%}\`: a bar; \`value\` and \`max\`
  take a number or a variable, \`max\` is 100 unless set.
- \`{% stat label="Merged" value=12 /%}\`: one figure with its label.
- \`{% callout type="warning" %}...{% /callout %}\`: \`type\` is \`note\`, \`tip\`,
  \`warning\` or \`danger\`.
- \`{% reminder date="2026-12-30" ask="v2.85 is due: cut it or move it?" %}Cut v2.85.{% /reminder %}\`:
  nothing before that date; from it, a banner whose Ask button sends you \`ask\`.
- \`{% button ask="Draft the release notes" %}Draft notes{% /button %}\` sends you
  the text; \`{% button open="project:dashboard" %}\`, \`open="page:plan"\` (a page's
  file name without \`.md\`) or \`open="https://..."\` opens it. One of \`ask\` or
  \`open\`.

## An example

\`\`\`\`markdown
---
title: v2.85 plan
---
# v2.85 plan

{% live source="milestone" name="v2.85" /%}

- [x] Card the board top-row work
- [ ] Land #727 to #730 {% ask="What was the result of landing #727 to #730?" %}

{% progress value=$milestone.done max=$milestone.total label="Cards done" /%}

\`\`\`vega-lite
{"data": {"values": [{"day": "12-21", "merged": 2}, {"day": "12-22", "merged": 6}]},
 "mark": "bar",
 "encoding": {"x": {"field": "day", "type": "ordinal"}, "y": {"field": "merged", "type": "quantitative"}}}
\`\`\`

{% button ask="Draft the release notes for v2.85 from the Done cards." %}Draft release notes{% /button %}
\`\`\`\`
`;

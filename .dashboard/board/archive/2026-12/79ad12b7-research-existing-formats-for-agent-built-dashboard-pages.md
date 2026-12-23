---
id: 79ad12b7-7120-4666-9ec8-2e700b5b6710
title: "Research: existing formats for agent-built dashboard pages (components, live data, actions), before building manager pages"
column: Done
order: 741
priority: high
parent: null
createdAt: 2026-12-23T00:37:35.601Z
updatedAt: 2026-12-23T10:25:21.978Z
finishedAt: 2026-12-23T10:25:21.978Z
---

Agreed shape with the user, 2026-12-23. The manager gets user-defined pages, one tab each, General the first. Each page is a file in ~/.dashboard (the user's own config; they sync it in their dotfiles). The manager's terminal agent, or a person by hand, builds a page from components:
- text and headings;
- checklists, where an item can carry an action (on tick, send the manager's agent a message, e.g. "what was the result?");
- progress bars and stats, written by the agent or live;
- charts (bar, line, sparkline);
- tables;
- live blocks the app fills on every draw (usage, a milestone's progress, workers, PRs, jobs);
- reminders (from a date, a banner with a button that messages the agent);
- buttons (message the agent, open a project, page or URL).
Plans, reports and reviews are just pages someone builds; nothing is forced. Actions go to the manager's terminal agent. Tab order for now: Terminal, Browser, pages, More (Queues, Feedback, Log).

The user: "I don't want to invent a language to implement this. If there are good examples and conventions out there, research and find them before building anything, so we can use their knowledge and system."

Research question: which existing format or convention should these pages use? Candidates to check, not limits:
- Markdown-based: Markdoc, MDX, Obsidian (Dataview, Tasks, Charts plugins, callouts), Evidence.dev, Quarto, Observable Framework, GitHub task lists and fenced-block conventions (mermaid, vega-lite).
- Agent-to-UI and declarative card formats: Adaptive Cards, Google's A2UI, MCP-UI / MCP Apps, OpenAI Apps SDK widgets, Vercel AI SDK generative UI, json-render.
- Dashboard configs: Home Assistant Lovelace cards (YAML), Grafana dashboard JSON, Homepage/Dashy/Glance (self-hosted dashboards).
- Chart specs: Vega-Lite, Chart.js config, Mermaid xychart.

For each serious candidate: what it covers of the list above, how actions and live data are expressed, whether agents already write it well (it is in training data, has a schema), readability by hand, licence and the size of a renderer we would embed (Electron renderer, no server), and safety (no arbitrary code from a page).

Deliverable: a recommendation with one pick (or a pick plus one chart spec) and why; the gaps we would still fill ourselves and how, kept to the format's own extension mechanism; one example page in the picked format covering the plan with a tick-to-ask item, a live milestone block, a reminder and a chart. Cite a source for every claim (docs URL). No code changes.

<!-- comment 2026-12-23T00:44:05.979Z -->

Recommendation (research, 2026-12-23): pages are Markdoc files (.md: Markdown plus `{% tag %}`), with charts as Vega-Lite JSON in a ```vega-lite fence.

Why Markdoc:
- It is Markdown first. Text, headings, lists and tables need nothing new.
- It cannot run code. "does not allow mixing arbitrary code and content" (https://markdoc.dev/docs/overview).
- Its extension points are the ones we need: custom tags, custom nodes, variables and functions, all declared by the app. Tags: "Tags can be self-closing" (https://markdoc.dev/docs/tags). Nodes: "You define custom nodes by passing a custom Node to your config object" (https://markdoc.dev/docs/nodes). Variables: "through the variables field on your config object" (https://markdoc.dev/docs/variables).
- `Markdoc.validate` checks a page against our tag schema (https://markdoc.dev/docs/validation). The agent writes a page, gets errors with line numbers, and fixes them.
- It renders to an HTML string without React (https://markdoc.dev/docs/render).
- MIT licence (https://github.com/markdoc/markdoc). About 57 KB gzipped with 0 dependencies (bundlephobia API, @markdoc/markdoc 0.7.0).

Why Vega-Lite for charts:
- It is a declarative JSON spec with a published JSON schema (https://vega.github.io/vega-lite/).
- BSD-3-Clause licence.
- It runs without eval through vega-interpreter (`ast: true`) (https://vega.github.io/vega/usage/interpreter/).
- The cost is about 286 KB gzipped for vega, vega-lite, vega-embed and the interpreter (jsDelivr minified files, gzip -9).
- Mermaid xychart would be about 937 KB gzipped for bar and line only (https://mermaid.js.org/syntax/xyChart.html).
- Chart.js is about 75 KB gzipped, but its options take JS functions (https://www.chartjs.org/docs/latest/general/options.html).

Rejected:
- MDX, Obsidian dataviewjs, Evidence, Observable Framework and Quarto all run code or queries from the page.
- MCP Apps, MCP-UI and the OpenAI Apps SDK render HTML and JS in an iframe.
- Adaptive Cards is JSON and not readable by hand. Its open-source JS renderer has no charts; they are Teams-only.
- A2UI is a streaming JSON message protocol and its basic catalog has no table, chart or progress bar.
- json-render is a mechanism, not a shared vocabulary, and needs React 19 and Zod.
- Lovelace, Grafana, Homepage, Dashy and Glance are dashboard configs with no prose. A Lovelace custom card is arbitrary JS.

Gaps, each filled with Markdoc's own mechanisms:
- Task lists. Markdoc's docs don't mention GFM `- [ ]`. Fill it with a custom `item` node that reads the `[ ]` / `[x]` prefix, so pages keep GitHub's syntax. A tick rewrites that character in the file.
- Tick-to-ask. Use an annotation on the item: `{% ask="..." %}`. The docs show annotations on table-list items; that they work on a plain list item is still to be confirmed when built. The fallback is a `{% check ask="..." %}` tag.
- Live blocks. Use `{% live source="milestone|usage|workers|prs|jobs" ... /%}`. The app re-renders each draw with fresh `variables` (`$milestone.done` and so on).
- Progress and stats: `{% progress value= max= /%}` and `{% stat label= value= /%}`.
- Reminders: `{% reminder date="YYYY-MM-DD" ask="..." %}`. The date form follows the Obsidian Reminder plugin's `(@2026-12-03)` (https://github.com/uphy/obsidian-reminder).
- Buttons: `{% button ask="..." /%}` or `{% button open="project:<name>|page:<name>|https://..." /%}`. A2UI's Button `action.event.userMessage` is the precedent (https://a2ui.org/specification/v1.0-a2ui/).
- Sparkline: a Vega-Lite line with axes off, or Unicode blocks ▁▂▃▅▇ (https://github.com/holman/spark).
- Callouts: a `{% callout type= %}` tag.

Example page (~/.dashboard/pages/v2-85-plan.md):

    ---
    title: v2.85 plan
    ---
    # v2.85 plan

    {% live source="milestone" name="v2.85" /%}

    {% reminder date="2026-12-30" ask="v2.85 is due today: what is left, and do we cut it or move it?" %}
    Cut v2.85, or move what is left to v2.86.
    {% /reminder %}

    ## Steps

    - [x] Card the board top-row work
    - [ ] Land #727 to #730 {% ask="What was the result of landing #727 to #730?" %}
    - [ ] Hand-check board search {% ask="Did the board search hand check pass? What failed?" %}

    {% progress value=$milestone.done max=$milestone.total label="Cards done" /%}

    ## Merged per day

    ```vega-lite
    {
      "$schema": "https://vega.github.io/schema/vega-lite/v6.json",
      "data": {"values": [
        {"day": "12-19", "merged": 3}, {"day": "12-20", "merged": 5},
        {"day": "12-21", "merged": 2}, {"day": "12-22", "merged": 6}
      ]},
      "mark": "bar",
      "encoding": {
        "x": {"field": "day", "type": "ordinal"},
        "y": {"field": "merged", "type": "quantitative"}
      }
    }
    ```

    {% button ask="Draft the release notes for v2.85 from the Done cards." %}Draft release notes{% /button %}
    {% button open="project:dashboard" %}Open dashboard{% /button %}

<!-- comment 2026-12-23T10:25:12.568Z -->

2026-12-23 the user picked both: pages in Markdoc, charts in Vega-Lite ("yes markdoc and vega-lite, go for both"). Build cards follow.

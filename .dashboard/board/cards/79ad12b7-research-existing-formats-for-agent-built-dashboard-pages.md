---
id: 79ad12b7-7120-4666-9ec8-2e700b5b6710
title: "Research: existing formats for agent-built dashboard pages (components, live data, actions), before building manager pages"
column: Doing
order: 3
priority: high
parent: null
createdAt: 2026-12-23T00:37:35.601Z
updatedAt: 2026-12-23T00:37:35.602Z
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

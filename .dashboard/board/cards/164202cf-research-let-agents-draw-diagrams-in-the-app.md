---
id: 164202cf-ba40-4734-a7ca-66d2b6381d34
title: "Research: let agents draw diagrams in the app"
column: Backlog
order: 103
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-28T00:06:05.495Z
updatedAt: 2026-12-28T00:06:05.496Z
---

The person wants to ask an agent to explain something, such as a project's architecture, and see a diagram in the app that the agent can also change later. Today only the manager's pages draw anything: number charts, through Vega-Lite. Nothing draws boxes and arrows.

Research only: no code. Answer with a recommendation.

1. Which library. First candidate is Mermaid (MIT, 13.0.0): the agent writes text, so changing a diagram is editing text, and GitHub draws the same text. Compare it with Excalidraw (MIT, 0.18.1), where a person can move boxes by hand, and with anything else worth a look.
2. Where it shows. Suggested: in the chat first, then in the manager's pages. Pages exist only in the manager today; say what a project page would take.
3. How an agent changes a diagram it drew earlier, in the chat and on a page.
4. Large diagrams. Draw this app's own architecture with each candidate, as one diagram and as an overview with one diagram per part, and show the pictures.
5. What it adds to the app's size and start time, and whether it runs under the app's content security policy without loosening it. A diagram's text comes from an agent, so say how it is kept from running code.
6. Light and dark themes, and reaching a diagram by keyboard.

Open with the person: is telling the agent what to change enough, or do they want to move boxes by hand?

---
id: 164202cf-ba40-4734-a7ca-66d2b6381d34
title: "Research: let agents draw diagrams in the app"
column: Done
order: 858
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-28T00:06:05.495Z
updatedAt: 2026-12-31T12:10:39.579Z
finishedAt: 2026-12-31T12:10:39.579Z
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

<!-- comment 2026-12-31T12:05:43.078Z -->

Research findings, 2026-12-31. No code changed.

**Recommendation.** Agents write diagrams as Mermaid text. The app draws that text with Pele, a small MIT library from the Obsidian team that reads Mermaid and makes SVG. Start with the chat only. If Pele is ever dropped, Mermaid 13 draws the same text, so only the one drawing module changes.

All measurements: Linux, Electron 45.5.0, a trial window with this app's exact Content-Security-Policy. Times are one machine, three window loads each, and vary by tens of milliseconds. The test diagrams come from this repo: the processes from the build entries, the folders from the import statements.

## 1. Which library

| | Version, licence | Built size, all JS (gzip) | Load + first diagram | Under our policy |
|---|---|---|---|---|
| Pele | 1.13.0, MIT | 0.78 MB (0.31) | 140 to 241 ms | draws |
| Mermaid | 13.0.0, MIT | 2.68 MB (1.00) | 59 to 80 ms | draws |
| Mermaid, five diagram types only | 13.0.0, MIT | 1.01 MB (0.36) | 59 to 62 ms | draws |
| Mermaid with the ELK layout | 13.0.0, MIT; elkjs is EPL-2.0 or GPL-3.0+ | 4.12 MB (1.45) | 0.6 to 1.7 s | draws |
| beautiful-mermaid | 1.1.3, MIT | 1.62 MB (0.49) | 0.6 to 0.8 s | draws, but its Google font request is blocked |
| Excalidraw, with its Mermaid converter | 0.18.1 and 3.6.0, MIT | 8.61 MB (2.90), plus 13 MB of fonts | 0.5 to 0.6 s | draws, but its fonts come from the internet and are blocked |
| D2 | 0.5.1, MPL-2.0 | 6.52 MB (4.82) | none | blocked: needs a worker from a blob |
| Graphviz (viz.js) | 3.32.0, MIT | 1.41 MB (0.49) | none | blocked: WebAssembly |

- Pele over Mermaid itself: it draws more compactly, so text stays bigger in a narrow chat. At 680 px wide, the main process folders have 8.4 px text with Pele and 5.2 px with Mermaid; the overview 9.7 and 8.4. It is also smaller, and has a switch that turns links and images off.
- Against Pele: it is a second implementation. It follows Mermaid 12.1 syntax and places boxes its own way, so GitHub's drawing of the same text looks different. Its first diagram is about 0.1 s slower. Last release 2026-10-31.
- Mermaid 13 is a rewrite released on 2026-12-16. It no longer needs a browser to draw and has the clearest error messages. It is the fallback.
- beautiful-mermaid: no push since 2026-05-06, and it merges lines in a big diagram so you cannot tell which arrow goes where.
- tldraw 5.7.0 was not tried: production use needs a licence key.
- GitHub draws `mermaid` blocks in issues, pull requests and Markdown files. Which Mermaid version it runs was not found.

Sources: npm pages of [pele](https://www.npmjs.com/package/pele), [mermaid](https://www.npmjs.com/package/mermaid), [@excalidraw/excalidraw](https://www.npmjs.com/package/@excalidraw/excalidraw), [@excalidraw/mermaid-to-excalidraw](https://www.npmjs.com/package/@excalidraw/mermaid-to-excalidraw), [@d2lang/d2](https://www.npmjs.com/package/@d2lang/d2), [@viz-js/viz](https://www.npmjs.com/package/@viz-js/viz), [beautiful-mermaid](https://www.npmjs.com/package/beautiful-mermaid), [elkjs](https://www.npmjs.com/package/elkjs); [Mermaid 13 release](https://github.com/mermaid-js/mermaid/releases/tag/mermaid%4013.0.0); [Pele compatibility](https://pele.run/compatibility); [tldraw licence key](https://tldraw.dev/sdk-features/license-key); [GitHub diagrams](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams).

## 2. Where it shows

- **Chat first.** The agent screens use the same log view as the Claude screen (`agent-view.ts` calls `createLogView`), so one change in `chat-entries.ts` serves every agent. While an answer streams, the block stays code; it becomes a picture when the message is finished.
- **Manager's pages second.** `page-schema.ts` already turns a `vega-lite` block into a chart; `mermaid` is one more branch beside it, plus a line in the page guide. Pele also runs outside a browser, so `page check` can report a mistake with its line.
- **A project page** is a bigger job. Pages come from one fixed folder, and the page view is built once, for the manager. It would need a folder per project, a watcher per open project, a new project view with its key and help text, and a decision on whether the files are committed.
- **Cheaper than a project page:** a Markdown file in the repo, such as an architecture doc, opened in the Files view. The doc viewer shares the chat's Markdown renderer, so it can draw the same blocks, and GitHub draws them too. The viewer reads a file when it is opened, not while it is open, so a change shows on reopening.

## 3. How an agent changes a diagram

- In the chat: you say what to change, and the agent answers with the whole diagram again. The old one stays above it. Nothing new to build, and no tool to call, so it works with any agent.
- On a page or in a file: the agent edits the text. A manager page redraws by itself.
- Adding one box can shift the others, since the library places them: one extra line made the overview 1375 px wide instead of 1233.

## 4. Large diagrams

Drawn: everything at once (46 boxes, 79 arrows), then an overview (13 boxes) with one diagram each for the main process, the window and the agent path. I looked at the pictures of every candidate that drew.

- The single diagram is not readable in a chat with any library: 5.7 px text with Pele and 4.0 px with Mermaid at 680 px. Opened large it can be followed.
- The overview and its parts read well. The exception is a long left-to-right diagram: the agent path shrank to 5.5 px. Top to bottom suits the chat.
- So the guide should advise: about 15 boxes per diagram, top to bottom, an overview first and then one per part. Advice only, not a refusal.
- Speed is not the limit: the 46-box diagram took 66 ms the first time with Pele.

## 5. Size, start time and safety

- Pele adds 0.78 MB of JavaScript; the app's packed code is 9.8 MB today. Loaded on the first diagram, as the chart code is now, it adds nothing to the window's start by design. That was not measured in the app itself.
- The policy needs no change for Pele or Mermaid.
- Eleven hostile diagrams were tried on each: script tags, an image with an error handler, `javascript:` links, click callbacks, turning safety off from inside the text, remote styles, breaking out of the SVG. No script came through in either; the check read the SVG text. Mermaid's default setting did let through a remote image and a web link; its `stricter` setting removed both. Pele with links and images off let nothing through.
- Two layers, then: the library writes only shapes and text, and the policy blocks inline script behind it. Pele also limits source to 50,000 characters and 5,000 arrows. An error message can quote the diagram, so it must be shown as plain text.

## 6. Themes and keyboard

- Pele and Mermaid colour the SVG through CSS variables. Switching dark to light recoloured a drawn diagram without redrawing it. The app's own theme colours map straight onto them. An agent that sets its own colours can make a box unreadable in the other theme, so the guide should say not to.
- Keyboard: the chat's arrows already select a message. The key that shows a message's image full size can show its diagram too, and the copy key can copy its text. No new key is needed.

## Moving boxes by hand (open)

It would add: you drag a box and it stays there, and you can sketch freely. It would cost: Excalidraw and React (over ten times Pele's code, plus fonts), a drawing stored as coordinates instead of text, somewhere to save it, and a rule for when you and an agent both change it. The converter only goes from Mermaid to Excalidraw, so once a box is moved, the text is no longer the source. GitHub does not draw it. Starting with Mermaid text does not close this off: the converter can open those same diagrams later.

## Smallest version worth building first

1. In a finished chat message, a `mermaid` block is drawn with Pele, links and images off, in the theme's colours.
2. If the text has a mistake, the code block stays, with the error under it.
3. The image key opens it large; the copy key copies its text.
4. One line in what every agent is told: a `mermaid` block is drawn as a picture; keep it small, top to bottom, without colours.

Left for later: manager's pages, docs in the Files view, project pages, zoom and pan, moving by hand.

<!-- comment 2026-12-31T12:10:32.050Z -->

The person chose Pele on 2026-12-31. The findings go on to a spec.

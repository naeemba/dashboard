Approved: Naeem Baghi, 2026-12-31

# Agents can draw diagrams in the chat

Research, with measurements and sources: the comments of card
`164202cf-ba40-4734-a7ca-66d2b6381d34`.

## Why

You ask an agent to explain something, such as how a project is built, and it can only answer in
prose or in boxes made of dashes. Agents already know how to write diagrams as Mermaid text, but
the chat shows that text as code. You should see the diagram, and get a changed one by asking.

## Requirements

Drawing

1. In a finished message, a code block marked `mermaid` is shown as a diagram instead of code. This
   holds on main's screen, a worker's and the manager's, and for every agent the app can run.
2. While the message is still being written, the block is shown as code.
3. It works wherever the chat draws an agent's finished Markdown: replies, plans, and reports and
   subagent messages once unfolded. A conversation reopened later shows its diagrams again.
4. A message with several diagrams shows each one correctly, in its place in the text.
5. A diagram wider than the message shrinks to fit its width. A small one is not enlarged.
6. If the chat was at its end before a diagram appeared, it is still at its end afterwards.
7. Diagrams use the theme's colours and font. Switching between light and dark recolours the ones
   already on screen.

When it cannot be drawn

8. If the text has a mistake, is over the library's limits, or is a kind it does not know, the code
   block stays, with the reason under it as plain text, and the line number when there is one. The
   rest of the message is not affected.
9. If the library itself fails to load, the code block stays, and the reason is shown the same way.
   The reason says that restarting the app may help.

Keyboard and mouse

10. The image key (Alt+I) opens the selected message's diagram over the app at its full size, shrunk
    only when it is wider than the window. One taller than the window scrolls, with the arrow and
    page keys too. Escape, Enter or a click closes it, and the keyboard goes back to where it was. A
    click on a diagram opens it too.
11. Pressing the image key again after closing opens the message's next picture, and starts over
    after the last. Diagrams and images come in the order they appear, then PDFs. Moving the
    selection starts from the first again.
12. A diagram has the same copy button as a code block, and the copy key (Alt+C) reaches it in the
    same way. Both copy the Mermaid text exactly as the agent wrote it.
13. In the sheet that shows a subagent's own conversation, with no message selected, the image key
    and the copy key step through everything the sheet shows, from the top. With a message selected,
    they step through only that message's pictures or code blocks, as in the main chat.

Agents

14. Every agent whose conversation the app draws as a chat is told, in a sentence or two: a
    `mermaid` block in a chat message is drawn as a diagram, and nowhere else in the app; keep one
    to about 15 boxes, top to bottom, with an overview first and one diagram per part when there is
    more; set no colours; to change a diagram, write the whole of it again. A test holds this for
    both places the app keeps such texts: Claude's (`src/main/workers/dispatch.ts`) and every other
    agent's (`src/main/agents/instructions/agent-instructions.ts`).
15. A Claude worker running in a terminal is not told, since a terminal shows the code.
16. This is advice. A larger diagram, or one with colours, is still drawn.

Safety and cost

17. A diagram cannot run code, load anything from the internet or open a link. Tests hold this with
    one hostile diagram of each kind: a script tag, an image with an error handler, a `javascript:`
    link, a web link, a click callback, a remote image, a remote style, text that turns the
    library's safety off, and text that tries to break out of the SVG.
18. The window's Content-Security-Policy does not change.
19. The library is not loaded until the first diagram is drawn.

Documentation

20. The help dialog says that diagrams are drawn and that the image key opens them. The chat's docs
    describe it and record the decision for Pele.

## Not included

- Moving boxes by hand. The diagram is always what its text says.
- Changing an earlier diagram in place. The agent writes a new one, and the old one stays above it.
- Zooming in the large view.
- Diagrams anywhere else: the manager's pages, documents in the Files view, board cards and the /btw
  sheet keep showing the code. Each can follow later with the same drawing module.
- Project pages.
- Saving a diagram as a picture file.

## Approach

The chat draws the block itself, with Pele (MIT, 1.13.0), a library that reads Mermaid text and
makes an SVG. Links and images are turned off in it. One module of ours is the only one that knows
Pele, so it can be replaced by Mermaid 13, which reads the same text.

Not chosen:

- **A tool the agent calls to draw and to update a diagram in place.** It would keep one diagram
  current instead of repeating it. It costs a tool, an id and a saved copy for each diagram, and an
  agent that cannot call our tools could draw nothing.
- **A diagram page for each project.** It would keep diagrams outside the conversation. It costs a
  new view with its key, a folder and a watcher for each project, and a choice about committing the
  files. The chat needs none of this, and nothing here rules it out.
- **Mermaid 13.** It is the reference and matches GitHub's drawing more closely. In a narrow chat
  its text came out smaller: 5.2 px against 8.4 px for the same diagram at 680 px wide.
- **Excalidraw.** Boxes could be moved by hand, at over ten times the code, and a moved drawing is
  no longer its text.

Known costs of Pele: GitHub's picture of the same text is laid out differently, and it follows
Mermaid 12.1, so newer syntax can fail and then shows as in requirement 8.

## Decided for you

You chose Pele. These are mine; say which to change.

- The chat comes first, and alone.
- No moving by hand. This follows from choosing Pele.
- The image key steps through a message's pictures. Today it opens only the first, so an overview
  followed by its parts would leave the parts out of reach of the keyboard. This also changes what
  the key does for messages with several images.
- A tall diagram is not shortened to fit, in the chat or the large view, so its text stays readable
  and you scroll. A chain of 15 boxes is about 1400 px tall.
- The two keys also work in a subagent's sheet, where today they do nothing, for images either.
- Claude workers in a terminal are not told about diagrams.
- A `mermaid` block inside a paste box stays code, since that text is meant for somewhere else.
- No setting to turn diagrams off.
- Colours an agent sets anyway are left as they are, even if they read badly in the other theme.
- Labels in Persian, Arabic or Hebrew were not tried in the research. The build tries one and
  reports how it looks; if it is unreadable, that becomes its own card.

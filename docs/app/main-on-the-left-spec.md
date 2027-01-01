Approved: Naeem Baghi, 2026-12-28

# Main on the left of every project view

Card 3e3dadd0, stage 4 of [the v3 plan](../research/v3-plan.md).

## Why

A person works by talking to main, but main is only on the Terminals view. Open the board to talk
about a card, or a file main just wrote about, and main is gone. They go back and forth, holding one
side in their head. This holds for anyone with a main agent, whichever agent it is.

## Words

- **Main**: the project's main session.
- **The view**: what the right side shows, one of Terminals (the workers), nvim, Board, Notes,
  Browser and Files.
- **The rail**: the strip of icons down the left edge of every page, part of the drawer.

## Requirements

### The page

1. On a project page main is on the left and the view on the right, whichever view is chosen.
   Terminals shows the workers alone on its side.
2. Switching views changes only the right side. Main keeps its scroll position and a half-typed
   message, and does not move.
3. The line between main and the view drags in every view. There is one width for the project, the
   same in all six. Neither side goes under a fifth of the room the two share.
4. The grow and shrink keys, pressed in main, move that line in every view.
5. The web page in the Browser view follows its side when the line moves or main collapses. It never
   covers main.

### Collapsing main

6. Main collapses and comes back by one key, or a button for main at the top of the rail.
   Collapsed, the view has the full width and nothing of main is left beside it.
7. Collapsed is one state for the project: collapse on the board, go to Files, and main is still
   collapsed.
8. The button on the rail has main's state dot, with today's colours: yellow working, red waiting on
   you, green done. It shows whether main is open or collapsed.
9. Collapsing main does not stop it. A turn that runs goes on, and a queued message is sent.
10. Collapsing main while the keyboard is in it moves the keyboard to the view. Bringing main back
    puts the keyboard in main.
11. A main that is collapsed counts as out of sight: when it asks something, you get the notice, the
    sound and the notification, as for any pane you are not looking at.
12. Every way to main brings it back when it is collapsed: the new keys, the rail button, Alt+1, the
    move-left keys from a worker, a notification and the jump to what needs you. The view beside it
    stays.

### The title row

13. The six views are icons at the right end of the project row, the chosen one marked. The name and
    its key show on hover. A view whose feature is off has no icon, as today.
14. The view buttons at the foot of the window are gone from project pages. The status text stays,
    and describes the side that has the keyboard.
15. New Terminal, New Claude and New Agent become one **+** button in the project row, which opens a
    list of the three. The arrow keys walk the list, Enter chooses and Escape closes it. The button
    and the three keys work on Terminals only, as today.

### Keys

16. A view's key shows that view and puts the keyboard in it. Pressed in main for the view already
    on the right, it moves the keyboard there.
17. A view's key pressed inside that same view still goes to what is in it: Ctrl+N in nvim completes
    a word.
18. One new key moves the keyboard between main and the view. From a view with main collapsed, it
    brings main back first. On Terminals it returns to the worker you were last in.
19. With the keyboard in main, the message box and the conversation have all their keys, whichever
    view is beside it. The move-right keys go to the view. The keys that act on workers do so on
    Terminals only, and do nothing beside another view.
20. Both new keys are in the help dialog and can be changed in settings.

### Coming back

21. Each project keeps its view, its width, whether main is collapsed, and which side had the
    keyboard, when you switch project and after a restart.
22. A project saved by an older version opens with main showing and the width it had.

### With the rest of the app

23. Main's agent starts the first time main is on screen, in any view. A project that opens with
    main collapsed does not start it until main is brought back.
24. Terminals with no worker says so, and names the **+** button. When the last worker closes or
    folds while main is collapsed, main comes back.
25. Zooming a pane still fills the page with it, main or a worker. Choosing a view, moving to the
    other side or collapsing main ends the zoom.
26. The changes panel still opens to the right of the workers, on Terminals only, and takes its room
    from both main and the workers, as today.
27. The manager page looks and works as it does today, its section strip too. Its Terminal tab has
    the projects' **+** button, and with no worker says so, as in 15 and 24 (changed 2027-01-01).

## Not included

- The **+** button making the right thing on every view: a card on the board, a tab in the browser.
  A follow-up of its own.
- The same layout for the manager page.
- The new look. This is drawn in today's style.
- Two views side by side, or main on the right.

## Approach

Main moves out of the Terminals view and becomes part of the project page, beside all six views. It
is moved once, and after that nothing about it changes when the view does. The line between the two
sides, which side has the keyboard, and whether main is collapsed belong to the page too. The rules
for those three go in one small module with a test.

It goes in two steps: first main moves out with nothing changed on screen, then the views, the
collapse and the title row are built on that.

Not chosen:

- **Main jumps into whichever view opens.** Less work, but main loses its scroll position and the
  keyboard on each switch, which breaks requirement 2.
- **Terminals always open, the other views drawn over the workers.** Nothing is lost on a switch,
  but the app would take the board for Terminals, and each key and rule that asks for the view would
  need a special case.

What the tests cannot see, such as the keyboard, the drag and the web page's edges, is checked by
hand in a test copy of the app, never the running one. The pull requests carry pictures of it.

## Decided for you

- **The keys.** Ctrl+Shift+Space moves between main and the view. Ctrl+Shift+\ collapses main and
  brings it back. Both are the same on a mac, and neither is used by the app today. The
  app cannot bind the \ key yet, so this work adds it.
- **A narrow window does nothing special.** Both sides get narrower, and you collapse main yourself.
- **The rail button only opens and collapses.** Clicked while main is open, it collapses main, even
  when the keyboard is elsewhere.
- **Every project starts with main showing.**
- **Alt+1 goes to main from the workers only,** as today. In the other views it stays the view's
  own, and the new key is the way to main.
- **Opening a project on its board now starts its main,** because main is on screen (23). Today only
  Terminals starts it.
- **The width of main changes when the changes panel opens** (26), as it does today. It is the one
  time main's width differs between views.
- **Requirements 11, 12, 18, 19, 24 and 25** were not discussed. They carry today's behaviour over
  to a main that can be hidden or stand beside any view.
- **The "waiting on you" notice** stays in the project row, to the left of the view icons.

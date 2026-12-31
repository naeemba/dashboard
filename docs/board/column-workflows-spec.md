Approved: Naeem Baghi, 2026-12-29

# A workflow per board column

Cards ec2a39a0 and 567026ff, stage 5 of [the v3 plan](../research/v3-plan.md).

## Why

Two columns do something when a card enters them, and both are fixed in the app: Ship starts a
worker, Review starts one review command. A person who wants a QA step, another review, or columns
with other names can't have it. A board with "Shipped" instead of "Done" never has a finished card.
This holds for anyone with a board, whichever agent they use, and for people who use no agent at
all.

## Words

- **Instruction**: the text a column gives an agent. It can name a skill, or say the work in plain
  words.
- **Run**: one agent working on one card for one column's instruction.
- **Result**: how a run ends: pass, fail or question, with a short reason.

## Requirements

### Columns

1. Every column has a type: not started, in progress, finished or cancelled. It is saved with the
   column. The app asks the type and never the name.
2. A board can have any columns, with any names. The app adds none to a board that leaves some out.
3. Example: on a board with Ideas, Building and Shipped, a card in Shipped (finished) counts as
   finished everywhere: its parent's progress, the manager, and milestones. A cancelled card counts
   in no total, as today.
4. All else on a column is optional: an instruction, where to go on pass, where to go on fail, where
   the card sits while the run works, the agent and model, and the three pull request settings (16).
5. A column with only a name and a type starts nothing. Cards move there by hand.
6. What goes by the names Todo and Review today goes by settings: a card is in review when it is in
   the column open pull requests go to, a milestone's next card is the first without a branch in
   the last not started column, and the manager counts cards by type.

### A run

7. A card that enters a column with an instruction starts a run, whoever moved it: a person, an
   agent's command, a pull request or another run's result. Reordering inside the column starts
   nothing, and neither does a move that arrived from git.
8. With two people's apps on one board, only one starts the run: the app the move was made in, or
   for a pull request, the one that has the card's worktree.
9. Each run is a fresh agent in the card's worktree, on the card's branch. The app makes both if
   they are missing. The agent gets the card with its comments, the instruction, and how to report
   its result. It gets nothing of an earlier run's conversation.
10. The agent reports its result with one command. The app acts on that alone, never on what the
    agent wrote. A skill needs no rule of its own for this. An agent in the sandbox can report too.
11. **Pass** moves the card to the column named for pass. **Fail** moves it to the one named for
    fail. The reason goes on the card as a comment, so the next agent reads it. With no column
    named, the card stays, marked passed or failed, and is in what needs you.
12. **Question** leaves the card where it is and shows the question in what needs you. The answer
    goes to the same agent, which goes on.
13. An agent that stops without a result is asked for it once. Without one after that, the run has
    ended, the card stays and the app tells you.
14. The app asks you instead of moving the card on its second fail in the same column, showing both
    reasons, and before its seventh run in the same column. A pass in that column
    clears its fails, not its count of runs. Your moving the card starts both counts again.
15. The card shows which column's run it is in, and whether it works, waits for a place, or waits
    for you. A card can run its column again, by key and by mouse. Runs use the same queue and
    limits as any worker. After a restart a run goes on. The agent of a run closes when the run
    ends, and the next run waits, and says so, while its files are not committed.

### Pull requests

16. A column can say that cards come to it when their pull request opens, when it merges, and when
    it is closed without merging. At most one column has each. With none, a pull request moves
    nothing. Each moves the card once, so a card you move on afterwards stays there. The two
    exceptions of today stay: an open pull request always takes its card out of a finished column,
    and a closed one moves its card only from the column for open ones or a finished one. A
    cancelled card is not followed.
17. A pull request that opens or closes during a run moves nothing until the run ends. If the result
    moves the card, that move is the only one. Example: Doing passes to QA, so the card goes to QA
    and not to Review, though its pull request is open.
18. A merge ends the card's run and closes its worker, wherever the card goes. Cards that wait for
    this one start at the merge, or when it enters a finished or cancelled column without one.
19. Example: merged cards go to Ready to release, which is in progress. A person moves them to
    Released, which is finished, after a release.

### Moving a card by hand

20. Moving a card while its run works asks: stop it, or let it finish. A run left to finish no
    longer moves the card, and the new column's run starts after it. A move by an agent's command is
    refused while a run works, and says why.
21. The delete key moves a card to the cancelled column. A card already there, a card in a finished
    column, or any card on a board with no cancelled column is deleted after a confirm, as today.
22. A card in a finished column moves only by dragging, as in Done today.

### Setting it up

23. A column's settings open from the board, by key and by mouse, as a form with every field of 1, 4
    and 16. Only the name and the type are required.
24. In the app you can add, rename, reorder and delete a column. One with cards in it is not
    deleted. Renaming takes its cards and every setting that points to it along. Deleting clears the
    settings that point to it, and says which.
25. The same can be written in the board's file, which has a schema. A mistake in one column is
    shown with the file and the field, and that column starts nothing until it is mended. A file
    that can't be read at all is shown too, starts nothing, and is never written over.
26. A card whose column the board doesn't know is still shown, in a column of that name that is in
    progress and starts nothing.
27. An instruction runs only after the person at this computer has seen that text. One written in
    the form counts as seen. One that came from git or from an agent is shown once, before its first
    run. Until they agree, the column starts nothing.
28. A run on a branch that an agent in the sandbox worked on is in the sandbox as well. If it can't
    be, it waits until the person starts it, as the review does today.

### Boards there are today

29. Boards of today get a type for each column and no rule at all: no instruction, no pass or fail,
    no pull request setting. Backlog and Todo are not started, Done is finished, Cancelled is
    cancelled, and any other column is in progress. From then on Ship and Review start nothing and a
    pull request moves nothing, until the person sets the columns up.
30. A worker can still be started on a card by command, with no rule on any column. The setting for
    automatic reviews is gone: a review is a column's instruction.
31. An older version of the app that opens the board shows every column, in order, and does not lose
    the settings when it saves. The empty columns it adds back are not shown in the new version.
32. A new board has To do, Doing, Done and Cancelled, with types and nothing else. Any board can add
    from a few examples: building a card, QA and review. An example is text you then own, and names
    no skill of anyone's.

## Not included

- Steps inside a column. They belong to the skill or the instruction.
- Runs started by a time, a failed check, or a new comment.
- More than one run on a card at a time.
- The manager's board, which has no repository.
- The new look. This is drawn in today's style.

## Approach

A column says what to run and where the card goes after. The app starts the agent, waits for its
result and moves the card. One place in the code already decides what entering a column does, for
every kind of move; it reads the column's settings instead of two fixed names.

The order lowers the risk, because every project ships through Ship and Review:

1. Types, with the names no longer asked. Ship, Review and pull requests go on as today.
2. Instructions, results and pull request settings, tried on a QA column between Doing and Review,
   written in the file.
3. The form.
4. What Ship, Review and pull requests do by themselves today is taken out last, once QA has worked
   for real and the person's own boards are set up.

Not chosen:

- **A list of steps in each column,** as the v3 plan had it. It can show "step 2 of 4" and go on
  from there after a restart, but it is several times the work and repeats what skills already do.
  Steps can be added later.
- **A rule inside each skill,** such as a last line that says PASS. Every skill would have to be
  written for this app, and one that forgets the line breaks the workflow.
- **Pass goes right, fail goes left.** Nothing to set, but adding a column would change where cards
  go.

The v3 plan's part on workflows is corrected in the same pull request as the first step.

## Decided for you

- **Two fails, then you are asked** (14). You did not answer this one. The limit of six runs in one
  column is for two columns that pass a card back and forth.
- **The agent and model** can be chosen per column (4), so one agent builds and another does the QA.
- **Where the card sits while the run works** (4). With it, a card dropped in Ship can move to Doing
  as its agent starts.
- **A setting for a pull request closed without merging** (16), beside the two you chose.
- **The worker closes and waiting cards start at the merge** (18), not when the card is finished.
- **A run's own result wins over a pull request** (17).
- **An instruction you have not seen is shown once** (27). Otherwise pulling someone's branch could
  change what runs on your computer. You are never asked about text you wrote.
- **What went by the names Todo, Review and Done** (6, 21, 22) and what an older app does to the
  board (31).
- **Who runs it when two people share a board** (8), and runs after a sandboxed agent (28).
- **Moving a card while its run works** (20): the new column waits for a run left to finish.
- **Columns of today get only their type from their name** (29). Without it no card would be
  finished until you set each board up. You can change it.
- **Starting a worker by command stays** (30).
- **A new board has four columns** (32), instead of the seven of today.

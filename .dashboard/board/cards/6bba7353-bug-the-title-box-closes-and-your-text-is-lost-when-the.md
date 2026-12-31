---
id: 6bba7353-cf18-474e-88a6-5b1b37d5fb9d
title: "[Bug] The title box closes and your text is lost when the board changes while you type a new card's title"
column: Ship
order: 2
priority: medium
parent: null
branch: bug-the-title-box-closes-and-your-text-is-l
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-29T15:38:47.359Z
updatedAt: 2026-12-31T14:06:29.825Z
---

- What happens: you press `n` and start typing a card's title. While you type, something else writes the board (an agent runs `board move`). The box closes, and the blank card and what you typed are gone. The box should stay open with your text in it.
- How to see it: press `n` on a board, type part of a title, and run `board move <id> <column>` from a terminal before you press Enter. From reading the code, not reproduced in the app.
- Also: the same happens if the board on disk differed from the screen's when you pressed `n`, since main's answer makes `save()` read the board again.
- Where: `landRead` in `src/renderer/board/board-view.ts`
- Cause: `landRead` puts the re-read board on screen. `parseCard` in `src/main/board/board-store.ts` drops a card with no title, so the blank card is not on that board. `reloadBoard` in `src/renderer/board/board-state.ts` then has no card to follow, and `landRead` sets `editing` to null.
- Likely fix: keep the open untitled card through a re-read. Not tried yet.
- Found in: work on card ab730c34 (a card added with `n` is lost when you press Enter on its title).

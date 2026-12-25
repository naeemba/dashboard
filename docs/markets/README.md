# Markets

One line along the foot of the manager page, in every section: the date, the
Persian date, the weather, Bitcoin, Tether in toman and gold, each price with
its 24h change, and the build version at its end. Each source is read on its
own (`markets:read` takes its name) every half hour. Alt+R
(`section-refresh-markets`, any manager section) reads them all now. Alt+E
(`section-expand-markets`), or a click on the line, opens a second line above it
with each price's week, month and year change and why a source failed; pressed
again, it closes. With markets or the manager turned off, the line is hidden and
nothing is read.

## Files

Folders: `src/main/markets/`, `src/shared/markets/`, `src/renderer/markets/`.

- `markets.ts`, `markets-fetch.ts`, `markets-view.ts`, `markets.css`
- `market-refresh.ts` (beside `market-refresh.test.ts`, its one-read-at-a-time guard in
  `src/renderer/app/single-flight.ts`): when one source reads again

## Scenarios

- Given the manager page, when it is on screen, then its foot line shows the date, the Persian date,
  the weather, Bitcoin, Tether in toman and gold with their 24h change, and the build version.
- Given the foot line, when it is drawn, then the Persian date reads right to left.
- Given a source showed an answer, when its next read fails, then it keeps its last good answer on
  the line, marked with a red `!`, and the expanded line names the source and why it failed.
- Given a source has never answered, when its read fails, then its piece shows `—` with the red `!`
  and the reason in its tooltip.
- Given a source is reading, when the line is drawn, then that source's piece is dimmed until the
  answer lands.
- Given a source was refreshed, when the next scheduled read comes, then it is half an hour after
  that refresh, not after the one before.
- Given any manager section, when Alt+R is pressed, then every source reads again.
- Given any manager section, when Alt+E is pressed, then the week, month and year changes show on a
  second line above the foot; pressed again, they hide.
- Given the foot line, when it is clicked, then it does what Alt+E does and the keyboard stays where
  it was.

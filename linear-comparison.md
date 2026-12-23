# Linear against the first mockup

Sources, read 2026-12-23. (L) is the computed style of the live product view on linear.app/homepage, exact.
(P) is measured on a published picture, scaled by the width Inter 13px gives the same words, so within a pixel or two.

| Trait | Linear | First mockup | Drift |
|---|---|---|---|
| Frame against panel | #090a0b under #0f1011, 1px line at 8% white, panel radius 12, inset 8 (L) | 25% darker frame, radius 8, inset only on the right | frame too dark, corners too square |
| Navigation text | 13px weight 400, muted; the current one is bright on a 5% white fill, radius 6, 28px high (L) | weight 500, current one bold on a 10% fill | too heavy, too bright |
| View tabs and toolbar buttons | round pills, 28px high, 12px weight 510, 10px side padding, 1px ring, 6px apart (L) | square-cornered text buttons, some filled | wrong shape |
| Icon button | 28px circle with the same ring (L) | 28px square, no ring | wrong shape |
| Weights | 400 body, 510 emphasis, 590 headings, never 700 (L) | 500 almost everywhere, 600 headings | too heavy |
| Sizes | 12 section names and pills, 13 rows, 15/24 reading text, 24/32 title (L) | 13 reading text, 20 title | reading text and title too small |
| Text colours | value #f7f8f8, secondary #d0d6e0, muted #8a8f98 (L) | three steps, close | fine |
| Properties | icon and value, no label; small muted group names; unset reads "Set priority" (P) | label column beside every value | twice the words |
| Property row | about 35px apart (P) | 32px | slightly tight |
| Agent on an issue | nested under the person with a joining line (P) | "sam on terminal 2" in one line | less clear |
| Status | circle: dotted, empty, half yellow, three quarters green, solid indigo with a tick, solid grey with a cross (P) | inbox, rocket, eye and other pictures | not Linear's language |
| Priority | three grey bars, dim for the missing ones; urgent an orange-red square, #f85525 (P) | the same bars, urgent a plain red | hue only |
| Board card | about 100px high, 16px side padding, 8px apart, columns 14px apart; person top right; chips on the last row (P) | 12px padding, 6px apart, person among the chips, on tinted lanes with borders | tighter, with an extra layer |
| List row | 44px, no line between rows (P) | 40px | slightly tight |
| Property menu | about 252px wide, 32px rows, 4px inset, 35px head reading "Change priority..." with its key, tick then number at the right (P) | 236px, 30px rows, head "Move to column" with an Esc key, no numbers | tighter, a title instead of a prompt |
| Menu fill | #1a1c1e on #0f1011, highlighted row lighter grey with no outline (P) | similar | fine |
| Settings | title, group name, one box per group, 60px rows with a line between, name over a muted sentence, select as a small bordered button, switch for on and off (P) | 40px rows, no lines, plain text values, "On" as text | tighter, controls did not look like controls |
| Agent chat | message box radius 15 with model and folder inside it, round 28px send button (L) | controls in a row under the box | detached |
| Borders | "Structure should be felt not seen", fewer separators (linear.app/now/behind-the-latest-design-refresh) | dividers under the head, tabs, menus, foot and sides | too many lines |
| Colour | status glyphs, project icons and one accent; everything else grey | coloured dots, pull request and state chips | too much |

Not seen anywhere public: a board card with keyboard focus, a hovered board card, and the new board since the
December release. The board numbers are from an older picture (the board ordering changelog entry).

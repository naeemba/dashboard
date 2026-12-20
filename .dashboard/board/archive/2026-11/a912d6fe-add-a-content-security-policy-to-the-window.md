---
id: a912d6fe-5157-4785-8ba2-df55013e10a7
title: Add a Content-Security-Policy to the window
column: Done
order: 144
priority: medium
parent: null
branch: work-board-card-a912d6fe-5157-4785-8ba2-df5
pullRequest: 181
updatedAt: 2026-11-02T01:02:17.432Z
finishedAt: 2026-11-02T01:02:17.432Z
---

No CSP; model output is rendered as innerHTML with escaping as the only defence. Add a meta CSP (default-src self, img-src self data blob). Cost small. (docs/review/2026-11-01.md S2)

<!-- comment 2026-11-01T20:46:57.579Z -->

Correction from the review's PR loop: the CSP also needs connect-src 'self' data: and frame-src blob:, which the PDF viewer uses. Without them a PDF tile opens blank.

<!-- comment 2026-11-02T01:02:17.432Z -->

Shipped in #181: meta CSP in index.html (default-src 'self', script-src 'self', inline styles, data: images and fonts, connect-src data: and frame-src blob: for the PDF viewer, object-src/base-uri/form-action 'none'), docs/app/README.md section, index.html.test.ts guard. Checked in a demo instance: terminals, chat image, PDF tile, doc viewer image, market cards, zero violations. Not checked: npm start dev server.

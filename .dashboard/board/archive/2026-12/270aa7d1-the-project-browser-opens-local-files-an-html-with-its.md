---
id: 270aa7d1-a1f3-425a-aab8-83db75cbc391
title: "The project browser opens local files: an .html with its relative images, an image, or a folder of images as a gallery"
column: Done
order: 595
priority: medium
parent: null
branch: the-project-browser-opens-local-files-an-ht
pullRequest: 693
assignee: benyamin chehrazi
agent: terminal 2
createdAt: 2026-12-21T15:33:55.791Z
updatedAt: 2026-12-21T22:35:05.787Z
finishedAt: 2026-12-21T22:35:00.843Z
---

Benyamin asked, through main-smokey-shop (2026-12-21): a QA worker wrote /tmp/qa190/gallery.html, which loads shots/*.png by relative path. browser_open('file:///tmp/qa190/gallery.html') is refused with 'is not a web page'; the workaround was python3 -m http.server on 127.0.0.1.

Wanted:
- browser_open and the 'browser open' command accept a local path or file:// URL for .html, .png, .jpg (and similar).
- An .html's relative resources load, for example by serving the file's folder internally (a custom protocol or a loopback server bound to 127.0.0.1 only, scoped to that folder, no directory escape with ../).
- An image, or a folder of images, opens as a simple gallery page.
- Only paths the person or the session names: no listing of the disk beyond the folder opened. Pages from the web must not be able to reach these local files.
- Docs: docs/browser README and decisions; the browser tool's description and the dashboard-browser skill say how to call it, so workers stop running a python server.

<!-- comment 2026-12-21T15:50:19.867Z -->

Pull request #693 opened: Browser: open a local .html with its relative files, an image, or a folder of images as a gallery https://github.com/naeemba/dashboard/pull/693

<!-- comment 2026-12-21T15:50:42.143Z -->

Pull request #693 opened: Browser: open a local .html with its relative files, an image, or a folder of images as a gallery https://github.com/naeemba/dashboard/pull/693

<!-- comment 2026-12-21T22:35:00.781Z -->

Pull request #693 merged: Browser: open a local .html with its relative files, an image, or a folder of images as a gallery https://github.com/naeemba/dashboard/pull/693

<!-- comment 2026-12-21T22:35:05.647Z -->

Pull request #693 merged: Browser: open a local .html with its relative files, an image, or a folder of images as a gallery https://github.com/naeemba/dashboard/pull/693

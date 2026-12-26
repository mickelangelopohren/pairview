# ADR-011: PDF files open in the browser's own viewer

- Status: Accepted
- Date: 2026-12-26

## Context

The page should show PDF files. Browsers have a viewer for them, but it needs a frame, and the page's security rules allowed none. The PDF.js library draws them without a frame.

Measured on Linux, both work in Chromium and Firefox. PDF.js would add about 1.8 MB to Pairview, 4.3 MB today, and Pairview would have to build the zoom and page buttons.

## Decision

Use the browser's viewer, in a frame. The rules now have `frame-src blob:`, which allows only files that the page loaded itself, never another address. The page always says that the file is a PDF, so that the browser never opens it as a web page.

## Consequences

- There is no library to ship or to keep up to date.
- The viewer looks different in each browser. Where it is switched off, the page offers a download.
- The page cannot mark what changed inside a PDF. It shows only the new version, or the old one of a deleted file.
- The page cannot see an error inside the viewer, so it looks for damage first: a missing closing part, or a file much shorter than it says. It then shows its own message and a download link. Rarer damage can still show the viewer's error.
- If a browser's viewer is not enough, PDF.js can replace it without other changes.

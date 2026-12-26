# ADR-010: Pairview keeps no copies of images

- Status: Accepted
- Date: 2026-12-26

## Context

The page shows an image before and after a change. Snapshots keep the text of each file, but only a hash of files that are not text. The bytes have to come from somewhere, and no commit is needed between rounds, so git may never have had them.

Measured on Linux with the released 0.3.2 opening the result: a table of their own in the database, or files in the config folder, both work and are fast (50 images of 0.5 MB saved in 38 and 85 ms). Both add storage to clean up, and the database file does not shrink afterwards.

## Decision

Keep no copies. Like git, Pairview shows a version of an image only when it exists in one of these places:

1. The project's folder, while the file still has the hash in the snapshot.
2. Git, by that same hash.

Otherwise, the page shows only the version it can read, and says whether the image is new or replaced.

Images over 20 MB are not shown. SVG images are text, so snapshots keep them.

## Consequences

- There is nothing new to store, migrate or clean up.
- An image that was sent uncommitted and then changed has no "before" since the last round. The full comparison still shows the one in the base branch.
- An image that changes after the files were loaded cannot be shown until the review is refreshed.

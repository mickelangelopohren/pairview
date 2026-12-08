# @pairview/line-diff

Compares two versions of a file line by line, using the [`diff`](https://www.npmjs.com/package/diff) library. Implements core's `LineDiff`.

## Responsibility

- Find the added and removed lines, and number every line.
- Group changes into hunks, with three unchanged lines around each change.

## Limits

If a comparison takes longer than a second, every old line is shown as removed and every new line as added.

## May depend on

`@pairview/core` and `diff`.

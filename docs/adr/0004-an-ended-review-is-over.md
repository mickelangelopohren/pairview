# ADR-004: An ended review is over

- Status: Accepted
- Date: 2026-12-12

## Context

A review is one per project and branch pair, and reopening the pair resumes it. That fits the web app on its own, but not the review session planned for v0.2. There, the user starts a review in one Claude Code session, the reviews they send reach that session, and the review ends with `/end-review` or when the user asks the agent to end it.

The review session spikes (December 2026) showed that if ending only stops the listening, starting again on the same branches resumes the same review, with every earlier round and comment in it. One review would grow forever. The user decided that an ended review is over.

A review may end while its open round holds comments that were never sent. Those are the user's work, so ending must not drop them quietly.

## Decision

- A review is **active** or **ended**. `endReview` ends it and records when.
- An ended review is read-only: no new comments, edits, deletes, viewed changes, refreshes or sends. It is never reopened. It can still be opened in the web app and read by the agent.
- Each project and branch pair has at most one active review. Opening the pair resumes the active one; if there is none, it creates a new one, even if ended reviews of that pair exist.
- The open round of an ended review keeps its unsent comments, read-only. It is never sent.
- Ending a review asks the user first, unless they turned that off. Two settings, both on by default, cover the two cases: "Ask before ending a review" for a review without unsent comments, and "Ask before ending a review with unsent comments".
  - In the web app, a dialog asks to confirm, and says how many comments are unsent, if any. Its "Don't ask again" checkbox turns off the setting of its case.
  - Through the agent, the user already asked in the chat to end, so only unsent comments need a confirmation: the `end_review` tool first refuses and says how many comments are unsent. Claude asks the user in the chat and calls the tool again with the user's confirmation. With the setting off, it ends at once.
- Both the agent (`end_review`) and the web app ("End review") can end a review.
- The idle limit of a review session stops the listening only; it does not end the review.

## Consequences

- The spec changes: a Review gets a status and `endedAt`, the "one review per pair" rule becomes "one active review per pair", and the "exactly one open round" invariant holds for active reviews only.
- Storage needs a migration: existing reviews become active, and the table's `UNIQUE (repo_path, base_ref, head_ref)` becomes a unique index on active reviews only, which in SQLite means rebuilding the table.
- Every use case that changes a review rejects an ended one with a typed error, and the web app shows ended reviews as read-only.
- `pairview mcp` gets its first tools that write: `start_review` and `end_review`. This amends ADR-003, whose tools only read.
- Pairview gets a second stored setting, in the settings file that already holds the projects folder.
- Lists of reviews show ended ones too, so the agent and the user can still find them.

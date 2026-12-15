# ADR-006: Approving a review ends it and tells the agent

- Status: Accepted
- Date: 2026-12-15

## Context

A user who is happy with the changes could only end the review (ADR-004). Ending says that the review is over, not that the changes are good, so the user had to go back to the chat and type that they approved, and what to do next.

## Decision

- **Approve** is a second way to end a review. "End review" stays, for stopping without approving.
- An approval carries an optional message, such as "Commit and open the PR". The web app fills it in with the message of the last approval in the same project, and the user can change or clear it.
- The approval reaches the agent session that listens to the review. The agent does what the message says. Without a message, it goes on with the next step already agreed in the chat. An approval on its own never asks the agent to merge, release or publish.
- An approved review is an ended review: read-only and never reopened. Unsent comments need the same confirmation as when ending.
- Approving leaves the listening on, unlike ending. Otherwise an agent that is busy when the user approves would never hear of it. The listening stops once the approval is delivered.
- Only the user approves, in the web app. Agents get no tool for it.

## Consequences

- A Review gets an `approval`, null unless it was approved. Stored reviews without the field read as not approved, so no database migration is needed and older versions of Pairview can still open the database.
- The last message comes from the project's approved reviews, so it needs no setting of its own.
- `list_reviews` shows the approval, so an agent that was not listening can still find it.

# Pairview

A local, GitHub-style review tool for AI-assisted code.

Review your agent's changes in **rounds**: leave inline comments, send the review, and the next round shows only what changed since the last one (or the full branch diff, with one toggle).

> **Status:** early, but usable. Tested on Linux, WSL and Windows. On macOS, only the automated tests run.

![A review in Pairview: a comment is sent, Claude Code fixes it, and the next round shows only that change](docs/images/review.gif)

## Features

- Compare two branches of a local repo, including uncommitted changes
- File tree with A / M / D / R status and a viewed counter
- Per-file diff or full file view
- "Viewed" checkbox that resets when the file changes
- Inline comments on any diff line
- Review rounds: "since last round" or the full comparison
- Claude Code plugin: each review you send reaches Claude, which fixes its comments
- Copy a sent review as Markdown, for any other agent
- Dark / light UI and a separate code theme

Pairview only reads git. It never commits, and it keeps your reviews outside the project.

Later: a VS Code extension on the same core.

## Install

You need Git and [Node.js](https://nodejs.org) 26 or newer.

**1. Install the `pairview` command.**

```bash
npm install -g pairview
```

**2. Add the Claude Code plugin.** It needs Claude Code 2.1.139 or newer. Skip this if you only want the web page.

```bash
claude plugin marketplace add mickelangelopohren/pairview
claude plugin install pairview@pairview
```

Then start a new Claude Code session. The plugin works in the terminal and in the VS Code extension.

To run Pairview from a clone instead, see [CONTRIBUTING.md](CONTRIBUTING.md#run-your-clone-as-the-pairview-command).

## Use

### With Claude Code

1. In a session opened in your project, run `/pairview:start-review`. Pairview opens in your browser, comparing the current branch with the default branch.
2. Comment on the lines you want changed, then send the review. Claude receives it in the same session and fixes the comments.
3. Check the next round, which shows only what changed since the last one. Repeat as needed.
4. When you are happy with the changes, approve them in the page. You can write what Claude does next, such as "commit and open the PR".
5. To stop without approving, end the review in the page, or with `/pairview:end-review`.

Claude stops listening after 8 hours without a review, not counting time when the computer is asleep. Run `/pairview:start-review` again to continue.

### Without an agent plugin

```bash
pairview ~/projects
```

The page opens in your browser (`--no-open` only prints its address). Pick a project and two branches. After sending a review, use **Copy for agent** and paste it to your agent. Pairview remembers the folder, so next time `pairview` is enough.

## Update

```bash
npm install -g pairview@latest
claude plugin marketplace update pairview
claude plugin update pairview@pairview
```

Then start a new Claude Code session. Leave out the last two commands if you do not use the plugin.

## Similar projects

Pairview is built around one personal review workflow. If it doesn't fit yours, these are great alternatives:

| Project                                                                                 | Type                     | Highlights                                                                |
| --------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------- |
| [difit](https://github.com/azu/difit)                                                   | CLI + web                | GitHub-style viewer for local diffs; copy comments as AI prompts; PR mode |
| [diffx](https://github.com/wong2/diffx)                                                 | CLI + web + agent skills | Agents reply to and resolve comments through an API                       |
| [diffity](https://github.com/nilbuild/diffity)                                          | CLI + agent skills       | Slash commands; the agent can leave its own comments                      |
| [linemark](https://github.com/gdaybrice/linemark)                                       | Claude Code command      | Opens a browser review from Claude Code, round after round                |
| [VS Code agent review](https://code.visualstudio.com/docs/agents/run/review-code-edits) | Built into VS Code       | Inline feedback on agent edits, sent back to the agent                    |

## License

[MIT](LICENSE)

## Acknowledgments

Built with the help of Claude (Anthropic).

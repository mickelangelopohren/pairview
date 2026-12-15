# Pairview

A local, GitHub-style review tool for AI-assisted code.

Review your agent's changes in **rounds**: leave inline comments, send the review, and the next round shows only what changed since the last one (or the full branch diff, with one toggle).

> **Status:** early, but usable. Pairview is not on npm yet, so you run it from a clone. Tested on Linux and WSL; macOS and native Windows are untested.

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

You need Git, [Node.js](https://nodejs.org) 26 or newer, and pnpm 10. Use pnpm 10 exactly: pnpm 12 removed the `pnpm link --global` command used below.

**1. Set up pnpm.** Skip this if you already use pnpm 10 for global commands.

```bash
npm install -g pnpm@10
pnpm setup
```

Then open a new terminal, so that it finds the commands pnpm links.

**2. Build Pairview and link the `pairview` command.**

```bash
git clone https://github.com/mickelangelopohren/pairview.git
cd pairview
pnpm install
pnpm build
cd packages/apps/cli
pnpm link --global
cd ../../..
```

Keep the clone: the command runs from it.

**3. Add the Claude Code plugin.** Skip this if you only want the web page. Still in the clone's folder:

```bash
claude plugin marketplace add ./
claude plugin install pairview@pairview
```

Then start a new Claude Code session. The plugin works in the terminal and in the VS Code extension.

## Use

### With Claude Code

1. In a session opened in your project, run `/pairview:start-review`. Pairview opens in your browser, comparing the current branch with the default branch.
2. Comment on the lines you want changed, then send the review. Claude receives it in the same session and fixes the comments.
3. Check the next round, which shows only what changed since the last one. Repeat as needed.
4. End the review in the page, or with `/pairview:end-review`.

Claude stops listening after 8 hours without a review, not counting time when the computer is asleep. Run `/pairview:start-review` again to continue.

### Without an agent plugin

```bash
pairview ~/projects
```

Open the address it prints, then pick a project and two branches. After sending a review, use **Copy for agent** and paste it to your agent. Pairview remembers the folder, so next time `pairview` is enough.

## Update

In the clone's folder:

```bash
git pull
pnpm install
pnpm build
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

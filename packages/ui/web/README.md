# @pairview/web

The Pairview web app, in React.

## Responsibility

- Choose a project and branches, and review the changes.
- Define `ReviewClient`, the only way it talks to the backend. A shell implements it and renders `<App client={…} />`.

## How it is organised

| Folder      | What it holds                                                    |
| ----------- | ---------------------------------------------------------------- |
| `client`    | `ReviewClient`, exported as `@pairview/web/client`               |
| `start`     | The page that chooses what to review                             |
| `review`    | The review page: top bar, sending, moving between files          |
| `tree`      | The list of folders and files                                    |
| `file`      | One file: its header, code and comments                          |
| `code`      | What git-diff-view lacks: dragging, indent guides, changed lines |
| `preview`   | Files as they read, instead of their code: Markdown              |
| `highlight` | Code colors, with Shiki                                          |

## May depend on

`@pairview/shared` (types only), `react`, `@git-diff-view/react`, `shiki`, and `react-markdown` with its `remark-gfm`, `rehype-raw` and `rehype-sanitize` plugins.

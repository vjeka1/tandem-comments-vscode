# Tandem Comments for VS Code

[![Release](https://img.shields.io/github/v/release/vjeka1/tandem-comments-vscode)](https://github.com/vjeka1/tandem-comments-vscode/releases/latest)
[![CI](https://img.shields.io/github/actions/workflow/status/vjeka1/tandem-comments-vscode/ci.yml?branch=main)](https://github.com/vjeka1/tandem-comments-vscode/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/vjeka1/tandem-comments-vscode)](https://github.com/vjeka1/tandem-comments-vscode/blob/main/LICENSE)

Quote-anchored comments and edit suggestions for Markdown in VS Code, using the
same on-disk format as [obsidian-tandem-comments](https://github.com/leonpawelzik/obsidian-tandem-comments)
v0.6.1. Threads live in a single fenced block at the end of the file; the prose
stays untouched until you accept a suggestion, and AI assistants can read and
write them with nothing but file access. The same note can be reviewed in both
Obsidian and VS Code.

> This is an independent VS Code port, not an official companion of the
> Obsidian plugin. The core format/anchoring modules are ported verbatim from
> upstream (MIT); see [Credits & license](#credits--license).

## Features

- **Comment on any selection** via command palette, hotkey (`Cmd+Alt+M` /
  `Ctrl+Alt+M`), or the editor context menu; comment on the whole note when
  nothing is selected.
- **Suggest edits**: propose a replacement for a selection, then Accept or
  Decline from the sidebar. Accepting the suggestion replaces the prose and
  updates the comment block in a single undoable edit.
- **Comment sidebar**: threads of the active file, reply, inline edit, delete a
  reply, resolve/reopen, re-anchor orphaned comments, show resolved threads.
- **Live highlights** for open, uniquely resolvable quotes in the editor
  (including inside tables).
- **Foldable comment block**: the trailing `tandem-comments` block is folded
  automatically when a Markdown editor opens (`autoFoldBlock`).
- **Rendered preview with comments**: `Tandem Comments: Open Preview with
  Comments` opens a rendered Markdown view where you can select text and leave a
  comment or suggestion, see highlighted threads, and jump from a highlight to
  its card in the sidebar.
- **Re-anchoring**: if a quote is gone, the card is marked *orphaned* and can be
  re-attached to a new selection (card button or
  `Tandem Comments: Re-anchor Comment to Selection`).
- **Export** all review threads of a file to a Markdown review note.
- **AI-ready by design**: the block is plain, self-describing JSON with short
  schema hints, identical to the Obsidian plugin's format.

## Installation

**From the Visual Studio Marketplace (recommended):** open the Extensions view
in VS Code, search for **Tandem Comments** (`vjeka.tandem-comments-vscode`),
click **Install** — or run:

```bash
code --install-extension vjeka.tandem-comments-vscode
```

**From GitHub Releases** (works before/without the Marketplace listing):
download `tandem-comments-vscode-<version>.vsix` from
[Releases](https://github.com/vjeka1/tandem-comments-vscode/releases/latest).

1. Download `tandem-comments-vscode-<version>.vsix`.
2. Install it in one of two ways:
   - CLI: `code --install-extension tandem-comments-vscode-<version>.vsix`
     (on macOS the CLI binary is at
     `/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code` if
     `code` is not on your `PATH`);
   - UI: Extensions view → `…` menu → **Install from VSIX…**
3. Reload the window (`Developer: Reload Window`).

Requires VS Code 1.100 or newer.

### Build from source

```bash
git clone git@github.com:vjeka1/tandem-comments-vscode.git
cd tandem-comments-vscode
npm ci
npm test
npm run package   # typecheck + production bundle + tandem-comments-vscode-<version>.vsix
```

## How it works

Comments are stored in a fenced code block at the **end of the file**. The text
above it is never modified by commenting: no inline markers, no HTML spans, no
IDs in your prose. The block stays the last element of the file even if you type
below it or footnotes are appended after it.

````markdown
Your note text. We should cut prices hard in Q3.

```tandem-comments
// Schema: { "<id>": { anchor:{exact,prefix,suffix,pos?}, status:open|resolved, thread:[{author,ts,text}], suggestion?:{replacement,author,ts,result?} } }
// Anchor = quote from the prose. To locate: search for "exact", disambiguate via prefix/suffix. scope "note" = comment on the whole note, no quote.
// Addressing comments: handle every open id. After acting, append a reply {author: your name, ts, text} to its thread, and if you edited the quoted text, update its anchor to the new wording.
{
  "a1f3": {
    "anchor": { "exact": "cut prices hard", "prefix": "We should ", "suffix": " in Q3", "pos": 26 },
    "status": "open",
    "thread": [
      { "author": "Leon", "ts": "2026-06-10T10:24:00Z", "text": "Too aggressive?" }
    ]
  }
}
```
````

Each comment is anchored by a quote ([W3C TextQuoteSelector](https://www.w3.org/TR/annotation-model/#text-quote-selector)):
the exact text plus a little surrounding context, with a character offset as a
tie-breaker. Parsing, serialization, anchor resolution, re-anchoring and
suggestion semantics are the upstream ones — the 231 upstream core tests pass
unmodified.

## Usage

1. Select text in a Markdown editor and run **Tandem Comments: Add Comment**
   (or `Suggest Edit`). With no selection, `Add Comment` starts a note comment.
2. The sidebar opens with a draft: the quote and a text box. Save (Enter or
   Cmd/Ctrl+Enter, depending on `submitShortcut`) appends the thread to the
   comment block at the end of the file.
3. Use the sidebar to reply, edit, resolve, accept/decline suggestions and
   re-anchor orphaned threads.

### In the sidebar

- **Reply** in the box under each thread. Enter sends, Shift+Enter inserts a
  line break (or Cmd/Ctrl+Enter sends, depending on `submitShortcut`).
- **Edit** an entry with its Edit button; Save with the button or the submit
  shortcut, cancel with Escape. The original author and timestamp are kept.
- **Resolve** removes the thread (default) or marks it resolved when
  `resolveBehavior` is `keep`; **Reopen** restores it.
- **Delete** an entry from its Delete button. Deleting the first entry of a
  normal comment removes the whole thread; deleting a reply keeps the rest.
- **⋯ / Show resolved / Export / + Note comment** live in the sidebar header.

### Commands

| Command | What it does |
|---|---|
| Add Comment | Comment on the current selection, or on the whole note if nothing is selected (`Cmd+Alt+M` / `Ctrl+Alt+M`) |
| Add Comment to Note | Start a comment on the whole note |
| Suggest Edit | Propose a replacement for the current selection |
| Open Comment Sidebar | Reveal the review threads of the active note |
| Toggle Resolved Threads | Show or hide resolved threads in the sidebar |
| Remove Resolved Threads from File | Clean up threads kept as history |
| Export Review Threads of Active File | Write all threads to a review note |
| Re-anchor Comment to Selection | Pick an orphaned/ambiguous thread and attach it to the current selection |
| Open Preview with Comments | Open the rendered Markdown preview with comment support |

All commands are available in the Command Palette; commands that operate on the
current file are also in the editor context menu, and `Add Comment` /
`Suggest Edit` appear when text is selected.

### Preview with comments

Run **Tandem Comments: Open Preview with Comments** (palette, the preview icon in
the editor title bar, or the editor context menu). A rendered Markdown view opens
beside the editor:

- open threads are highlighted in the rendered text; clicking a highlight
  reveals and scrolls to its card in the sidebar;
- select rendered text → a floating toolbar appears with **Comment** and
  **Suggest edit** → the selection is mapped back to the source range and the
  usual draft opens in the sidebar;
- links: `http(s):` and `mailto:` open externally, relative `.md` links open in
  the editor, unsafe schemes are blocked;
- clicking a quote in the sidebar scrolls the visible preview to its highlight
  instead of switching to the source editor.

The built-in Markdown Preview (`Cmd+Shift+V`) cannot be used for commenting: its
webview only accepts its own message protocol, so third-party extensions cannot
receive selections from it. The custom preview (`tandemComments.preview`) is
registered as an *optional* custom editor, so regular `.md` editing and the
built-in preview keep working as before.

## Edit suggestions

Suggestions use the same quote anchors and discussion threads as comments. The
original prose is not changed until you press **Accept**:

```json
{
  "7c2e": {
    "anchor": { "exact": "cut prices hard", "prefix": "We should ", "suffix": " in Q3.", "pos": 26 },
    "status": "open",
    "suggestion": {
      "replacement": "reduce prices significantly",
      "author": "Claude",
      "ts": "2026-07-23T12:00:00Z"
    },
    "thread": [
      { "author": "Claude", "ts": "2026-07-23T12:00:00Z", "text": "Keeps the recommendation strong without sounding abrupt." }
    ]
  }
}
```

Accepting replaces only the uniquely matched quoted passage. If the passage is
missing or matches more than one location, the extension refuses to apply the
change until you re-anchor it. Other uniquely resolved open anchors are rebased
through the edit in the same transaction; ambiguous anchors are left unchanged.
The prose edit and the comment-block update are one `WorkspaceEdit`, so a single
Undo restores both.

## Working with AI assistants

Because comments are plain JSON inside the note, an assistant needs no plugin,
API or MCP server: reading and writing the file is enough. This is the same
format the Obsidian plugin uses, so agents already familiar with
`tandem-comments` work unchanged. Ask an assistant to review a note, turn your
comments into edit suggestions, or address the open threads — it can reply in
each thread and update anchors when it edits the quoted text.

The block itself carries three short schema hints, so an assistant that has
never seen the plugin can still reply in the right place. The upstream skill
export (Claude Code / Codex) is not ported yet; the format is identical, so the
existing `obsidian-tandem-comments` skill works with these files.

## Settings

All settings live under `tandemComments.*` in VS Code Settings:

| Setting | Default | Description |
|---|---|---|
| `tandemComments.authorName` | `""` | Display name for new comments and replies on this device. Empty = your OS account name. Application scope, not synced. |
| `tandemComments.highlightColor` | `#ffd54a` | Highlight color (`#rrggbb`) for quoted passages with open comments. |
| `tandemComments.highlightOpacity` | `30` | Highlight opacity in percent (10–80). |
| `tandemComments.schemaHint` | `true` | Include the three `//` schema hint lines in the comment block. |
| `tandemComments.resolveBehavior` | `remove` | `remove` deletes a thread on Resolve; `keep` marks it resolved and keeps history. |
| `tandemComments.showResolvedByDefault` | `false` | Show resolved threads in the sidebar by default (with `resolveBehavior: keep`). |
| `tandemComments.submitShortcut` | `enter` | `enter` sends, Shift+Enter adds a newline; `mod-enter` sends with Cmd/Ctrl+Enter. |
| `tandemComments.confirmDestructiveActions` | `true` | Ask before removing threads or replies. |
| `tandemComments.autoFoldBlock` | `true` | Collapse the `tandem-comments` block when a Markdown editor opens. |
| `tandemComments.sidebarSortOrder` | `document` | Sidebar order: `document`, `newest` or `oldest`. |
| `tandemComments.timestampDisplay` | `full` | Timestamp style: `full`, `compact`, `relative` or `hidden`. |
| `tandemComments.exportNameTemplate` | `{{filename}} – Comments` | Export file name template (`{{filename}}`, `{{date}}`). |
| `tandemComments.exportScope` | `all` | Export all threads or only open/orphaned ones. |
| `tandemComments.exportDestination` | `source` | Write the export next to the source file or into `exportFolder`. |
| `tandemComments.exportFolder` | `""` | Export folder: absolute, or relative to the workspace folder. |

## Compatibility with Obsidian

- **Format**: `tandem-comments` v0.6.1, frozen; identical JSON schema, schema
  hint lines, serialization rules and anchor resolution.
- **Core**: `src/core/` is a verbatim copy of the upstream TypeScript modules
  (only import paths adjusted); 231 upstream tests run unchanged, plus a
  snapshot of upstream in `third_party/obsidian-tandem-comments/`.
- **Round-trip**: edit a file in VS Code, open it in Obsidian with Tandem
  Comments 0.6.1 — the same threads appear; and vice versa. Only the file is
  shared; settings are separate per editor.

Not yet ported from the Obsidian plugin (tracked in the project specs):
live re-anchoring while typing (anchors are resolved from quotes on read, so
editing the quoted text itself orphans the anchor until re-anchored), `@mention`
autocomplete, Markdown rendering inside sidebar thread text, `[[wikilinks]]` in
sidebar comments, copy-thread/author colors, and the Claude Code / Codex skill
export. See `specs/` for the roadmap and design documents (in Russian).

## Development

```bash
npm ci
npm test            # vitest: 26 files / 309 tests (upstream core + adapter + controller)
npm run typecheck   # tsc --noEmit
npm run build       # development bundle (dist/)
npm run build:prod  # minified bundle
npm run package     # typecheck + production bundle + .vsix
```

Project layout:

| Path | What it is |
|---|---|
| `src/core/` | Ported upstream core (format, anchors, re-anchoring, settings model, export) — no VS Code imports |
| `src/vscode/` | VS Code adapters: controller, document service, decorations, folding, sidebar, preview |
| `src/webview/` | Sidebar and preview webview bundles (vanilla TS, no framework) |
| `tests/` | vitest tests, including a `vscode` mock for controller integration tests |
| `specs/` | Spec-driven design docs and task tracker (Russian) |
| `third_party/obsidian-tandem-comments/` | Read-only upstream snapshot (v0.6.1) |
| `media/` | Activity bar icon |

Project history, architecture notes, release/deployment runbook and roadmap:
[docs/PROJECT-CONTEXT.md](docs/PROJECT-CONTEXT.md) (in Russian).

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## Security & privacy

- No network requests, no telemetry, no shell processes in the extension
  runtime; the production bundle is built locally from source in this repo.
- Document changes go through `WorkspaceEdit` on the live `TextDocument` (never
  direct file writes), and an invalid `tandem-comments` block is never mutated.
- Preview and sidebar webviews use a strict CSP with local nonce scripts;
  Markdown is rendered with `markdown-it` and raw HTML disabled (`html: false`);
  link schemes other than `http(s)`, `mailto` and relative workspace paths are
  blocked; images over plain `http:` are dropped.
- The `.vsix` is attached to GitHub Releases by the release workflow, with build
  provenance attestation (see `.github/workflows/release.yml`).

## Known limitations

- Commenting in the built-in Markdown Preview (`Cmd+Shift+V`) is not supported —
  use **Open Preview with Comments**.
- Selections spanning table cell boundaries or footnote syntax may fail to map
  from preview to source; the preview shows a toast and nothing is changed.
- Live re-anchoring, mention autocomplete, thread Markdown rendering and the AI
  skill export are planned (see `specs/tasks.md`, M4).
- `authorName` is application-scoped (device-local, like the upstream plugin's
  override); workspace overrides are not supported.

## Credits & license

This project is based on [obsidian-tandem-comments](https://github.com/leonpawelzik/obsidian-tandem-comments)
by Leon Pawelzik (MIT). The `tandem-comments` block format, core TypeScript
modules and upstream tests are his work; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
VS Code integration, sidebar, preview, tests and tooling are released under the
same MIT license — see [LICENSE](LICENSE).

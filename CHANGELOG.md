# Changelog

## 0.2.1 — 2026-12-16

- First Visual Studio Marketplace release (`vjeka1.tandem-comments-vscode`).
- Publishing via Marketplace Trusted Publishing (GitHub Actions OIDC, `vsce publish --oidc`) — no long-lived PAT needed.
- No functional changes since 0.2.0.

## 0.2.0 — 2026-12-15

First public release.

### Added

- VS Code extension with the `tandem-comments` v0.6.1 format (compatible with
  obsidian-tandem-comments): add comment, add note comment, suggest edit.
- Comment sidebar (webview view in the activity bar): thread cards, reply,
  inline edit, delete, resolve/reopen, orphaned/ambiguous badges, re-anchor,
  show resolved, export, `+ Note comment` draft.
- Editor highlights for open quotes (color/opacity settings), foldable
  `tandem-comments` block with auto-fold (`autoFoldBlock`), single-undo
  suggestion acceptance.
- Rendered preview with comments (`Tandem Comments: Open Preview with Comments`):
  prose rendered with `markdown-it` (`html: false`), highlight navigation,
  selection → Comment / Suggest edit mapped back to the source range, link
  handling, live updates.
- 15 settings under `tandemComments.*`; commands in the palette, editor context
  menu and editor title; `Cmd+Alt+M` / `Ctrl+Alt+M` for Add Comment.
- 309 tests (231 upstream core tests unchanged + adapter, preview and
  controller integration tests); CI and tag-driven release workflow that
  attaches the `.vsix` to a draft GitHub release.

### Compatibility

- On-disk format frozen at `tandem-comments` v0.6.1; files are interchangeable
  with the Obsidian plugin. Core modules ported verbatim from
  obsidian-tandem-comments (MIT).

### Known limitations

- Built-in Markdown Preview (`Cmd+Shift+V`) cannot receive comment selections —
  use **Open Preview with Comments**.
- Live re-anchoring while typing, mention autocomplete, thread Markdown
  rendering, wikilinks and skill export are planned for the next milestone
  (see `specs/tasks.md`, M4).

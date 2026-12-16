# Contributing to Tandem Comments for VS Code

Thanks for wanting to help. Bug reports, fixes and ideas are welcome. This page
explains what fits the extension and how to get a change merged.

## What this project is

A VS Code port of [obsidian-tandem-comments](https://github.com/leonpawelzik/obsidian-tandem-comments):
quote-anchored comments and edit suggestions for Markdown, stored in a plain
`tandem-comments` block at the end of the file that people and AI assistants
can read. The extension has two layers:

- `src/core/` — a verbatim copy of the upstream core (format parsing,
  serialization, anchor resolution, re-anchoring, suggestion semantics,
  settings model, export). **Do not change its logic here.** If the format or
  anchoring semantics need to change, discuss it upstream first; this repo
  mirrors upstream v0.6.1.
- `src/vscode/` and `src/webview/` — the VS Code adapter: commands, sidebar,
  decorations, folding, rendered preview, settings plumbing. Features and fixes
  for the VS Code experience belong here.

## Before you start

- **Bugs:** open an issue with steps to reproduce, your VS Code version and
  platform, and whether it happens in the editor, the sidebar or the preview.
- **Features and larger changes:** open an issue first and describe the problem
  you want to solve. The roadmap lives in `specs/tasks.md`; many parity items
  are planned.
- **Small things** like typos, docs or test gaps: a pull request is fine.

## Development

```bash
npm ci
npm test            # vitest (26 files / 309 tests)
npm run typecheck   # tsc --noEmit
npm run build       # development bundle in dist/
npm run package     # typecheck + production bundle + .vsix
```

To run the extension locally, open the folder in VS Code and press `F5`
(`.vscode/launch.json` starts an Extension Development Host). To try a packaged
build, install the `.vsix` with `code --install-extension <file>.vsix --force`
and reload the window. Test on copies of your notes, not on your main vault.

The project uses spec-driven development: design documents and the task tracker
are in `specs/` (in Russian), with `specs/000-master-spec.md` as the entry point
and `specs/tasks.md` as the tracker. When behavior or architecture changes,
update the relevant spec alongside the code.

## Pull requests

- Keep a pull request to one change. Refactors that the change does not need
  belong in a separate one.
- `npm run typecheck`, `npm test` and `npm run build:prod` must pass. Add tests
  for new logic (the VS Code APIs are mocked in `tests/helpers/vscode-mock.ts`
  for controller tests).
- Try the change in real VS Code when it touches UI, and say in the description
  what you tested and what you did not.
- Match the style of the surrounding code.
- Don't bump the version in `package.json`. Releases are done with a tag.

## The comment block format

The `tandem-comments` block is a public format shared with the Obsidian plugin,
the exported AI skill and other tools. It is frozen at v0.6.1 in this repo:
schema, the three `SCHEMA_HINT_LINES`, serialization rules and anchor
resolution must not change. New fields would have to be optional and agreed
upstream first.

## AI-assisted contributions

Using AI tools is fine. Please say so in the pull request, and review and test
the result yourself as if you had written it. You should be able to explain
every change.

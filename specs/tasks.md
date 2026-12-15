# Трекер задач — tandem-comments-vscode

Легенда: `[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked.
Правило: статус меняет только тот, кто выполнил задачу; вместе со статусом —
строка в «Журнале» с датой и проверкой.

## M0 — Спека и каркас

| ID | Задача | Статус |
|---|---|---|
| T0.1 | Мастер-спека `specs/000-master-spec.md` | [x] |
| T0.2 | Спека M1 `specs/001-core-port/spec.md` | [x] |
| T0.3 | Черновик спеки M2 `specs/002-extension-mvp/spec.md` | [x] |
| T0.4 | `AGENTS.md` (SDD-процесс), `README.md`, `.gitignore` | [x] |
| T0.5 | Снапшот upstream в `third_party/` + `LICENSE` + `THIRD_PARTY_NOTICES.md` | [x] |
| T0.6 | Каркас: `package.json`, `tsconfig.json`, `vitest.config.ts` | [x] |
| T0.7 | `git init` + первый коммит | [x] |

## M1 — Ядро (`specs/001-core-port/spec.md`)

| ID | Задача | Проверка | Статус |
|---|---|---|---|
| T1.1 | 14 модулей → `src/core/`, import-пути | `cmp` с upstream: 0 отличий | [x] |
| T1.2 | 16 test-файлов → `tests/`, импорты на `../src/core/` | — | [x] |
| T1.3 | `npm test` | 16 files / 231 tests passed | [x] |
| T1.4 | `npm run typecheck` | 0 ошибок | [x] |
| T1.5 | Аудит импортов `src/core` | нет `vscode`/`obsidian`/`@codemirror/view`; только `@codemirror/state` (3 файла) | [x] |
| T1.6 | Обновить спеку M1 (отклонения), трекер, журнал | — | [x] |

## M2 — Расширение MVP (`specs/002-extension-mvp/spec.md`)

Спека M2 переведена в `approved` 2026-12-15, вопросы §8 закрыты. Задачи
T2.1–T2.17 — см. спеку M2 (§7).

## M3 — Паритет (спека создаётся перед стартом)

| ID | Задача | Статус |
|---|---|---|
| T3.0 | Написать `specs/003-parity/spec.md` | [ ] |
| T3.1 | Live re-anchoring: `onDidChangeTextDocument` → `ChangeSet` → `mapAnchors`/`lost-anchors` | [ ] |
| T3.2 | Mentions-автодополнение в webview (`mentions.ts`) | [ ] |
| T3.3 | Markdown-рендер тредов (`markdown-it`, html:false, безопасные ссылки) | [ ] |
| T3.4 | `[[wikilinks]]` → переход к файлам вольта | [ ] |
| T3.5 | Copy thread / copy markdown / export scope | [ ] |
| T3.6 | Сортировки, таймстампы, цвета авторов, per-author overrides | [ ] |
| T3.7 | Подтверждения destructive-действий | [ ] |
| T3.8 | `skill-export` под VS Code (текст/пути) | [ ] |
| T3.9 | Полировка UX: hover, кнопки, empty states, локализация | [ ] |

## M4 — Упаковка и приёмка

| ID | Задача | Статус |
|---|---|---|
| T4.1 | `vsce package` → `.vsix`, `.vscodeignore`, `README` | [ ] |
| T4.2 | Установка в локальный VS Code, smoke-чек-лист на копии файлов вольта | [ ] |
| T4.3 | Round-trip с Obsidian (v0.6.1), проверка CRLF/emoji/больших файлов | [ ] |
| T4.4 | Аудит безопасности `dist/` (нет сети/шеллов), итоговая приёмка | [ ] |

## Журнал

| Дата | Задача | Что сделано | Проверка |
|---|---|---|---|
| 2026-12-15 | T0.1–T0.4 | Создана мастер-спека, спека M1, черновик M2, трекер, AGENTS/README/.gitignore | ревью |
| 2026-12-15 | T0.5–T0.7 | Снапшот upstream v0.6.1 в `third_party/`, LICENSE, THIRD_PARTY_NOTICES; каркас `package.json`/`tsconfig`/`vitest.config`; `git init` | файлы на месте |
| 2026-12-15 | M2 spec | Закрыты вопросы §8 (keybindings, autoFoldBlock=true, resolved не подсвечивать, authorName application-scope, edit сохраняет автора); спека M2 → approved; ADR D13 (нет collapsedText) | ревью пользователя |
| 2026-12-15 | T1.1–T1.6 | 14 модулей → `src/core/` (побайтово = upstream), 16 тестов → `tests/` (импорты на `../src/core/`) | `npm test` 16/231 passed; `npm run typecheck` 0 ошибок; запрещённых импортов нет; `npm install` 76 МБ node_modules |

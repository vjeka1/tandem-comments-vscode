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

Спека M2 переведена в `approved` 2026-12-15, вопросы §8 закрыты.

| ID | Задача | Проверка | Статус |
|---|---|---|---|
| T2.1 | Манифест: команды, меню, keybinding, 19 настроек, иконка | `package.json`, `.vsix` собран | [x] |
| T2.2 | `extension.ts` + `controller.register()` | активация на моке | [x] |
| T2.3 | `document-service.ts` + `minimal-edit.ts` + очередь | 6 тестов `document-service` | [x] |
| T2.4 | `decorations.ts` | 2 теста + controller-тест подсветки | [x] |
| T2.5 | `folding.ts` (провайдер + авто-фолд) | controller-тест диапазона | [x] |
| T2.6 | `sidebar/state.ts` (`buildSidebarState`) | 7 тестов | [x] |
| T2.7 | `sidebar/provider.ts` (webview view, протокол) | controller-тест + HTML/CSP | [x] |
| T2.8 | `webview/main.ts` + `main.css` | сборка + мок-интенты | [x] |
| T2.9 | Suggestion UI + accept/decline (один WorkspaceEdit) | controller-тесты | [x] |
| T2.10 | Черновики add/suggest/note | controller-тесты | [x] |
| T2.11 | Orphaned + re-anchor по выделению/QuickPick | controller-тесты | [x] |
| T2.12 | Reveal по цитате; следование за активным редактором | controller-тест reveal | [x] |
| T2.13 | Export review threads | controller-тест export | [x] |
| T2.14 | Invalid JSON, уведомления, confirm-диалоги | controller-тесты | [x] |
| T2.15 | Сборка `esbuild.mjs`, `tsc`, `.vscodeignore`, `.vsix` | prod-бандл 84 КБ + 8 КБ, `.vsix` 38 КБ | [x] |
| T2.16 | Ручная приёмка по `acceptance-checklist.md` + round-trip Obsidian | ожидает пользователя | [~] |
| T2.17 | Обновить спеку/трекер/журнал, коммит | — | [x] |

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
| 2026-12-15 | T2.1–T2.15, T2.17 | Реализованы адаптеры VS Code и webview, манифест, `esbuild.mjs`; +40 тестов (всего 22 файла / 271); prod-бандл extension 84.06 КБ + webview 8.25 КБ; `.vsix` 38.09 КБ (10 файлов) собран и установлен как `evgenii.tandem-comments-vscode@0.1.0` | `npm test` 22/271 passed; `npm run typecheck` 0; `npm run build:prod`; `vsce package`; prod-бандл без `fetch`/`child_process`/`eval`/URL |
| 2026-12-15 | T2.16 | Ручная приёмка по `specs/002-extension-mvp/acceptance-checklist.md` | [~] ожидает пользователя |
| 2026-12-15 | M2 spec | Закрыты вопросы §8 (keybindings, autoFoldBlock=true, resolved не подсвечивать, authorName application-scope, edit сохраняет автора); спека M2 → approved; ADR D13 (нет collapsedText) | ревью пользователя |
| 2026-12-15 | T1.1–T1.6 | 14 модулей → `src/core/` (побайтово = upstream), 16 тестов → `tests/` (импорты на `../src/core/`) | `npm test` 16/231 passed; `npm run typecheck` 0 ошибок; запрещённых импортов нет; `npm install` 76 МБ node_modules |

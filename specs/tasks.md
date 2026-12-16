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

## M3 — Preview с комментариями (`specs/003-preview/spec.md`)

| ID | Задача | Проверка | Статус |
|---|---|---|---|
| P1 | Спека `003-preview`, обновить мастер-спеку (милстоуны M3–M5) и трекер | ревью пользователя | [x] |
| P2 | `markdown-it` (+types), `esbuild.mjs`: `dist/preview.js/css` | сборка, extension 193 КБ | [x] |
| P3 | `preview/types.ts`, `preview/mapping.ts` + unit-тесты | 15 тестов mapping | [x] |
| P4 | `preview/render.ts` + unit-тесты | 4 теста render | [x] |
| P5 | `buildPreviewHighlights` + unit-тесты | 4 теста highlights | [x] |
| P6 | `preview/provider.ts` (CustomTextEditorProvider, панели, обновления) | mock-тесты | [x] |
| P7 | `controller.ts`: PreviewHost, `openPreview`, reveal, focusId, настройки | mock-тесты | [x] |
| P8 | `webview/preview.ts` + `preview.css` | сборка (3.95 КБ + 5.89 КБ) | [x] |
| P9 | Манифест: `customEditors`, команда, меню | `.vsix` 85.99 КБ, 12 файлов | [x] |
| P10 | Мок `vscode` (custom editors, env, ViewColumn) + `preview-controller.test.ts` | 15 интеграционных тестов | [x] |
| P11 | Тесты, typecheck, prod-сборка, `.vsix`, установка | 26 файлов / 309 тестов; `vjeka.tandem-comments-vscode@0.2.0` | [x] |
| P12 | Спека/трекер/журнал, коммит; ручная приёмка по `003-preview` §8 | чек-лист §8 — ожидает пользователя | [~] |

## M4 — Паритет (спека создаётся перед стартом)

| ID | Задача | Статус |
|---|---|---|
| T4.0 | Написать `specs/004-parity/spec.md` | [ ] |
| T4.1 | Live re-anchoring: `onDidChangeTextDocument` → `ChangeSet` → `mapAnchors`/`lost-anchors` | [ ] |
| T4.2 | Mentions-автодополнение в webview (`mentions.ts`) | [ ] |
| T4.3 | Markdown-рендер тредов в сайдбаре (`markdown-it`, html:false, безопасные ссылки) | [ ] |
| T4.4 | `[[wikilinks]]` → переход к файлам вольта | [ ] |
| T4.5 | Copy thread / copy markdown / export scope | [ ] |
| T4.6 | Сортировки, таймстампы, цвета авторов, per-author overrides | [ ] |
| T4.7 | Подтверждения destructive-действий (полный паритет) | [ ] |
| T4.8 | `skill-export` под VS Code (текст/пути) | [ ] |
| T4.9 | Полировка UX: hover, кнопки, empty states | [ ] |

## M5 — Упаковка, приёмка и публикация

| ID | Задача | Проверка | Статус |
|---|---|---|---|
| T5.0a | Публичные материалы: README (EN), CONTRIBUTING, CHANGELOG, LICENSE с атрибуцией, THIRD_PARTY_NOTICES, `.vscode/launch.json` | ревью | [x] |
| T5.0b | Манифест: `repository`/`bugs`/`homepage`/`keywords`/`categories`; убраны reserved-настройки M4 | `vsce package` без ошибок | [x] |
| T5.0c | GitHub Actions: `ci.yml`, `release.yml` (tag `v*` → tests/build/`vsce package`/attestation/draft release) | YAML + локальный `npm run package` | [x] |
| T5.0d | Создать репо `vjeka1/tandem-comments-vscode` и запушить `main` + тег `v0.2.0` | `gh run`: CI success; release success (34 с) | [x] |
| T5.0e | Проверить draft release и опубликовать: `.vsix` 97 168 байт в ассетах, attestation; релиз `v0.2.0` live | https://github.com/vjeka1/tandem-comments-vscode/releases/tag/v0.2.0 | [x] |
| T5.0f | Подготовка к Marketplace: publisher `vjeka`, иконка 128×128, `vscode:prepublish`, Trusted Publishing (OIDC) в `release.yml` | policy `Release workflow` создана | [x] |
| T5.0g | Marketplace publish через Trusted Publishing (OIDC): policy `Release workflow` в publisher `vjeka`, тег `v0.2.1` → `vsce publish --oidc` | опубликовано `vjeka.tandem-comments-vscode@0.2.1`; item page HTTP 200; `code --install-extension vjeka.tandem-comments-vscode` работает | [x] |
| T5.1 | `vsce package` → `.vsix` (0.2.0, 91.26 КБ, 12 файлов), `.vscodeignore` | `npm run package` | [x] |
| T5.2 | Установка в локальный VS Code, smoke-чек-лист на копии файлов вольта | `acceptance-checklist.md` | [~] ожидает пользователя |
| T5.3 | Round-trip с Obsidian (v0.6.1), проверка CRLF/emoji/больших файлов | ручной прогон | [ ] |
| T5.4 | Аудит безопасности prod-бандлов (нет сети/шеллов/eval) | grep: чисто | [x] |

## Журнал

| Дата | Задача | Что сделано | Проверка |
|---|---|---|---|
| 2026-12-15 | T0.1–T0.4 | Создана мастер-спека, спека M1, черновик M2, трекер, AGENTS/README/.gitignore | ревью |
| 2026-12-15 | T0.5–T0.7 | Снапшот upstream v0.6.1 в `third_party/`, LICENSE, THIRD_PARTY_NOTICES; каркас `package.json`/`tsconfig`/`vitest.config`; `git init` | файлы на месте |
| 2026-12-15 | T2.1–T2.15, T2.17 | Реализованы адаптеры VS Code и webview, манифест, `esbuild.mjs`; +40 тестов (всего 22 файла / 271); prod-бандл extension 84.06 КБ + webview 8.25 КБ; `.vsix` 38.09 КБ (10 файлов) собран и установлен как `vjeka.tandem-comments-vscode@0.1.0` | `npm test` 22/271 passed; `npm run typecheck` 0; `npm run build:prod`; `vsce package`; prod-бандл без `fetch`/`child_process`/`eval`/URL |
| 2026-12-15 | T2.16 | Ручная приёмка по `specs/002-extension-mvp/acceptance-checklist.md` | [~] ожидает пользователя |
| 2026-12-15 | P2–P11 | Реализован preview с комментариями: `preview/{types,mapping,render,provider}`, `webview/preview.{ts,css}`, PreviewHost в контроллере, `focusId` в сайдбаре, манифест (`customEditors`, `openPreview`, меню), мок `vscode`; +38 тестов (всего 26 файлов / 309); prod-бандл extension 193 КБ + preview 3.95 КБ, `.vsix` 85.99 КБ, установлен 0.2.0 | `npm test` 26/309 passed; `npm run typecheck` 0; `npm run package`; бандлы без `fetch`/`child_process`/`eval` |
| 2026-12-15 | T5.0a–T5.0c, T5.1, T5.4 | Публичные материалы (README EN, CONTRIBUTING, CHANGELOG, LICENSE с атрибуцией, THIRD_PARTY_NOTICES, launch.json), metadata манифеста (repository и др., убраны reserved-настройки), CI + release workflow (аналог upstream), `.vsix` 0.2.0 пересобран (91.26 КБ) и переустановлен, старый 0.1.0 удалён | `npm run typecheck` 0; `npm test` 26/309; `npm run package`; `code --install-extension` → 0.2.0; prod-бандлы без `fetch`/`child_process`/`eval` |
| 2026-12-16 | Docs | Добавлен `docs/PROJECT-CONTEXT.md` (рус.): путь M0–M5, архитектура, как дорабатывать и деплоить (Trusted Publishing OIDC, релиз тегом), доступы, грабли (AADSTS50020, publisher mismatch, индексация), роадмап; ссылки в README/AGENTS и корневом `nl-vds/README.md` | ревью |
| 2026-12-16 | T5.0g | Первая публикация в Visual Studio Marketplace: policy `Release workflow` (publisher `vjeka`, repo `vjeka1/tandem-comments-vscode`, workflow `release.yml`) активирована; `release.yml` переведён на `vsce publish --oidc --packagePath` (без PAT); тег `v0.2.1` → workflow success (30 с): `Published vjeka.tandem-comments-vscode v0.2.1`, draft release `v0.2.1` опубликован (`.vsix` 97 074 байта) | Marketplace API: `vjeka/tandem-comments-vscode 0.2.1`; item page HTTP 200; `code --install-extension vjeka.tandem-comments-vscode` → `vjeka.tandem-comments-vscode@0.2.1` |
| 2026-12-16 | T5.0h | По запросу пользователя вычищена история: `git filter-branch --tree-filter` заменил `/Users/evgenii/...`, `~/Dissertation/...`, `~/nl-vds/...` и «диссертац*» в 8 старых коммитах (M0–f574a75); содержимое остальных файлов, сообщения, авторы и даты сохранены, дерево HEAD не изменилось. Тег `v0.2.0` пересоздан (`a8a84fa`), `main` и тег force-push, релиз пересобран workflow и опубликован заново; зеркало с GitHub: 9 коммитов, скан истории чист | `git clone --mirror` + `git grep` по всем коммитам: 0 совпадений; CI success; Release success; release v0.2.0 live (isDraft=false) |
| 2026-12-16 | T5.0d–T5.0e | `gh auth login` (vjeka1); создан публичный репо `vjeka1/tandem-comments-vscode`; запушены `main` и тег `v0.2.0`; GitHub Actions: CI success (20 с), Release success (34 с) — VSIX собран, аттестован; draft release проверен и опубликован: `v0.2.0`, ассет `.vsix` 97 168 байт | `gh run list`: success; `gh release view`: isDraft=false, tagName=v0.2.0, asset на месте |
| 2026-12-15 | T5.0d | Коммит публикации и локальный тег `v0.2.0`; пуш ожидает создания пустого репозитория `vjeka1/tandem-comments-vscode` (или токена) | git log/tag; GitHub 404 |
| 2026-12-15 | P12 | Спека `003-preview` §9 (статус/отклонения), мастер-спека (M3 done, M4/M5), трекер, README, коммит | ручная приёмка §8 ожидает пользователя |
| 2026-12-15 | P1 | Пользователь запросил комментарии в preview; создана отдельная спека `specs/003-preview/spec.md`; мастер-спека и трекер перенумерованы (M3 preview, M4 паритет, M5 упаковка) | спека создана |
| 2026-12-15 | M2 spec | Закрыты вопросы §8 (keybindings, autoFoldBlock=true, resolved не подсвечивать, authorName application-scope, edit сохраняет автора); спека M2 → approved; ADR D13 (нет collapsedText) | ревью пользователя |
| 2026-12-15 | T1.1–T1.6 | 14 модулей → `src/core/` (побайтово = upstream), 16 тестов → `tests/` (импорты на `../src/core/`) | `npm test` 16/231 passed; `npm run typecheck` 0 ошибок; запрещённых импортов нет; `npm install` 76 МБ node_modules |

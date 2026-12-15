# 001 — M1: перенос ядра Tandem Comments

| | |
|---|---|
| Статус | done (2026-12-15) |
| Дата | 2026-12-15 |
| Родительская спека | `specs/000-master-spec.md` (§4, §5, §6) |
| Upstream | `leonpawelzik/obsidian-tandem-comments` @ `2301956` (v0.6.1) |

## 1. Цель

Получить в `src/core/` рабочую копию чистого TypeScript-ядра Tandem Comments,
идентичную upstream по поведению и формату, с портированными unit-тестами.
Никакого кода VS Code на этом этапе быть не должно.

## 2. Требования

| ID | Требование | Проверка |
|---|---|---|
| R1 | В `src/core/` лежат 14 модулей upstream (список ниже) с сохранённой логикой | `diff` против `third_party/.../src` показывает только import-пути |
| R2 | `src/core/*` не импортирует `vscode`, `obsidian`, `@codemirror/view`, DOM-рантайм | `grep` по `src/core`; `tsc` без `dom`-зависимостей в рантайме |
| R3 | Портированы 16 чистых test-файлов (231 тест), импорты указывают на `src/core` | `npm test` → 16 files / 231 tests passed |
| R4 | `npm run typecheck` зелёный | `tsc --noEmit` |
| R5 | Upstream снапшот и MIT-лицензия сохранены в `third_party/` и `THIRD_PARTY_NOTICES.md` | наличие файлов |
| R6 | Любое отклонение от upstream задокументировано в §6 | ревью |
| R7 | В `package.json` настроены скрипты `test`, `typecheck`; `build`/`package` добавляются в M2/M4 | `npm run` |

### 2.1 Модули, переносимые в `src/core/` (M1)

| Модуль | Зависимости | Примечание |
|---|---|---|
| `types.ts` | — | `HTMLElement` только в типе `HighlightTarget` |
| `store.ts` | `@codemirror/state` (runtime: `ChangeSet`), `reanchor`, `types` | формат, якоря, мутации, accept/decline |
| `reanchor.ts` | `@codemirror/state` (`ChangeSet`, `Text`) | live-реанкор (используется в M3) |
| `lost-anchors.ts` | type-only CM, `reanchor`, `store`, `types` | потеря/возврат якорей |
| `pending-anchor-saves.ts` | — | очередь отложенных записей |
| `timestamp.ts` | `settings-model` (type) | форматирование времени |
| `author.ts` | — | `detectOsUsername`, `resolveAuthorName` |
| `author-color.ts` | — | цвета авторов, контраст |
| `mentions.ts` | — | парсинг/фильтрация `@имён` |
| `markdown-text.ts` | — | видимый текст markdown для подсветок |
| `export.ts` | `sidebar-preferences`, `types` | экспорт тредов в markdown |
| `settings-model.ts` | `author-color`, `mentions` | модель настроек, дефолты, `parseCommentsSettings` |
| `sidebar-preferences.ts` | `types`, `settings-model` (type) | сортировка, submit-shortcut |
| `skill-export.ts` | Node `fs`/`os`/`path` через `require` | адаптация текста/путей под VS Code — M3 |

### 2.2 Не портируется в M1 (Obsidian/CM-view)

`callout-highlight.ts`, `table-highlight.ts`, `widget-highlight.ts`,
`hidden-block.ts`, `editor-extension.ts`, `reading-view.ts`, `main.ts`,
`sidebar.ts`, `settings.ts`, `confirm-action.ts`, `suggestion-editor.ts`,
`mention-suggest.ts`. Причины и замены — в мастер-спеке §6.3/§11.

### 2.3 Тесты

Портируются (16 файлов, 231 тест):
`anchor`, `author-color`, `author`, `export`, `hidden-comments`,
`markdown-text`, `mentions`, `mutations`, `pending-anchor-saves`, `reanchor`,
`settings-model`, `sidebar-preferences`, `skill-export`, `store`, `suggestions`,
`timestamp`.

Не портируются в M1 (зависят от Obsidian/CodeMirror-view харнесса):
`anchor-tracking`, `editor-extension`, `hidden-block`, `note-comments`,
`performance-lifecycle`, `performance-store`, `sidebar-performance`,
`suggestion-editor`, `callout-highlight`, `table-highlight`, `widget-highlight`.
Их сценарии переносятся в адаптерные тесты M2/M3.

## 3. Решение по зависимостям

- `@codemirror/state` — runtime-зависимость ядра: используется в `store.ts`
  (`acceptSuggestion`), `reanchor.ts`, `lost-anchors.ts` (типы). Альтернатива
  (свой маппинг изменений) отклонена ради 1:1 совпадения с upstream (D2).
- `@codemirror/view` не нужен: `lost-anchors`/`reanchor` используют только типы
  из `@codemirror/state`.
- Node-типы для `author.ts`/`skill-export.ts`: модули объявляют локальный
  `declare const require`, поэтому `@types/node` подключается как dev-зависимость
  без конфликтов; проверено `tsc`.

## 4. Каркас проекта (M0+M1)

- `package.json`: `name: tandem-comments-vscode`, `publisher: evgenii`,
  `engines.vscode: ^1.85.0`, `main: ./dist/extension.js`;
  scripts: `test` (vitest run), `typecheck` (tsc --noEmit), `build` (заглушка
  до M2), `package` (vsce, M4).
- `tsconfig.json`: strict, target ES2021, module ESNext, moduleResolution bundler,
  `noEmit`, `skipLibCheck`, типы `node`, `vscode` (подключим в M2).
- `vitest.config.ts`: `include: ["tests/**/*.test.ts"]`, environment node.
- `.gitignore`: `node_modules/`, `dist/`, `*.vsix`, `.DS_Store`.
- `third_party/obsidian-tandem-comments/`: `src/`, `tests/`, `LICENSE`,
  `README.md`, `manifest.json`, `package.json` (read-only, не редактируется).

## 5. Задачи M1

| ID | Задача | Статус |
|---|---|---|
| T1.1 | Скопировать 14 модулей в `src/core/`, поправить import-пути, сверить diff | [x] |
| T1.2 | Скопировать 16 test-файлов в `tests/`, поправить импорты на `../src/core/` | [x] |
| T1.3 | Прогнать `npm test` → 231 тест зелёный | [x] |
| T1.4 | `npm run typecheck` зелёный | [x] |
| T1.5 | Проверить отсутствие запрещённых импортов в `src/core` | [x] |
| T1.6 | Обновить трекер `specs/tasks.md`, журнал, зафиксировать отклонения (если есть) | [x] |

## 6. Отклонения от upstream

Отклонений нет: все 14 модулей `src/core/*` побайтово совпадают с
`third_party/obsidian-tandem-comments/src/*` (`cmp` — 0 отличий). Импорты
внутри ядра относительные и не потребовали правок. В 16 тестах изменена
только строка импорта `../src/` → `../src/core/`.

| # | Файл | Отклонение | Причина |
|---|---|---|---|
| — | — | — | — |

Примечание: `npm install` (npm 12) заблокировал install-скрипты `esbuild` и
`fsevents`; `npx esbuild --version` при этом работает (0.28.2) — платформенный
бинарник ставится отдельным optional-пакетом. Проверка сборки — в M2.

## 7. Критерии приёмки (DoD M1)

- [x] `npm test` → **16 files / 231 tests passed**.
- [x] `npm run typecheck` → 0 ошибок.
- [x] `grep -rnE "from ['\"](vscode|obsidian|@codemirror/view)" src/core` → пусто.
- [x] `src/core` diff против upstream — 0 отличий (`cmp` по всем 14 файлам).
- [x] `third_party/obsidian-tandem-comments/LICENSE` и `THIRD_PARTY_NOTICES.md` существуют.
- [x] Трекер задач обновлён, журнал в `specs/tasks.md` дополнен.

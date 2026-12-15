# 002 — M2: расширение VS Code (MVP)

| | |
|---|---|
| Статус | implemented (2026-12-15), ручная приёмка — см. `acceptance-checklist.md` |
| Дата | 2026-12-15 |
| Родительская спека | `specs/000-master-spec.md` (§5–§8) |
| Зависимость | M1 завершён (`src/core` + 231 тест) |

## 1. Цель

Установить в локальный VS Code расширение, которое на существующих файлах
вольта показывает треды, подсвечивает цитаты, позволяет добавлять/отвечать/
резолвить комментарии и принимать/отклонять предложения правок — в том же
формате `tandem-comments` v0.6.1.

## 2. Пользовательские сценарии (MVP)

### S1. Открыть файл с комментариями
1. Пользователь открывает `.md` в VS Code.
2. Цитаты открытых комментариев подсвечены в редакторе (цвет `highlightColor`,
   прозрачность `highlightOpacity`).
3. Блок `tandem-comments` в конце файла доступен для сворачивания (folding,
   `collapsedText` «💬 N»); при `tandemComments.autoFoldBlock = true` — свёрнут
   автоматически при открытии.
4. В Activity Bar → Tandem Comments отображаются треды активного файла
   (только `open`, если `showResolvedByDefault = false`).

### S2. Добавить комментарий к выделению
1. Выделить фрагмент прозы → контекстное меню «Tandem Comments: Add Comment»
   (или палитра команд).
2. Открывается панель с черновиком: цитата, поле текста, «Add comment».
3. Сохранить → в конец файла (перед trailing) добавляется запись с якорем
   `makeAnchor(prose, start, end)`, `status: "open"`, `thread[0] = {author, ts, text}`;
   правка — одним `WorkspaceEdit`; цитата сразу подсвечена.

### S3. Комментарий к заметке
Команда «Add Comment to Note» (без выделения или с ним): черновик с
`noteAnchor()` (`scope: "note"`, пустой `exact`); такой тред не подсвечивается.

### S4. Ответ, правка, удаление, резолв
- В карточке треда: поле ответа (submit по Enter или Cmd/Ctrl+Enter —
  настройка `submitShortcut`), кнопка Resolve/Reopen, меню «⋯» у записи:
  Edit / Copy / Delete.
- Удаление первого ответа обычного комментария удаляет весь тред
  (`removeThreadEntry`), удаление ответа — только его.
- Resolve: `status = "resolved"`; при `resolveBehavior = "remove"` — запись
  удаляется из блока. Обратимо через reopen, если keep.
- Все действия — через `DocumentService.mutate` → core-функции → один
  `WorkspaceEdit`.

### S5. Suggest edit + Accept/Decline
1. Выделить прозу → «Tandem Comments: Suggest Edit» → черновик: поле
   «Replacement» + необязательный комментарий → `addSuggestion`.
2. В карточке показываются цитата → предлагаемая замена, кнопки Accept/Decline.
3. Accept: `planSuggestionAcceptance(raw, id, resolveBehavior, schemaHint)` →
   две правки в одном `WorkspaceEdit` (проза + блок) — один undo.
   Отказ (ambiguous/orphaned/пустая замена/невалидный блок) — уведомление,
   файл не изменён.
4. Decline: `declineSuggestion` → `result = "declined"`.

### S6. Orphaned
- Если цитата не находится (`orphaned` или `resolveAnchor` не дал
  `resolved`) — карточка показывает бейдж «orphaned» и кнопку «Re-anchor».
- «Re-anchor»: при наличии выделения в активном редакторе того же файла
  берётся `makeAnchor(prose, selStart, selEnd)`, якорь заменяется, `orphaned`
  снимается.

### S7. Навигация
- Клик по цитате в карточке → открыть редактор файла, выделить диапазон
  `resolved`-якоря, прокрутить (`revealRange`). Для `note` — просто открыть файл.
- Панель следует за активным markdown-редактором (`onDidChangeActiveTextEditor`).

### S8. Экспорт
- Команда «Export Review Threads of Active File» → `buildExportNote` →
  файл по `exportNameTemplate`/`exportDestination`/`exportFolder`
  (`workspace.fs.writeFile`) → уведомление с путём.

### S9. Некорректный блок
- При `parseDocument(raw).error`: панель показывает ошибку, команды мутации
  отменяются с `showWarningMessage`; файл не изменяется.

## 3. Манифест расширения (проект)

- `name`: `tandem-comments-vscode`, `displayName`: `Tandem Comments`,
  `publisher`: `evgenii`, `version`: `0.1.0`, `engines.vscode`: `^1.100.0` (собираем против `@types/vscode` 1.150.0; локально VS Code 1.150.0),
  `main`: `./dist/extension.js`, `activationEvents`: `onLanguage:markdown`.
- `contributes.viewsContainers.activitybar`: `tandemComments` (иконка
  `media/activity.svg`), title `Tandem Comments`.
- `contributes.views`: `tandemComments.sidebar` (type `webview`), name `Comments`.
- `contributes.commands` (все с префиксом `tandemComments.`):
  - `addComment` — Add Comment (`editorHasSelection && resourceLangId == markdown` в editor/context)
  - `addNoteComment` — Add Comment to Note
  - `suggestEdit` — Suggest Edit (то же условие в editor/context)
  - `openSidebar` — Open Comment Sidebar
  - `toggleResolved` — Toggle Resolved Threads
  - `removeResolved` — Remove Resolved Threads from File
  - `exportComments` — Export Review Threads of Active File
  - `reanchorFromSelection` — Re-anchor Comment to Selection (из webview/палитры)
- `contributes.configuration` (`tandemComments.*`, MVP-набор):
  `authorName`, `highlightColor`, `highlightOpacity`, `schemaHint`,
  `showResolvedByDefault`, `resolveBehavior`, `submitShortcut`,
  `confirmDestructiveActions`, `autoFoldBlock`, `exportScope`,
  `exportNameTemplate`, `exportDestination`, `exportFolder`.
  Остальные поля `CommentsSettings` (`colorAuthorNames`, `mentionNames`,
  `timestampDisplay`, `sidebarSortOrder`, `authorColorOverrides`,
  `showReadingViewIndicator`-аналог, `copyIncludeQuote`) — M4.

## 4. Данные и протокол

### 4.1 `buildSidebarState` (чистая функция, тестируется)

```ts
interface SidebarState {
  file: { uri: string; name: string } | null;
  error?: string;                      // ошибка парсинга блока
  showResolved: boolean;
  draft?: DraftView;                   // активный черновик (add/suggest)
  comments: SidebarCommentView[];      // отсортированы (documentPosition / newest / oldest)
  settings: { submitShortcut; timestampDisplay; ... };
}
interface SidebarCommentView {
  id: string;
  quote: string | null;                // null для note/anchor
  resolution: "resolved" | "note" | "orphaned" | "ambiguous";
  status: "open" | "resolved";
  entries: { index: number; author: string; ts: string; text: string; authorColor?: string }[];
  suggestion?: { replacement: string; author: string; ts: string; result?: "accepted" | "declined" };
}
```

### 4.2 Сообщения

Extension → webview: `{ type: "state", state: SidebarState }`.
Webview → extension (intents):
`ready`, `submitComment {text}`, `submitSuggestion {replacement, note}`,
`cancelDraft`, `reply {id, text}`, `editEntry {id, index, expected, text}`,
`deleteEntry {id, index}`, `resolve {id}`, `reopen {id}`, `deleteComment {id}`,
`acceptSuggestion {id}`, `declineSuggestion {id}`, `reanchor {id}`,
`reveal {id}`, `toggleResolved`, `removeResolved`, `exportComments`,
`copyThread {id, includeQuote}`.

Все intents валидируются в extension host (id существует, типы полей).
Webview не хранит состояние истины: только рендерит последний `state`.

### 4.3 DocumentService

- `activeMarkdownDoc()`: активный `TextEditor` с `languageId === "markdown"`;
  если активен webview/терминал — последний активный markdown-документ панели
  (панель помнит `lastUri`).
- `mutateDocument(uri, mutate: (doc: ParsedDoc) => void | Promise<void>)`:
  сериализует вызовы очередью; `raw = doc.getText()`;
  `parseDocument(raw)`; при `error` — уведомление и выход; `mutate`;
  `serializeDocument(doc, schemaHint)`; `minimalEdit(raw, out)` (общий префикс/
  суффикс → один range); `WorkspaceEdit.replace`; `workspace.applyEdit`;
  при неудаче — `showErrorMessage`.
- `applySuggestion(uri, id)`: `planSuggestionAcceptance` → два `replace` в одном
  `WorkspaceEdit` (координаты в исходном `raw`).
- Черновик addComment хранит `anchor: Anchor` в extension host (не в webview)
  до submit; при submit якорь проверяется `resolveAnchor` (если orphaned —
  ошибка и предложение перевыделить).

## 5. UI webview (MVP)

- Без фреймворка; один CSS + TS → esbuild-бандл `dist/webview.js`, инлайн CSS.
- CSP: `default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-...'`.
- Карточка: цитата (клик → reveal), бейджи (resolved/orphaned/ambiguous),
  автор + время, текст записей (экранированный, `white-space: pre-wrap`;
  markdown-рендер — M4), действия, поле ответа, для suggestion — блок
  «было → станет» + Accept/Decline.
- Верхняя панель: имя файла, «Show resolved», «Export», кнопка «+ New comment
  on note».
- Тема: цвета из CSS-переменных VS Code (`--vscode-foreground`, `--vscode-button-*`).
- Автоскролл к карточке по `reveal`/новому черновику.

## 6. Тесты M2

Unit (vitest, без VS Code):
- `buildSidebarState` — фильтрация resolved, сортировка, orphaned/ambiguous,
  note-якоря, пустой файл, ошибка блока.
- `minimalEdit` — общий префикс/суффикс, пустые строки, идентичный текст → null.
- `settingsFromConfig` — маппинг `tandemComments.*` → `CommentsSettings`
  (дефолты, валидация, clamp opacity).
- `intents` — валидаторы сообщений webview.

Smoke (ручной, чек-лист в M2 PR/журнале):
- на копии реального файла из вольта: подсветка, панель, S2–S9;
- round-trip: правки в VS Code → открыть в Obsidian (плагин v0.6.1) → треды
  на месте, блок валиден; обратно;
- undo после accept (одно нажатие) и после reply;
- 3–5 файлов разного размера, файл без комментариев, файл с ошибкой JSON.

## 7. Задачи M2 (уточняются при старте)

| ID | Задача |
|---|---|
| T2.1 | Манифест `package.json`, иконка, настройки, команды, меню, биндинги |
| T2.2 | `extension.ts`: activation, провайдеры, подписки |
| T2.3 | `document-service.ts` + `minimalEdit` + очередь мутаций |
| T2.4 | `decorations.ts` (подсветка открытых resolved-якорей, настройки цвета) |
| T2.5 | `folding.ts` (FoldingRangeProvider + collapsedText + авто-фолд) |
| T2.6 | `sidebar/state.ts` (`buildSidebarState`) + тесты |
| T2.7 | `sidebar/provider.ts` (WebviewViewProvider, протокол, intents) |
| T2.8 | `webview/main.ts` + CSS: карточки, reply, edit, delete, resolve, drafts |
| T2.9 | Suggestion UI + accept/decline (planSuggestionAcceptance, один undo) |
| T2.10 | Черновики add comment / suggest edit (из выделения и note) |
| T2.11 | Orphaned: бейдж, re-anchor по выделению |
| T2.12 | Reveal по клику на цитату; следование за активным редактором |
| T2.13 | Export review threads |
| T2.14 | Обработка invalid JSON, уведомления, confirm-диалоги |
| T2.15 | Сборка `esbuild.mjs` (extension + webview), `tsc`, `.vscodeignore` |
| T2.16 | Ручная приёмка + round-trip Obsidian; фиксация результатов |
| T2.17 | Обновить спеку M2 до `approved`/`done`, трекер, журнал; коммит |

## 8. Решения по открытым вопросам (закрыты 2026-12-15)

| # | Вопрос | Решение |
|---|---|---|
| 1 | Дефолтные keybindings | **Да.** Add Comment: `cmd+alt+m` (mac) / `ctrl+alt+m` (win/linux), `when: editorTextFocus && editorLangId == markdown`. Остальные команды — через палитру |
| 2 | Авто-фолд блока (`autoFoldBlock`) | **`true` по умолчанию**, отключается настройкой |
| 3 | Подсветка `resolved`-якорей | **Нет**, как в upstream: подсвечиваются только `open` + `resolved`-без-`ambiguous` |
| 4 | `tandemComments.authorName` | **Как в upstream** (device-local, не синхронизируется): `scope: "application"` в `contributes.configuration`, без workspace-переопределения |
| 5 | Правка записи сохраняет исходного автора и `ts` | **Да**, как в upstream (`editThreadEntry` с проверкой `expected`) |


## 9. Статус реализации (2026-12-15)

Реализовано (T2.1–T2.15, T2.17):

- `src/vscode/`: `extension.ts`, `controller.ts`, `document-service.ts`,
  `decorations.ts`, `folding.ts`, `settings.ts`, `config-model.ts`,
  `messages.ts`, `minimal-edit.ts`, `sidebar/state.ts`, `sidebar/provider.ts`.
- `src/webview/`: `main.ts`, `main.css`; `media/activity.svg`.
- `package.json`: `contributes` (activity bar container + webview view,
  8 команд, `editor/context`, `commandPalette`, keybinding `cmd+alt+m` /
  `ctrl+alt+m`, 19 настроек `tandemComments.*`, `authorName` со `scope: application`),
  `engines.vscode ^1.100.0` (требование vsce к `@types/vscode` 1.150.0).
- `esbuild.mjs`: `dist/extension.js` (CJS, external `vscode`),
  `dist/webview.js` (IIFE), `dist/webview.css`.
- Тесты: **22 файла / 271 тест** (231 upstream + 40 новых: `minimal-edit` 6,
  `config-model` 4, `sidebar-state` 7, `decorations` 2, `document-service` 6,
  `controller` 14). `controller.test.ts` — интеграционный прогон активации,
  команд, webview-интентов и applyEdit на моке `vscode`.
- Сборка: `dist/extension.js` 84.06 КБ, `dist/webview.js` 8.25 КБ,
  `dist/webview.css` 6.26 КБ; `.vsix` — **38.09 КБ**, 10 файлов.
  В prod-бандле нет `fetch`/`child_process`/`eval`/URL.
- `.vsix` установлен в локальный VS Code 1.150.0 как
  `evgenii.tandem-comments-vscode@0.1.0`.

Отклонения от плана:

1. `FoldingRange.collapsedText` отсутствует в API → свёрнутая строка показывает
   `` ```tandem-comments ``, счётчик — в заголовке панели (ADR D13).
2. Текст тредов в webview в M2 выводится как обычный текст (`white-space: pre-wrap`),
   без markdown-рендера и `[[wikilinks]]` — перенесено в M4 (как и планировалось
   мастер-спекой §6.3).
3. `exportFolder`: в VS Code нет «корня вольта», поэтому относительный путь
   считается от папки workspace (абсолютный поддерживается); при отсутствии
   workspace — от папки исходного файла.
4. Добавлена команда `tandemComments.reanchorFromSelection` (QuickPick
   orphaned/ambiguous тредов) — в исходной спеке была только кнопка в карточке.
5. В заголовке панели добавлена кнопка «+ Note comment» (S3).
6. `tandemComments.authorName` читается через `legacyAuthorName` из
   `parseCommentsSettings` — отдельного поля в `CommentsSettings` нет.

Не входит в M2 (M4/M5): live re-anchoring при правках текста, mentions,
markdown/wikilinks, copy thread, цвета авторов, `skill-export` под VS Code,
hover; ручная приёмка — `acceptance-checklist.md` (T2.16).

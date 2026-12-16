# 000 — Tandem Comments для VS Code: мастер-спека

| | |
|---|---|
| Статус | approved (M0) |
| Версия | 1.0 |
| Дата | 2026-12-15 |
| Upstream | `leonpawelzik/obsidian-tandem-comments` @ `230195673473a58bb9b256f0827a7d9c02e6076d` (v0.6.1, MIT) |
| Проект | репозиторий `tandem-comments-vscode` (локальная папка проекта) |
| Язык спеки | русский; идентификаторы и код — английский |

---

## 1. Контекст и проблема

Tandem Comments — плагин Obsidian для цитатно-привязанных комментариев и
предложений правок. Треды хранятся в одном fenced-блоке ```` ```tandem-comments ````
в конце markdown-файла; проза не модифицируется. Формат рассчитан на то, чтобы
ИИ-ассистенты (Claude Code, Codex) могли читать и писать комментарии, имея только
доступ к файлу.

Факты о целевом окружении (macOS, проверено 2026-12-15):

- Obsidian установлен, плагин `tandem-comments` v0.6.1 активен в рабочем вольте.
- В рабочем вольте — десятки markdown-файлов с непустыми блоками `tandem-comments`.
- VS Code 1.150.0 установлен; CLI без симлинка в PATH
  (`/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code`).
- Работа с файлами ведётся и в Obsidian, и в VS Code (Claude Code).

Проблема: комментарии, оставленные в Obsidian, не видны и не редактируемы в
VS Code. Существующие расширения Marketplace (`Fr4nZ82.comment-md`,
`builtforscale.bfs-md-comment`, `andrew-qiqi.vscode-md-comments`) не читают формат
`tandem-comments`, не имеют аудита и не дают совместимости с Obsidian.

Решение: собственное расширение VS Code, использующее ядро upstream без
изменений и повторяющее формат 1:1.

## 2. Цели и метрики успеха

| ID | Цель | Метрика / проверка |
|---|---|---|
| G1 | 100 % совместимость формата с upstream v0.6.1 | Round-trip: файл, изменённый в VS Code, открывается в Obsidian без ошибок блока и показывает те же треды. Все портированные upstream-тесты зелёные |
| G2 | Полноценная работа с существующим вольтом | 52 файла из вольта открываются в VS Code: разрешимые якоря подсвечены, треды видны в панели, действия работают; ни один файл не переписан неканонично без действия пользователя |
| G3 | Безопасность и приватность | Нет сетевых запросов и телеметрии в рантайме; сборка только локальная (`.vsix`); исходники и зависимости проверяемы; MIT-уведомления сохранены |
| G4 | Удобство в VS Code | Команды в палитре и контекстном меню, боковая панель тредов, подсветка цитат, сворачивание блока, черновики, accept/decline предложений |
| G5 | Сопровождаемость | Ядро отделено от адаптера; спеки и трекер задач актуальны; тесты обязательны для ядра и чистой логики |

## 3. Границы

### В рамках проекта

- Ядро: парсинг/сериализация блока, резолвинг якорей, перепривязка (reanchor),
  мутации комментариев, предложения правок, настройки-модель, экспорт, утилиты
  авторства/времени/меншенов.
- Расширение VS Code: команды, контекстное меню, Webview-панель тредов,
  подсветка декорациями, folding блока, настройки `tandemComments.*`.
- Локальная сборка `.vsix` и установка в VS Code пользователя.

### Вне рамок

- Публикация в Marketplace; мобильная версия; синхронизация.
- Obsidian Reading View, Live Preview-рендеринг (callout/table/widget-подсветки),
  Hover Page Preview, CodeMirror-виджеты — заменяются нативными механизмами VS Code.
- Уведомления участникам, серверная часть, MCP.
- Изменение плагина Obsidian и формата `tandem-comments`.
- Редактирование не-markdown файлов, `.canvas`.

## 4. Ограничения и принципы

1. **Формат заморожен на v0.6.1.** Схема JSON, три строки `SCHEMA_HINT_LINES`,
   правила сериализации (`prose + "\n```tandem-comments\n" + hint + JSON + "\n```\n" + trailing`)
   и алгоритм `resolveAnchor` не меняются. Любое изменение формата — только через
   ADR и с согласия пользователя.
2. **Ядро копируется 1:1.** `src/core/*` — верbatim-копии upstream (правятся
   только import-пути). Отклонения фиксируются в `specs/001-core-port/spec.md`.
3. **Никакой сети и телеметрии.** В рантайме запрещены `fetch`, `http(s)`,
   `net`, `child_process`, `shell`, передача содержимого файлов наружу.
4. **Правки документа — только через `WorkspaceEdit` по живому `TextDocument`.**
   Запрещено писать в файлы напрямую в обход буфера VS Code (иначе ломаются
   undo и несохранённые правки).
5. **Невалидный блок не трогаем.** При `doc.error` любые мутации отменяются с
   уведомлением; показывается ошибка парсинга.
6. **CSP в webview.** Скрипты только локальные (сгенерированный бандл), без
   inline-обработчиков, без удалённых ресурсов; текст рендерится безопасно
   (`html: false`, ссылки только http/https/mailto).
7. **MIT.** Сохраняем `LICENSE` upstream и `THIRD_PARTY_NOTICES.md`; в
   `third_party/` лежит read-only снапшот upstream.
8. **Минимум зависимостей.** Runtime: `@codemirror/state` (чистый JS, нужен для
   1:1 порта reanchor/store) и `markdown-it` (рендер прозы preview — M3, текста тредов — M4).
   Остальное — devDependencies. UI webview — vanilla TS, без фреймворков.
9. **Совместимость с локальным VS Code.** `engines.vscode: ^1.100.0`
   (`@types/vscode` 1.150.0, требование vsce); проверено на установленном VS Code 1.150.0.
10. **SDD-процесс.** Работаем по `AGENTS.md`: спека → задачи → реализация →
    проверка → обновление трекера.

## 5. Контракт формата (нормативный)

Нормативный источник истины — код upstream `src/store.ts`, `src/reanchor.ts`,
`src/types.ts` и upstream-тесты (`specs/001-core-port/spec.md` перечисляет
портированные файлы). Ниже — сводка, достаточная для ревью.

### 5.1 Документ

- Блок — **последнее** вхождение строки ``` ```tandem-comments ``` в начале строки
  (с `\n` перед ней или в самом начале файла).
- Закрывающая граница — первая строка `\n```` после открывающей.
- Содержимое после закрывающей границы (`trailing`: сноски и т. п.) сохраняется
  байт-в-байт.
- Тело блока: строки `//` и пустые пропускаются, остальное — JSON-объект
  `CommentMap`. Не объект/невалидный JSON → `error`, `comments = {}`,
  `prose = raw` (мутация запрещена).
- Сериализация: если комментариев нет — блок удаляется; иначе
  `prose + "\n```tandem-comments\n" + hint + JSON.stringify(comments, null, 2) + "\n```\n" + trailing`.
  `hint` — 3 строки `SCHEMA_HINT_LINES` при `schemaHint = true`, иначе пусто.
- Более ранние блоки в прозе (не примеры внутри других code fence) считаются
  скрытыми комментариями: `countHiddenComments(prose)`.
- `normalizeTrailingChanges` возвращает две минимальные правки для возврата
  блока в конец файла (используется live-реанкором, M4).

### 5.2 Запись комментария

```json
"a1f3": {
  "anchor": { "exact": "цитата", "prefix": "20 символов до", "suffix": "20 символов после", "pos": 123 },
  "status": "open" | "resolved",
  "thread": [{ "author": "alice", "ts": "2026-12-15T10:00:00.000Z", "text": "..." }],
  "suggestion": { "replacement": "...", "author": "...", "ts": "...", "result": "accepted" | "declined" }
}
```

- `anchor.exact` — точная цитата; `prefix`/`suffix` — до 20 символов контекста
  (`makeAnchor`), `pos` — смещение в прозе (UTF-16 code units), `scope: "note"` —
  комментарий к заметке без цитаты, `orphaned: true` — цитата потеряна.
- `status`: `open` | `resolved`.
- `suggestion` опционален; `result` появляется после accept/decline.
- `id` — 4 hex-символа, уникальные в рамках `CommentMap` (`generateId`).
- `thread` у suggestion может быть пустым; у обычного комментария — нет.

### 5.3 Резолвинг якоря (`resolveAnchor`)

1. `scope: "note"` → `{ kind: "note" }`.
2. Пустой `exact` или `orphaned` → `{ kind: "orphaned" }`.
3. Если есть `prefix`/`suffix`: ищем контекст `prefix + exact + suffix`.
   Одно вхождение → `resolved`; несколько → ближайшее к `pos`, `ambiguous: true`.
4. Если контекст не найден: ищем `exact`; при нескольких вхождениях
   фильтруем по строгому совпадению контекста (`contextMatches`); одно
   вхождение → `resolved`; иначе ближайшее к `pos` с `ambiguous: true`;
   ноль → `orphaned`.
5. `resolved` → `{ kind: "resolved", start, end, ambiguous? }`.

### 5.4 Предложения правок

- `acceptSuggestion(doc, id, behavior)`:
  - отказ, если нет комментария/не suggestion/невалиден/`status !== "open"`/
    есть `result`/пустой `replacement`/якорь `orphaned` или `ambiguous`.
  - замена `prose[start:end]` на `replacement`; остальные **уникально
    разрешимые открытые** якоря пересчитываются через `mapAnchors` и
    `makeAnchor`; `ambiguous`/`orphaned` не трогаются.
  - `behavior`: `remove` — удалить запись; `keep` — `status = "resolved"`,
    `suggestion.result = "accepted"`.
- `declineSuggestion` — аналогично без правки прозы, `result = "declined"`.
- `planSuggestionAcceptance(raw, id, behavior, schemaHint)` возвращает две
  правки (проза + блок) с координатами в исходном тексте и `cursor` — для
  одной транзакции/одного undo.
- История: `resolveAll` показывает принятое предложение (`resolved` +
  `result: "accepted"`) как `orphaned` (его якорь описывает заменённый текст).

### 5.5 Re-anchoring (live, M4)

- `mapAnchors`/`mapAnchorsPrecisely`/`mergePendingAnchors` — отображение
  диапазонов через `ChangeSet`; `lost-anchors` (`textChanges`,
  `findInReplacement`, `findReturned`, `loseAnchor`) — потеря/возврат цитат;
  `PendingAnchorSaves` — очередь отложенных записей.
- Канонические правила upstream: правка внутри цитаты двигает/расширяет якорь
  (переписывается `makeAnchor` после debounce), удаление цитаты помечает якорь
  `orphaned: true`, возврат текста восстанавливает его.

## 6. Архитектура

### 6.1 Слои и структура

```
tandem-comments-vscode/
├── AGENTS.md                     # правила SDD-процесса для агентов
├── README.md
├── LICENSE                       # MIT upstream
├── THIRD_PARTY_NOTICES.md
├── package.json                  # манифест расширения VS Code
├── tsconfig.json
├── vitest.config.ts
├── esbuild.mjs                   # сборка extension + webview
├── media/                        # иконка activity bar, css webview (M2)
├── specs/
│   ├── 000-master-spec.md        # этот файл
│   ├── 001-core-port/spec.md     # M1
│   ├── 002-extension-mvp/spec.md # M2
│   ├── 003-preview/spec.md       # M3: preview с комментариями
│   ├── 004-parity/spec.md        # M4 (создаётся перед M4)
│   └── tasks.md                  # единый трекер задач
├── src/
│   ├── core/                     # M1: чистый TS из upstream 1:1
│   ├── vscode/                   # M2/M3: адаптеры VS Code (vscode/preview — M3)
│   └── webview/                  # M2/M3: UI сайдбара и preview
├── tests/                        # unit-тесты (vitest)
├── third_party/
│   └── obsidian-tandem-comments/ # read-only снапшот upstream v0.6.1
└── dist/                         # сборка (gitignored)
```

Правило зависимостей:

- `src/core` **не** импортирует `vscode`, `obsidian`, DOM-API, `@codemirror/view`;
  допустим `@codemirror/state` (runtime) и type-only импорты.
- `src/vscode` импортирует `src/core` и `vscode`; наружу — ничего.
- `src/webview` — браузерный бандл без Node-модулей; общается с extension host
  только `postMessage`.

### 6.2 Поток данных

```
TextDocument (буфер) ──getText()──▶ raw ──parseDocument()──▶ ParsedDoc {prose, comments, trailing}
ParsedDoc ──resolveAll()──▶ ResolvedComment[] ──buildSidebarState()──▶ Webview (postMessage)
Webview ──intent──▶ DocumentService.mutate(uri, mutate) ──parse→mutate→serialize──▶ WorkspaceEdit
      ──▶ TextDocument (один undo-шаг) ──onDidChangeTextDocument──▶ пересчёт декораций/панели
```

Ключевые адаптеры M2:

| Модуль | Ответственность |
|---|---|
| `extension.ts` | `activate`/`deactivate`, регистрация провайдеров и команд, подписки |
| `document-service.ts` | чтение активного markdown-документа, `mutateDocument` (parse→mutate→serialize→`WorkspaceEdit`), очередь мутаций, минимальные правки (`minimalEdit`) |
| `decorations.ts` | `TextEditorDecorationType` по настройкам; диапазоны открытых разрешимых якорей; обновление по debounce |
| `folding.ts` | `FoldingRangeProvider` для блока `tandem-comments`; авто-фолд по настройке `autoFoldBlock` |
| `sidebar/provider.ts` | `WebviewViewProvider`: state → webview, intents → `DocumentService` |
| `sidebar/state.ts` | чистая функция `buildSidebarState(ParsedDoc, opts)` (тестируется без VS Code) |
| `commands.ts` | addComment / addNoteComment / suggestEdit / openSidebar / toggleResolved / removeResolved / exportComments / reanchor |
| `settings.ts` | `tandemComments.*` из `workspace.getConfiguration` → `CommentsSettings` через `parseCommentsSettings` |
| `author.ts` | `detectOsUsername()` (Node `os.userInfo`) + `tandemComments.authorName` |
| `webview/main.ts` | рендер карточек, формы, кнопки; отправка intents |

### 6.3 Маппинг возможностей Obsidian → VS Code

| Obsidian | VS Code | Этап |
|---|---|---|
| Плагин `Plugin` + `addCommand` | `activate()` + `contributes.commands` | M2 |
| `ItemView` сайдбар | `WebviewViewProvider` (activity bar container) | M2 |
| CM6 `ViewPlugin` подсветка | `TextEditorDecorationType` + `editor.setDecorations()` | M2 |
| `hidden-block.ts` (скрытие блока) | `FoldingRangeProvider` + авто-фолд (`collapsedText` недоступен, D13) | M2 |
| `editor-menu` / `file-menu` | `menus.editor/context` | M2 |
| `Notice` | `window.showInformationMessage` / `showWarningMessage` | M2 |
| `confirmAction` (Modal) | `showWarningMessage(..., { modal: true })` | M2 |
| `PluginSettingTab` | `contributes.configuration` (`tandemComments.*`) | M2 базово, M4 полно |
| `localStorage` override автора | настройка `tandemComments.authorName` | M2 |
| `MarkdownRenderer` | `markdown-it` (`html: false`) + санитайз ссылок | M4 |
| `[[wikilinks]]` в комментариях | ссылки на файлы вольта (поиск по имени) | M4 |
| `MentionSuggest` (popup) | автодополнение в textarea webview | M4 |
| `reading-view.ts` (Reading View) | CustomTextEditorProvider-preview (`003-preview`): рендер, подсветка, выделение → черновик | M3 |
| `reading-view.ts` (пилюля в тексте) | вне рамок | — |
| `callout/table/widget-highlight` | не портируются (декорации работают по тексту) | — |
| Live re-anchoring (CM-транзакции) | `onDidChangeTextDocument` → `ChangeSet` → `mapAnchors`/`lost-anchors` | M4 |
| `skill-export` (Claude/Codex) | адаптировать пути/текст под VS Code-эру | M4 |
| `Copy & export` (Markdown) | в webview: копирование треда, экспорт note в файл | M4 |

## 7. Милстоуны и Definition of Done

### M0 — Спека и каркас (текущий)

- [x] Мастер-спека, спека M1, черновик M2, трекер задач, `AGENTS.md`.
- [x] Каркас репозитория: `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`.
- [x] Снапшот upstream в `third_party/` + лицензия.

### M1 — Ядро (см. `001-core-port/spec.md`)

- [ ] `src/core/*` — порт чистых модулей; `tests/*` — портированные тесты;
      `npm test`, `npm run typecheck` зелёные; отклонения задокументированы.

### M2 — Расширение MVP (см. `002-extension-mvp/spec.md`)

- [x] Команды, контекстное меню, панель, подсветка, folding; добавление/ответ/
      правка/удаление/резолв; suggest + accept/decline; черновики; re-anchor orphan;
      базовые настройки; экспорт; `.vsix` собран (38 КБ) и установлен.
- [ ] Ручная приёмка на копии реального файла + round-trip с Obsidian
      (`acceptance-checklist.md`).

### M3 — Preview с комментариями (`specs/003-preview/spec.md`)

- [x] Собственный CustomTextEditorProvider-preview (`tandemComments.preview`):
      рендер прозы `markdown-it` (`html: false`), подсветка открытых тредов,
      выделение в preview → Comment / Suggest edit → черновик в сайдбаре
      (маппинг rendered-текста в диапазон прозы), переходы из сайдбара,
      ссылки/картинки, live-обновление; +38 тестов (всего 309), `.vsix` 0.2.0
      собран и установлен.
- [ ] Ручная приёмка по `specs/003-preview/spec.md` §8.

### M4 — Паритет и полировка (`specs/004-parity/spec.md`, пишется перед стартом)

- Live re-anchoring по `ChangeSet`, mention-автодополнение, markdown +
  wikilinks в сайдбаре, copy/export, сортировки/таймстампы, цвета авторов,
  подтверждения, skill export, полировка UX.

### M5 — Упаковка, установка, приёмка, публикация

- [x] `vsce package` → `.vsix` (`tandem-comments-vscode-0.2.0.vsix`, 91.26 КБ,
      12 файлов), `.vscodeignore`; установка в локальный VS Code 1.150.0
      (`vjeka.tandem-comments-vscode@0.2.0`).
- [x] Публичные материалы: README (EN, по образцу upstream), CONTRIBUTING,
      CHANGELOG, LICENSE с атрибуцией upstream, THIRD_PARTY_NOTICES (Leon
      Pawelzik / @codemirror/state / markdown-it), `.vscode/launch.json` (F5).
- [x] Манифест: `repository`/`bugs`/`homepage`/`keywords`/`categories`;
      reserved-настройки M4 (`mentionNames`, `colorAuthorNames`,
      `copyIncludeQuote`, `authorColorOverrides`) убраны из публичного конфига.
- [x] GitHub Actions: `ci.yml` (push/PR — typecheck, tests, prod build) и
      `release.yml` (tag `v*` — tests, build, `vsce package`, build provenance
      attestation, draft release с `.vsix`), по образцу upstream `release.yml`.
- [x] Подготовка к Visual Studio Marketplace: publisher `vjeka` (создан
      пользователем), `media/icon.png` 128×128 (`icon` в манифесте), скрипт
      `vscode:prepublish`; ID расширения — `vjeka.tandem-comments-vscode`.
- [x] Переход на Trusted Publishing (OIDC): глобальные PAT в Azure DevOps
      сворачиваются (официальная рекомендация VS Code docs, декабрь 2026);
      policy `Release workflow` создана в publisher `vjeka` (GitHub Actions,
      `vjeka1/tandem-comments-vscode`, `release.yml`); `release.yml` публикует
      через `npx @vscode/vsce publish --oidc --packagePath …` без PAT.
- [x] Push в `github.com/vjeka1/tandem-comments-vscode` (`main` + тег `v0.2.0`):
      репозиторий создан и заполнен 2026-12-16; CI — success; release workflow —
      success (34 с); релиз `v0.2.0` опубликован с ассетом
      `tandem-comments-vscode-0.2.0.vsix` (97 168 байт) и attestation.
- [x] Marketplace: `v0.2.1` опубликован 2026-12-16 через Trusted Publishing
      (OIDC): тег `v0.2.1` → workflow → `Published vjeka.tandem-comments-vscode
      v0.2.1`; страница
      https://marketplace.visualstudio.com/items?itemName=vjeka.tandem-comments-vscode
      доступна, установка `code --install-extension vjeka.tandem-comments-vscode`
      работает; policy активирована первым использованием.
- [ ] Установить `.vsix` из GitHub Release, закрыть ручную приёмку M2/M3.

## 8. Тестирование

| Уровень | Инструмент | Что покрывает |
|---|---|---|
| Unit (ядро) | vitest | портированные upstream-тесты (формат, якоря, мутации, reanchor, настройки, экспорт, утилиты) |
| Unit (адаптеры) | vitest | `buildSidebarState`, `minimalEdit`, сериализация intents, конфиг→`CommentsSettings` |
| Build | `tsc --noEmit`, `esbuild`, `vsce package` | типы, бандл, манифест |
| Smoke (ручной) | VS Code на копии реального файла | команды, панель, подсветка, folding, undo, round-trip Obsidian |
| Безопасность | grep по `dist/` | отсутствие `fetch`/`http`/`child_process`/сети |

Правила: на каждый баг — регрессионный тест в подходящем слое. Реальные файлы
вольта не модифицируются тестами — только копии в temp.

## 9. Риски и меры

| Риск | Вероятность | Мера |
|---|---|---|
| Рассинхрон с несохранёнными правками / внешними агентами | средняя | все мутации через `WorkspaceEdit` по `doc.getText()`, очередь мутаций, повторное чтение после applyEdit, запрет прямой записи в файл |
| Смещения UTF-16 / CRLF / emoji | средняя | позиции VS Code и JS-строки — UTF-16; тесты на CRLF и не-BMP в M5; проверить `doc.eol` и сохранение |
| Отличия реанкоринга от Obsidian | средняя | M2: без live-записи якорей, только динамический резолв; M4: 1:1 порт через `ChangeSet` из `onDidChangeTextDocument`; round-trip тест |
| Большие файлы / 52 файла вольта | низкая | парсинг ленивый, кэш `createDocumentReader`, debounce, профилирование на реальном файле |
| Поломка JSON-блока пользователем/агентом | средняя | не мутировать при `doc.error`, показывать ошибку, не «чинить» молча |
| Расхождение upstream при обновлениях | низкая | зафиксирован commit; снапшот в `third_party/`; обновление только отдельной задачей |
| Конфликт имён/команд в VS Code | низкая | префикс `tandemComments.*`, id расширения `vjeka.tandem-comments-vscode` |
| CSP/санитайз webview | средняя | `html: false`, экранирование, локальный бандл, ссылки только http/https/mailto |
| Недоступность click-на-декорации | высокая (ограничение API) | переход к цитате из панели; hover-провайдер как опция M4 |

## 10. Журнал решений (ADR)

| # | Решение | Обоснование |
|---|---|---|
| D1 | Отдельный проект (репозиторий `tandem-comments-vscode`), не форк плагина | независимый цикл сборки под VS Code; upstream — источник ядра |
| D2 | Держим зависимость `@codemirror/state` в ядре | 1:1 перенос `store`/`reanchor`/`lost-anchors` без переписывания; пакет чистый, ~30 КБ в бандле |
| D3 | Панель — `WebviewViewProvider`, vanilla TS, без фреймворка | минимум зависимостей и CSP-рисков; UI простой |
| D4 | Мутации только через `WorkspaceEdit` по `TextDocument` | корректный undo, сохранение несохранённых правок, один источник истины |
| D5 | Настройки — `tandemComments.*` (VS Code configuration) | нативный UI настроек; автор-оверрайд — `tandemComments.authorName` |
| D6 | Подсветка — `TextEditorDecorationType`; клик по подсветке не поддерживается | ограничение API; навигация через панель |
| D7 | Блок скрываем только folding'ом (+ авто-фолд), без виртуального текста | нет надёжного API для замены текста в обычном редакторе |
| D8 | Формат заморожен на v0.6.1 | совместимость с Obsidian-плагином и существующим вольтом |
| D9 | Тесты: портируем upstream-тесты ядра; Obsidian/CM-view тесты не портируем | харнесс завязан на Obsidian/CodeMirror-view |
| D10 
| D11 | `detectOsUsername` и `skill-export` — сохраняем upstream-код с `require` (M1), адаптация в M4 | ядро 1:1; в Node extension host `require` доступен |
| D12 | M1 не включает Obsidian-специфичные `callout/table/widget-highlight`, `hidden-block`, `editor-extension`, `reading-view`, `sidebar`, `settings`, `main` | заменяются адаптерами VS Code в M2 |
| D13 | Folding блока без кастомного `collapsedText` (API в `@types/vscode` 1.150 отсутствует) | свёрнутая строка показывает `` ```tandem-comments ``; счётчик тредов — в заголовке панели |
| D14 | Preview с комментариями — собственный `CustomTextEditorProvider` (`tandemComments.preview`), а не встроенный Markdown Preview | встроенный preview принимает только сообщения своего протокола (`source === uri`), сторонние `previewScripts` не могут передать выделение в наш extension host (см. `003-preview` §2) |
| D15 | Маппинг выделения preview → проза: `visibleTextWithOffsets` + контекстная дизъюнкция + балансировка inline-маркеров; ограничения по таблицам/сноскам | переиспользует семантику upstream `visibleText`; ошибки маппинга показываются тостом, файл не меняется |

## 11. Приложение: карта модулей upstream

| Модуль upstream | Строк | Категория | Куда |
|---|---:|---|---|
| `types.ts` | 74 | core | `src/core/types.ts` (M1) |
| `store.ts` | 523 | core | `src/core/store.ts` (M1) |
| `reanchor.ts` | 196 | core | `src/core/reanchor.ts` (M1) |
| `lost-anchors.ts` | 84 | core | `src/core/lost-anchors.ts` (M1) |
| `pending-anchor-saves.ts` | 64 | core | `src/core/pending-anchor-saves.ts` (M1) |
| `timestamp.ts` | 59 | core | `src/core/timestamp.ts` (M1) |
| `author.ts` | 49 | core | `src/core/author.ts` (M1) |
| `author-color.ts` | 150 | core | `src/core/author-color.ts` (M1) |
| `mentions.ts` | 77 | core | `src/core/mentions.ts` (M1) |
| `markdown-text.ts` | 77 | core | `src/core/markdown-text.ts` (M1) |
| `export.ts` | 88 | core | `src/core/export.ts` (M1) |
| `settings-model.ts` | 197 | core | `src/core/settings-model.ts` (M1) |
| `sidebar-preferences.ts` | 59 | core | `src/core/sidebar-preferences.ts` (M1) |
| `skill-export.ts` | 167 | core (адаптация M4) | `src/core/skill-export.ts` (M1) |
| `callout-highlight.ts` | 153 | Obsidian view | не портируется |
| `table-highlight.ts` | 190 | Obsidian view | не портируется |
| `widget-highlight.ts` | 154 | Obsidian view | не портируется |
| `hidden-block.ts` | 94 | Obsidian view | заменяется folding (M2) |
| `editor-extension.ts` | 446 | Obsidian view | заменяется decorations + live reanchor (M2/M4) |
| `reading-view.ts` | 74 | Obsidian view | вне рамок |
| `main.ts` | 519 | Obsidian UI | заменяется адаптерами (M2) |
| `sidebar.ts` | 1027 | Obsidian UI | webview (M2) |
| `settings.ts` | 683 | Obsidian UI | `contributes.configuration` (M2/M4) |
| `confirm-action.ts` | 41 | Obsidian UI | `showWarningMessage` modal (M2) |
| `suggestion-editor.ts` | 19 | Obsidian UI | `WorkspaceEdit` (M2) |
| `mention-suggest.ts` | 184 | Obsidian UI | автодополнение webview (M4) |
| `sidebar-preferences.ts` | 59 | core | см. выше |

# 003 — M3: Preview с комментариями

| | |
|---|---|
| Статус | implemented (2026-12-15), ручная приёмка — §8 |
| Дата | 2026-12-15 |
| Родительская спека | `specs/000-master-spec.md` (§5 формат, §6 архитектура) |
| Зависимость | M2 (расширение MVP, `specs/002-extension-mvp/`) |
| Запрос пользователя | «А я могу в режиме preview мода оставлять комментарии? Давай это тоже реализуем» |

## 1. Цель

Дать возможность работать с комментариями в **отрендеренном** markdown-виде:
читать документ как в Preview, выделять фрагмент в отрендеренном тексте и
оставлять комментарий / предложение правки в том же формате `tandem-comments`,
видеть подсветку открытых тредов и переходить к ним из preview.

## 2. Почему собственный preview, а не встроенный Markdown Preview

Проверено по установленному VS Code 1.150.0 (код встроенного расширения
`markdown-language-features`):

- Встроенный preview принимает сообщения webview только своего протокола:
  `webview.onDidReceiveMessage` обрабатывает `cacheImageSizes`, `revealLine`,
  `didClick`, `openLink`, `showPreviewSecuritySelector`,
  `previewStyleLoadError` и только при `message.source === uri документа`.
  Произвольные сообщения от сторонних скриптов игнорируются.
- Точка расширения `contributes.markdown.previewScripts` позволяет лишь
  исполнить скрипт в webview preview (с nonce); собственного канала к нашему
  extension host у него нет. `contributes.markdown.markdownItPlugins` даёт
  только рендер-тайм хуки.
- `acquireVsCodeApi()` в webview принадлежит встроенному расширению; передать
  выделение пользователя в наш extension host через него нельзя.

Следовательно, интерактивные комментарии в **встроенном** preview (Cmd+Shift+V)
реализовать нельзя без хаков. Решение: собственный рендер-preview через
`CustomTextEditorProvider` (viewType `tandemComments.preview`, priority `option`,
открывается командой/иконкой в стороне от редактора) с полным контролем
протокола. Исходный текстовый редактор и встроенный preview не меняются.

## 3. Требования

| ID | Требование | Проверка |
|---|---|---|
| P1 | Команда `tandemComments.openPreview` («Open Preview with Comments») открывает `tandemComments.preview` для активного markdown-документа в колонке Beside (`vscode.openWith`); доступна в палитре, `editor/title` (иконка) и `editor/context` для markdown | регистрация в манифесте + mock-тест `openWith` |
| P2 | CustomTextEditorProvider рендерит **прозу** (без блока `tandem-comments`) через `markdown-it` (`html: false`, `linkify: false`): заголовки, списки, таблицы, код, цитаты, ссылки, изображения. Блок не попадает в HTML. Невалидный блок → баннер ошибки над текстом | unit-тесты `renderPreview`; controller-тест `html` |
| P3 | Открытые уникально разрешимые якоря подсвечены в preview цветом `highlightColor`/`highlightOpacity`; клик по подсветке открывает соответствующую карточку в сайдбаре (фокус + скролл) | unit `buildPreviewHighlights`; controller-тесты |
| P4 | Выделение текста в preview показывает плавающую панель «Comment» / «Suggest edit»; клик отправляет в extension host `{text, before, after}`; host отображает выделение на диапазон прозы (`mapSelectionToSource`) и создаёт существующий черновик в сайдбаре (comment или suggestion) | unit-тесты mapping; controller-тесты |
| P5 | Preview обновляется при изменении документа (debounce) и при смене настроек подсветки; после сохранения черновика/accept/decline в сайдбаре подсветка обновляется | controller-тесты + ручная приёмка |
| P6 | Ссылки: `http(s)://`, `mailto:` → `vscode.env.openExternal`; относительные `.md` → открыть документ в редакторе; `#якоря` игнорируются; `javascript:` и прочие схемы отклоняются. Изображения: относительные пути и абсолютные локальные пути → `webview.asWebviewUri`, `https:`/`data:` как есть, `http:` отбрасывается | unit `renderPreview` + controller-тесты `openLink` |
| P7 | Клик по цитате в сайдбаре: если для документа открыт видимый preview — прокрутить и подсветить якорь в preview (`reveal`), иначе — существующий переход в редактор | controller-тест |
| P8 | Ошибки маппинга (не найдено/неоднозначно/пусто/невалидный блок) показываются тостом в preview; документ не меняется | controller-тесты |
| P9 | Тесты: чистые unit-тесты (mapping, highlights, render) + интеграционные тесты контроллера/провайдера на моке `vscode` | `npm test` |

## 4. Маппинг выделения preview → исходный диапазон

Нормативно (`src/vscode/preview/mapping.ts`, чистый TS, тестируется без VS Code):

1. **`visibleTextWithOffsets(md)`** — та же последовательность преобразований,
   что у upstream `visibleText` (`src/core/markdown-text.ts`), но с картой
   смещений: `offsets[i]` — индекс в `md` для i-го видимого символа.
   Обязательный инвариант: `visibleTextWithOffsets(md).text === visibleText(md)`
   (проверяется тестами). Синтаксис: `[[a|b]]`→`b`, `[[a]]`→`a`,
   `![alt](url)`/`[label](url)`→`label`, `**x**`/`__x__`→`x`,
   `*x*`/`_x_`→`x`, `~~x~~`→`x`, `==x==`→`x`, `` `x` ``→`x`.
2. Нормализация whitespace: `withoutWhitespace` (из core) даёт
   `normText` + карту в видимые, затем в исходные смещения.
3. `needle = withoutWhitespace(selection.text).text`; пусто → `empty`.
4. Все вхождения `needle` в `normText` (включая перекрывающиеся).
   - 0 → `not-found`;
   - 1 → диапазон `[offsets[k], offsets[k + needle.length - 1] + 1)`;
   - несколько → скоринг контекста: для каждого кандидата длина совпадения
     суффикса `withoutWhitespace(selection.before)` с текстом до кандидата +
     длина совпадения префикса `withoutWhitespace(selection.after)` с текстом
     после. Побеждает единственный максимум > 0; иначе `ambiguous`.
5. **Балансировка inline-маркеров:** если в сыром срезе `prose.slice(start,end)`
   нечётное число вхождений маркера (`**`, `__`, `~~`, `==`, `` ` ``, `*`, `_` —
   в этом порядке), диапазон расширяется: влево, если непосредственно слева
   стоит этот маркер, иначе вправо, если непосредственно справа. Так выделение
   внутри `**bold**` даёт якорь `**bold**`, а не разорванный срез.
6. Результат — смещения в **прозе** (UTF-16); host делает
   `makeAnchor(prose, start, end)` и создаёт черновик существующим механизмом
   (`startDraft`).

Ограничения (документируются, не блокируют M3): выделение, пересекающее
границы ячеек таблицы (разделители `|` и строка `|---|` не входят в видимый
текст) или сноски `[^1]`, может не отобразиться (`not-found`/`ambiguous` —
пользователь получает тост). Выделение внутри одной ячейки/абзаца работает.

## 5. Архитектура

### 5.1 Новые модули

| Файл | Назначение |
|---|---|
| `src/vscode/preview/types.ts` | `PreviewSelection`, `PreviewHighlight`, `PreviewUpdate`, типы сообщений |
| `src/vscode/preview/mapping.ts` | `visibleTextWithOffsets`, `mapSelectionToSource`, `buildPreviewHighlights` |
| `src/vscode/preview/render.ts` | `renderPreview(markdown, {toImageUrl})` на `markdown-it` |
| `src/vscode/preview/provider.ts` | `PreviewEditorProvider` (`CustomTextEditorProvider`), реестр панелей, обновления/рассылка `reveal` |
| `src/webview/preview.ts` | клиент preview: рендер HTML, подсветка (обёртка текстовых диапазонов), выделение → floating toolbar, клики, тосты |
| `src/webview/preview.css` | тема preview по CSS-переменным VS Code |

Новые зависимости: runtime `markdown-it` (^15), dev `@types/markdown-it`.
Сборка: `esbuild.mjs` добавляет `dist/preview.js` (IIFE, browser) и
`dist/preview.css` (копия).

### 5.2 Манифест

- `contributes.customEditors`: `{ "viewType": "tandemComments.preview", "displayName": "Tandem Comments Preview", "selector": [{ "filenamePattern": "*.md" }], "priority": "option" }`.
- Команда `tandemComments.openPreview` («Open Preview with Comments»).
- `menus.editor/title`: иконка `$(open-preview)` для `resourceLangId == markdown`.
- `menus.editor/context`: пункт «Open Preview with Comments» для markdown.
- `menus.commandPalette`: команда доступна при `editorLangId == markdown`.

### 5.3 Протокол preview ↔ extension host

Host → preview (`webview.postMessage`):
- `{ type: "update", state: PreviewUpdate }`,
  `PreviewUpdate = { html, error?, highlights: {commentId, needle}[], highlightColor, fileName }`;
- `{ type: "reveal", id }` — прокрутить/мигнуть подсветкой;
- `{ type: "notice", level: "info"|"error", text }` — тост.

Preview → host:
- `{ type: "ready" }` → provider отправляет `update`;
- `{ type: "addComment" | "suggestEdit", selection: {text, before, after} }`;
- `{ type: "revealThread", id }` → фокус карточки в сайдбаре;
- `{ type: "openLink", href }` → открытие ссылки (P6).

HTML preview-панели: CSP `default-src 'none'; style-src ${cspSource}; img-src ${cspSource} data: https:; script-src 'nonce-…'`,
локальные ресурсы из `dist/`; `localResourceRoots` — `dist`, папки
workspace и папка документа (для локальных изображений).

### 5.4 Изменения существующих модулей

- `SidebarState`: опциональное `focusId?: string`; `buildSidebarState`
  прокидывает его; webview сайдбара прокручивает карточку с
  `data-comment-id === focusId` в зону видимости и подсвечивает рамкой.
- `controller.ts`: `previews: PreviewEditorProvider`; реализация `PreviewHost`
  (`getPreviewUpdate`, `handlePreviewMessage`); команда `openPreview`;
  `focusSidebarThread(id)`; `reveal(id)` при видимом preview для документа
  отправляет `reveal` в preview вместо показа исходного редактора; при
  изменении настроек — обновление открытых preview.
- Регистрация провайдера: `window.registerCustomEditorProvider(viewType, provider, { webviewOptions: { retainContextWhenHidden: true }, supportsMultipleEditorsPerDocument: false })`.

## 6. Тесты

Unit (vitest, без VS Code):
- `tests/preview-mapping.test.ts`:
  - `visibleTextWithOffsets` совпадает с core `visibleText` и корректно
    отображает каждый символ (`md[offsets[i]] === text[i]`) на наборе
    конструкций (bold, italic, links, wikilinks, code, ~~, ==, image);
  - `mapSelectionToSource`: обычный абзац; выделение внутри `**bold**` с
    балансировкой маркеров; заголовок `## Title`; ссылка `[label](url)`;
    элемент списка; inline-code; дубликат с контекстом before/after
    (выбирает правильный); дубликат без контекста → `ambiguous`;
    отсутствующий текст → `not-found`; пустое выделение → `empty`;
    многострочный текст с переносами; экранированные символы.
- `tests/preview-render.test.ts`: `html: false` экранирует `<script>`;
  ссылки/списки/таблицы/код рендерятся; `javascript:`-ссылка не становится
  `<a href>`; `toImageUrl` вызывается для относительных и https-картинок,
  `null` убирает `src`; блок `tandem-comments` не попадает в HTML (рендер
  получает только `prose` — проверяется в controller-тесте).
- `tests/preview-highlights.test.ts`: порядок по позиции в документе; только
  `open` + `resolved` без `ambiguous`; `note`/`orphaned`/`resolved`/принятая
  история — пропускаются; `needle` нормализован (`visibleText` +
  `withoutWhitespace`); пустой `exact` пропускается.

Интеграция (мок `vscode`, `tests/preview-controller.test.ts`):
- активация: зарегистрирован custom editor provider и команда `openPreview`;
- `openPreview` вызывает `vscode.openWith(uri, "tandemComments.preview", Beside)`;
- `resolveCustomTextEditor`: HTML содержит CSP, nonce, `preview.js`/`preview.css`;
  на `ready` приходит `update`: `html` содержит прозу и не содержит JSON блока,
  `highlights` — `needle` открытых тредов, цвет подсветки из настроек;
- `addComment` / `suggestEdit` с выделением → создаётся черновик в сайдбаре с
  `quote` из исходного текста; при ошибке маппинга — тост `notice` с `error`,
  черновик не создаётся;
- `revealThread` → в состоянии сайдбара `focusId`;
- `openLink`: https → `env.openExternal`; относительный `.md` → открытие
  документа; `javascript:`/`file:` → отклоняется;
- изменение документа → debounce → новый `update` в preview;
- `reveal(id)` при видимом preview для документа → сообщение `reveal` в
  панель, исходный редактор не открывается (`showTextDocument` не вызван).

Ручная приёмка — §8.

## 7. Задачи M3

| ID | Задача | Статус |
|---|---|---|
| P1 | Спека `003-preview`, обновить мастер-спеку (милстоуны) и трекер | [ ] |
| P2 | Зависимости `markdown-it` (+types), `esbuild.mjs`: `dist/preview.js/css` | [ ] |
| P3 | `preview/types.ts`, `preview/mapping.ts` + unit-тесты | [ ] |
| P4 | `preview/render.ts` + unit-тесты | [ ] |
| P5 | `buildPreviewHighlights` + unit-тесты | [ ] |
| P6 | `preview/provider.ts` (CustomTextEditorProvider, панели, обновления) | [ ] |
| P7 | `controller.ts`: PreviewHost, команда `openPreview`, reveal, focusId, настройки | [ ] |
| P8 | `webview/preview.ts` + `preview.css`: highlights, selection toolbar, ссылки, тосты, reveal | [ ] |
| P9 | Манифест: customEditors, команда, меню | [ ] |
| P10 | Мок `vscode` (custom editors, env, ViewColumn) + `preview-controller.test.ts` | [ ] |
| P11 | Сборка, тесты, typecheck, `.vsix`, установка | [ ] |
| P12 | Обновить спеку/трекер/журнал, коммит; ручная приёмка | [ ] |

## 8. Ручная приёмка (чек-лист)

- [ ] `Cmd+Shift+P` → «Tandem Comments: Open Preview with Comments» открывает
      отрендеренный preview в соседней колонке; в заголовке вкладки — «Tandem
      Comments Preview».
- [ ] Прозы видна без блока `tandem-comments`; заголовки/списки/таблицы/код
      читаемы; картинки с относительными путями отображаются.
- [ ] Открытые треды подсвечены; клик по подсветке открывает сайдбар и
      прокручивает к карточке (рамка-фокус).
- [ ] Выделить фразу в preview → появилась панель «Comment» / «Suggest edit» →
      «Comment» → сайдбар открывается с черновиком и цитатой из исходника →
      Save → в файле появился комментарий, подсветка в preview обновилась.
- [ ] Выделение внутри `**жирного**` / ссылки / заголовка → якорь корректен
      (без разорванных маркеров), комментарий виден в редакторе.
- [ ] «Suggest edit» из preview → черновик suggestion → Accept в сайдбаре →
      проза в preview и редакторе обновилась.
- [ ] Клик по цитате в сайдбаре при открытом preview прокручивает preview к
      подсветке (редактор не переключается).
- [ ] Клик по внешней ссылке открывает браузер; `javascript:`-ссылка
      безвредна; клик по изображению/ссылке не уводит webview.
- [ ] Правки в редакторе (в т.ч. из Claude Code) обновляют preview.
- [ ] Файл с битым JSON: preview показывает прозу + баннер ошибки; добавление
      из preview отклоняется с тостом.
- [ ] Тема светлая/тёмная: preview читаем в обеих.


## 9. Статус реализации (2026-12-15)

Реализовано (P1–P11, P12 — коммит и документация; ручная приёмка §8 ожидает пользователя):

- Новые модули: `src/vscode/preview/{types,mapping,render,provider}.ts`,
  `src/webview/preview.ts`, `src/webview/preview.css`.
- Изменены: `src/vscode/controller.ts` (PreviewHost, `openPreview`, `focusId`,
  `reveal` через preview, ссылки, обновление настроек),
  `src/vscode/sidebar/state.ts` (`focusId`), `src/webview/main.ts` + `main.css`
  (фокус карточки `data-comment-id`), `esbuild.mjs` (`dist/preview.js/css`),
  `package.json` (`contributes.customEditors`, команда `openPreview` с иконкой,
  `editor/title`, `editor/context`, `commandPalette`,
  `onCustomEditor:tandemComments.preview`), `vitest.config.mts` (без изменений),
  мок `vscode` (`customEditorProviders`, `ViewColumn`, `env`, `openTextDocument`).
- Зависимости: runtime `markdown-it@15.1.0` (+ dev `@types/markdown-it`);
  в extension-бандл входит `markdown-it` (extension.js 84 → 193 КБ).
- Тесты: **26 файлов / 309 тестов** (+38 к M2):
  `preview-mapping` 15, `preview-render` 4, `preview-highlights` 4,
  `preview-controller` 15 (интеграция с моком `vscode`).
- Сборка: `dist/extension.js` 193 КБ, `dist/preview.js` 3.95 КБ,
  `dist/preview.css` 5.89 КБ, `dist/webview.js` 8.51 КБ; `.vsix` — 85.99 КБ,
  12 файлов; prod-бандлы без `fetch`/`child_process`/`eval`.
- Установлено: `evgenii.tandem-comments-vscode@0.2.0`.
- Команда: `Tandem Comments: Open Preview with Comments` (палитра, иконка
  `$(open-preview)` в editor/title, контекстное меню редактора).

Отклонения от спеки:

1. Поле `PreviewHighlight.commentId` вместо `id` (чтобы не путать с DOM-id);
   протокол обновлён в §5.3.
2. `markdown-it` бандлится в `dist/extension.js` (не отдельный модуль) —
   +109 КБ к бандлу; приемлемо.
3. `PreviewUpdate.highlights` считается на extension host; поиск и обёртка
   текста в DOM — в `preview.js` (нормализованный последовательный поиск).
4. Relative image/links разрешаются относительно папки документа; `http:`
   изображения и неизвестные схемы отбрасываются/блокируются; `file:` в
   ссылках блокируется.
5. Reveal из сайдбара идёт в preview только если панель **видима**
   (`panel.visible`); иначе прежний переход в текстовый редактор.
6. Ограничения маппинга из §4 (таблицы между ячейками, сноски) остаются;
   при ошибке — тост в preview, черновик не создаётся.

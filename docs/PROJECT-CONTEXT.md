# Tandem Comments for VS Code — контекст проекта, путь, деплой и доработка

| | |
|---|---|
| Дата | 2026-12-16 |
| Статус | `v0.2.1` опубликован в VS Code Marketplace и GitHub Releases |
| Репозиторий | https://github.com/vjeka1/tandem-comments-vscode (public, `main`) |
| Marketplace | https://marketplace.visualstudio.com/items?itemName=vjeka.tandem-comments-vscode |
| Publisher | `vjeka` (ID расширения `vjeka.tandem-comments-vscode`) |
| Локально | `~/nl-vds/tandem-comments-vscode` |

Этот документ — «карта памяти» проекта: что и зачем сделано, где что лежит,
как выпускать релизы и как дорабатывать. Для ИИ-агентов и для себя в будущем.

---

## 1. Что это

Расширение VS Code для цитатно-привязанных комментариев и предложений правок в
Markdown. Комментарии живут в fenced-блоке ```` ```tandem-comments ```` в конце
файла; формат **1:1** совпадает с плагином
[obsidian-tandem-comments](https://github.com/leonpawelzik/obsidian-tandem-comments)
v0.6.1 (MIT, Leon Pawelzik). Один и тот же файл читается/правится и в Obsidian,
и в VS Code, и AI-ассистентами без плагинов (Claude Code, Codex).

Исходная задача пользователя: комментировать научные заметки в Obsidian, но
работать с ними же в VS Code (и через агентов) — без потери тредов и без
сторонних непроверенных расширений из Marketplace.

## 2. Где всё лежит

| Что | Где |
|---|---|
| Локальный репозиторий | `~/nl-vds/tandem-comments-vscode` (git, remote `origin` = `git@github.com:vjeka1/tandem-comments-vscode.git`) |
| GitHub | https://github.com/vjeka1/tandem-comments-vscode (ветка `main`, public) |
| Marketplace item | https://marketplace.visualstudio.com/items?itemName=vjeka.tandem-comments-vscode |
| Marketplace manage hub | https://marketplace.visualstudio.com/manage/publishers/vjeka/extensions/tandem-comments-vscode/hub |
| GitHub Releases | https://github.com/vjeka1/tandem-comments-vscode/releases (`v0.2.0`, `v0.2.1`) |
| Trusted Publishing | Marketplace manage → publisher `vjeka` → **Trusted Publishing** → политика `Release workflow` (repo owner `vjeka1`, repo `tandem-comments-vscode`, workflow `release.yml`, environment пусто) |
| Установлено в локальный VS Code | `vjeka.tandem-comments-vscode@0.2.1` |
| CLI VS Code (macOS) | `/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code` (симлинка `code` в PATH нет) |

Мастер-спека: `specs/000-master-spec.md`. Трекер и журнал: `specs/tasks.md`.
Правила работы для агентов: `AGENTS.md`.

## 3. Путь: что сделано и в каком порядке

| Этап | Коммиты | Итог | Проверка |
|---|---|---|---|
| **M0** спеки и каркас | `06078f2` → | `specs/000-master-spec.md`, `001-core-port`, `002-extension-mvp`, `tasks.md`, `AGENTS.md`, `package.json`, `tsconfig`, `vitest`, снапшот upstream в `third_party/` (read-only, commit `2301956`, v0.6.1, MIT) | ревью |
| **M1** ядро | `ea7a388` | 14 модулей upstream → `src/core/` **побайтово как в upstream**; 16 test-файлов → `tests/` (импорты на `../src/core/`) | `npm test`: 16 файлов / **231 тест**; typecheck 0 |
| **M2** расширение MVP | `129e237`, `46f357c` | Адаптеры `src/vscode/*`, sidebar-webview `src/webview/main.ts+main.css`, команды/меню/настройки в манифесте, manifest `engines.vscode ^1.100.0`, сборка `esbuild.mjs`, `.vsix` 38 КБ; `vscode`-мок для тестов | **+40 тестов → 271**; 22 файла; установлено `evgenii.tandem-comments-vscode@0.1.0` |
| **M3** preview с комментариями | `b78392a` | Собственный `CustomTextEditorProvider` (`tandemComments.preview`): `src/vscode/preview/{types,mapping,render,provider}.ts`, `src/webview/preview.ts+preview.css`, `markdown-it` (html:false), маппинг rendered-выделения в диапазон прозы (`visibleTextWithOffsets` + контекст + балансировка маркеров), подсветка тредов, `focusId` в сайдбаре, команда `openPreview`, меню | **+38 тестов → 309**; 26 файлов; `.vsix` 0.2.0 |
| **Публикация GitHub** | `b88a747`, `07a0c49`, `8b5ef51` | README (EN), CONTRIBUTING, CHANGELOG, LICENSE (MIT + атрибуция upstream), THIRD_PARTY_NOTICES, `.vscode/launch.json`, `ci.yml`, `release.yml` (tag `v*` → tests/build/`vsce package`/attestation/draft release), иконка `media/icon.png`, `publisher = vjeka1` (позже исправлен на `vjeka`), CI+release прошли, релиз `v0.2.0` опубликован | GitHub Actions success; GitHub repo public |
| **Санитаризация** | `2867fad`, `f574a75` | Убраны личные пути (`/Users/evgenii`, `~/Dissertation`) из текущих файлов и **из истории** (`filter-branch --tree-filter` по 8 старым коммитам); `LICENSE` приведён к каноническому MIT (GitHub определяет MIT); тег `v0.2.0` пересоздан, релиз пересобран; зеркало с GitHub проверено — 0 совпадений | скан всех коммитов; CI success |
| **Перенос на Trusted Publishing** | `3655d61` | Глобальные PAT в Azure DevOps сворачиваются (рекомендация VS Code docs, декабрь 2026) → `release.yml` публикует `npx @vscode/vsce publish --oidc --packagePath …` (без PAT, `id-token: write`), версия `0.2.1`, запись в CHANGELOG | локально `vsce publish --help`: `--oidc` есть |
| **Marketplace** | `0ac6a38` + тег `v0.2.1` | Пользователь создал publisher **`vjeka`** и политику Trusted Publishing `Release workflow`; после исправления `publisher` в `package.json` на `vjeka` тег `v0.2.1` → workflow success (30 с): `Published vjeka.tandem-comments-vscode v0.2.1`; draft release `v0.2.1` опубликован | Marketplace API: `vjeka/tandem-comments-vscode 0.2.1`; item page HTTP 200 (индексация ~2–3 мин); установка из UI VS Code подтверждена пользователем |

Важные уроки (грабли, на которые уже наступали):

1. **AADSTS50020 / «Microsoft Services» / `c44b4083-…`.** Возникает при попытке
   зайти на `dev.azure.com` / `portal.azure.com` с личным Microsoft-аккаунтом,
   которого нет в тенанте. Для Marketplace это **не нужно**: PAT-путь отменён,
   вход нужен только на `https://marketplace.visualstudio.com/manage`, а
   публикация идёт через OIDC из GitHub Actions. Если аккаунт всё равно
   зацикливается — помогает свежий личный аккаунт с адресом `@outlook.com`
   (не Gmail/mail.ru-алиас), заведённый в инкогнито.
2. **`The requested publisher doesn't exist` (404) при OIDC-обмене.** Значит
   `publisher` в `package.json` не совпадает с реально созданным publisher'ом в
   Marketplace. Создан был `vjeka`, а в манифесте стоял `vjeka1` → исправлено,
   тег пересоздан. Проверка: `https://marketplace.visualstudio.com/publishers/<id>`
   (существующий отдаёт 301, несуществующий — 404 HTML).
3. **Политика Trusted Publishing «Inactive»** — это нормально до первого
   успешного использования; окно активации 48 часов (у нас — до 18.12.2026
   9:03). Активируется первым успешным OIDC-обменом. Для приватного репо
   политику нужно использовать в течение 48 ч после создания; у нас public.
4. **Индексация Marketplace** занимает от ~2 до 15 минут: gallery API может уже
   отдавать расширение, а публичная item-страница/`code --install-extension` —
   ещё 404. Просто подождать.
5. **`vsce login`/PAT больше не нужны** — не заводить `VSCE_PAT`. Глобальные
   PAT в Azure DevOps retired (Dec 2026).
6. **Секреты в репо.** Историю уже чистили; при добавлении документации не
   тащить локальные абсолютные пути, личные email, скриншоты с токенами.

## 4. Архитектура (кратко)

```
src/core/        ← upstream 1:1 (14 модулей): types, store, reanchor, lost-anchors,
                   pending-anchor-saves, timestamp, author, author-color, mentions,
                   markdown-text, export, settings-model, sidebar-preferences, skill-export
src/vscode/      ← адаптеры VS Code
  extension.ts        activate/deactivate
  controller.ts       оркестрация: активный док, черновики, интенты, команды, PreviewHost, focusId
  document-service.ts parse → mutate → serialize → один WorkspaceEdit (очередь мутаций)
  minimal-edit.ts     минимальный диапазон правки (UTF-16, не рвёт суррогатные пары)
  decorations.ts      подсветка открытых resolved-якорей (TextEditorDecorationType)
  folding.ts          FoldingRangeProvider + авто-фолд блока (editor.fold, selectionLines)
  settings.ts         SettingsStore: tandemComments.* → CommentsSettings, автор
  config-model.ts     CONFIG_KEYS, parseExtensionSettings (pure)
  messages.ts         тексты ошибок suggestion
  sidebar/state.ts    buildSidebarState (pure, тестируется)
  sidebar/provider.ts WebviewViewProvider + CSP + протокол
  preview/types.ts    протокол preview
  preview/mapping.ts  visibleTextWithOffsets, mapSelectionToSource, buildPreviewHighlights (pure)
  preview/render.ts   renderPreview на markdown-it (html:false, image rewrite)
  preview/provider.ts PreviewEditorProvider (CustomTextEditorProvider, панели, debounce)
src/webview/
  main.ts, main.css       сайдбар
  preview.ts, preview.css рендер-preview (highlights, selection toolbar, ссылки, тосты)
tests/           26 файлов / 309 тестов; vscode-мок: tests/helpers/vscode-mock.ts,
                 fake-document.ts; controller.test.ts, preview-controller.test.ts
specs/           SDD-доки на русском (000 мастер, 001 core, 002 M2 + acceptance-checklist, 003 preview, tasks)
third_party/obsidian-tandem-comments/  read-only снапшот upstream v0.6.1
media/           activity.svg, icon.png/svg
esbuild.mjs      dist/extension.js (cjs, node18, external vscode), dist/webview.js,
                 dist/preview.js (iife), копии css
```

Поток данных:

```
TextDocument.getText() → parseDocument(raw) → ParsedDoc {prose, comments, trailing}
  → resolveAll(prose, comments) → ResolvedComment[]
  → buildSidebarState() → postMessage → webview
  → webview intent / команда → DocumentService.mutate(parse→mutate→serialize→minimalEdit)
  → WorkspaceEdit → applyEdit (один undo) → onDidChangeTextDocument → декорации/сайдбар/preview
```

Preview: `CustomTextEditorProvider` (`tandemComments.preview`, priority `option`)
рендерит **прозу** (без блока `tandem-comments`) через `markdown-it`
(`html:false`, `linkify:false`), шлёт webview `update`, подсветки ищутся в
DOM последовательно по `needle` (`withoutWhitespace(visibleText(exact))`).
Выделение в preview → `{text, before, after}` → `mapSelectionToSource(prose, …)`
→ `makeAnchor` → существующий черновик в сайдбаре. Встроенный Markdown Preview
(Cmd+Shift+V) не годится: его webview принимает только сообщения своего
протокола (`markdown-language-features`), сторонние `previewScripts` не могут
передать выделение в наш extension host (проверено по коду VS Code 1.150.0,
см. `specs/003-preview` §2, ADR D14).

Ключевые инварианты (полный список — `AGENTS.md`):

- Формат `tandem-comments` v0.6.1 **заморожен**: `SCHEMA_HINT_LINES`,
  сериализация, схема JSON, `resolveAnchor`, `makeAnchor` — не менять.
- `src/core/**` — копия upstream; правятся только import-пути. Любое изменение
  логики ядра = отдельный ADR + правка спеки. `third_party/**` — read-only.
- `src/core` не импортирует `vscode`/`obsidian`/DOM; в рантайме только
  `@codemirror/state` (и `require("fs"/"os"/"path")` в `skill-export.ts`).
- Никакой сети/телеметрии/шеллов: нет `fetch`/`http`/`child_process`/`eval`.
- Запись в markdown — только `WorkspaceEdit` по живому `TextDocument`; невалидный
  блок (`doc.error`) не мутируется.
- `src/webview/**` — браузерный бандл без Node-модулей; CSP + nonce; ссылки
  `javascript:`/`file:` блокируются, `http:`-картинки отбрасываются.

## 5. Как дорабатывать

### Команды

```bash
cd ~/nl-vds/tandem-comments-vscode
npm ci
npm test            # vitest: 26 файлов / 309 тестов
npm run typecheck   # tsc --noEmit
npm run build       # dev-бандлы (dist/, с sourcemap)
npm run build:prod  # минифицированные бандлы (extension ~193 КБ, webview ~8.5 КБ, preview ~4 КБ)
npm run package     # typecheck + prod build + tandem-comments-vscode-<version>.vsix
```

- Проверить вживую: открыть папку в VS Code → `F5` (`.vscode/launch.json`,
  Extension Development Host), или собрать `.vsix` и
  `"/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code" --install-extension <file>.vsix --force`,
  затем `Developer: Reload Window`.
- Перед коммитом — аудит бандлов:
  ```bash
  grep -noE "fetch\(|child_process|eval\(|new Function" dist/extension.js dist/webview.js dist/preview.js
  ```
  (должно быть пусто).
- Ручные чек-листы (ещё не закрыты): `specs/002-extension-mvp/acceptance-checklist.md`
  и `specs/003-preview/spec.md` §8. Тестировать на **копиях** файлов вольта, не
  на оригиналах.

### SDD-процесс

1. Прочитать `AGENTS.md`, `specs/000-master-spec.md`, `specs/tasks.md`.
2. Взять задачу из `specs/tasks.md` (статус `[ ]` → `[~]`), при новой фиче —
   сначала написать спеку `specs/00N-…/spec.md` (как делали для 003-preview).
3. Реализовать + тесты (vitest; для адаптеров — через `tests/helpers/vscode-mock.ts`).
4. Обновить статус задачи и строку в «Журнале» `specs/tasks.md`; решения — в ADR
   (`specs/000-master-spec.md` §10).
5. Коммит (сообщения вида `M4: …`, `Docs: …`), пуш в `main`.

### Куда добавлять код

- **Команда:** обработчик в `src/vscode/controller.ts`, регистрация в
  `controller.register()`, вклад в `package.json` → `contributes.commands`
  (+ `menus`, при необходимости `keybindings`), тест через `state.commands.get(id)`.
- **Настройка:** `package.json` → `contributes.configuration.properties` +
  ключ в `CONFIG_KEYS` (`config-model.ts`); валидация/дефолты — в
  `parseCommentsSettings` (core) или `parseExtensionSettings`; тест в
  `tests/config-model.test.ts`.
- **UI сайдбара:** `src/webview/main.ts` (+ `main.css`), протокол — в
  `controller.handleMessage` (валидация интентов) и `sidebar/state.ts`
  (чистая проекция `buildSidebarState`, тесты `tests/sidebar-state.test.ts`).
- **Preview:** `src/vscode/preview/{mapping,render,provider}.ts`,
  `src/webview/preview.{ts,css}`, протокол `preview/types.ts`; чистые функции —
  в `mapping.ts`/`render.ts` с unit-тестами (`tests/preview-*.test.ts`).
- **Работа с документом:** только через `DocumentService.mutate` /
  `applySuggestion`; никаких `fs.writeFile` по `.md`.

### Что дальше по роадмапу

- **M4 — паритет с Obsidian** (спека `specs/004-parity/spec.md` ещё не
  написана; задачи T4.0–T4.9 в `specs/tasks.md`):
  live re-anchoring на `onDidChangeTextDocument` → `ChangeSet` →
  `mapAnchors`/`lost-anchors`; `@mention`-автодополнение; markdown-рендер
  текста тредов в сайдбаре; `[[wikilinks]]`; copy thread/copy markdown;
  цвета авторов; `skill-export` под VS Code; полировка UX (hover и т.п.).
- **M2/M3** — закрыть ручные приёмки (см. выше).
- **Marketplace-полировка (опционально):** скриншоты/демо в README (PNG, не
  SVG; внешние картинки только https), `pricing: "Free"`, `sponsor`,
  verified publisher (нужен домен ≥ 6 мес и расширение ≥ 6 мес).

### Известные ограничения (актуально на 0.2.1)

- Встроенный Markdown Preview (Cmd+Shift+V) не поддерживает комментарии — только
  наш `Tandem Comments: Open Preview with Comments`.
- Live re-anchoring ещё не портирован: якорь ищется по цитате при чтении; если в
  VS Code отредактировать сам цитируемый текст, тред станет orphaned до
  re-anchor (в Obsidian при наборе якорь следует за текстом).
- Выделение в preview, пересекающее границы ячеек таблицы или сноски `[^1]`,
  может не смаппиться — будет тост, файл не изменится.
- Текст тредов в сайдбаре пока plain text (`white-space: pre-wrap`), без
  markdown-рендера и wikilinks.
- `authorName` — application scope (device-local), без workspace override.
- Не портированы: mentions-автодополнение, copy thread, цвета авторов,
  skill-export под VS Code, hover.

## 6. Как деплоить (релиз)

Релиз — это тег `vX.Y.Z`: GitHub Actions делает всё сам (тесты, сборка,
публикация в Marketplace по OIDC, attestation, draft GitHub Release).

```bash
cd ~/nl-vds/tandem-comments-vscode
# 1) версия и changelog
#    package.json: "version": "0.2.2"  (semver, без -pre-release тегов)
#    CHANGELOG.md: секция "## 0.2.2 — YYYY-MM-DD"
git add -A && git commit -m "Release 0.2.2: …"
git push origin main
# 2) тег и пуш
git tag -a v0.2.2 -m "tandem-comments-vscode 0.2.2"
git push origin v0.2.2
# 3) дождаться workflow (Release VS Code extension) — success
gh run list -R vjeka1/tandem-comments-vscode --limit 3
# 4) проверить и опубликовать draft release
gh release view v0.2.2 -R vjeka1/tandem-comments-vscode
gh release edit v0.2.2 -R vjeka1/tandem-comments-vscode --draft=false --latest
```

Что делает `.github/workflows/release.yml` на тег `v*`:

1. Node 22, `npm ci`, `npm run typecheck`, `npm test`, `npm run build:prod`.
2. `npx --yes @vscode/vsce package --no-dependencies` → `.vsix`.
3. `actions/attest-build-provenance@v2` (attestation для `.vsix`).
4. `npx --yes @vscode/vsce publish --oidc --packagePath tandem-comments-vscode-*.vsix`
   — OIDC-обмен с Marketplace по политике Trusted Publishing; **никаких PAT и
   секретов**.
5. `gh release create "$tag" --draft --generate-notes tandem-comments-vscode-*.vsix`.

Пост-проверки после тега:

- Marketplace индексируется 2–15 минут: `curl -I "https://marketplace.visualstudio.com/items?itemName=vjeka.tandem-comments-vscode"`
  (сначала 404, потом 200). Gallery API обычно отвечает раньше:
  `POST https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery`
  или просто `https://marketplace.visualstudio.com/items?itemName=vjeka.tandem-comments-vscode`.
- Установка из Store:
  `"/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code" --install-extension vjeka.tandem-comments-vscode`
  (обновление: `--force` или кнопка Update в Extensions).
- CI на `main`: workflow `ci.yml` (typecheck, tests, build) — на каждый push/PR.

Требования и предусловия:

- `publisher` в `package.json` = **`vjeka`** (ID publisher'а в Marketplace;
  менять нельзя; ID расширения — `vjeka.tandem-comments-vscode`).
- Политика Trusted Publishing `Release workflow` должна существовать у
  publisher `vjeka` с полями: Repository owner `vjeka1`, Repository
  `tandem-comments-vscode`, Workflow `release.yml`, Environment пусто. Если
  переименовать `release.yml` — обновить политику. Workflow обязан иметь
  `permissions: id-token: write` (есть в `release.yml`).
- `version` в `package.json` должна быть новой (Marketplace не принимает
  повторную публикацию той же версии): при ошибке `already exists` поднять
  версию и выпустить новый тег.
- README/CHANGELOG для Marketplace: внешние картинки только https и не SVG
  (исключение — доверенные хосты вроде `img.shields.io`); иконка — PNG ≥128×128
  (`icon` в манифесте); `repository` в `package.json` обязателен для ссылок.
- Если Workflow упал:
  - `Marketplace OIDC token exchange failed with 404 … publisher doesn't exist`
    → не совпадает `publisher` в `package.json` с publisher'ом в Marketplace
    (или policy под другим publisher'ом).
  - Ошибка авторизации/policy → проверить поля policy (owner/repo/workflow/env)
    и `id-token: write`.
  - `Version … already exists` → поднять версию.

Ручной (аварийный) путь без тега:

```bash
npm run package                       # соберёт tandem-comments-vscode-<version>.vsix
# установить локально:
"/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code" \
  --install-extension tandem-comments-vscode-<version>.vsix --force
```

Альтернатива для Marketplace без CI (не рекомендуется, PAT-путь сворачивается):
`npx @vscode/vsce publish --oidc` из GitHub Actions / вручную через Manage UI
(«Add extension» и загрузить `.vsix`).

Откат/удаление: Marketplace manage → publisher `vjeka` → extension → **More
Actions → Unpublish** или удалить конкретную версию; в git — `git revert` +
новый тег (старые теги/релизы не двигаем без необходимости).

## 7. Учётки и доступы

| Что | Значение |
|---|---|
| GitHub-аккаунт | `vjeka1` (GitHub name Evgeny), SSH-ключ `~/.ssh/id_ed25519` авторизован; `gh` CLI залогинен (`gh auth status` → `vjeka1`, scopes repo/gist/read:org/admin:public_key) |
| Git-автор в репо | `Evgeny <vjeka1@users.noreply.github.com>` (repo-local `git config`, чтобы коммиты линковались с GitHub) |
| Marketplace publisher | **`vjeka`** (создан вручную в manage UI; ID неизменяем). Вход в manage — тем Microsoft-аккаунтом, которым создан publisher |
| Trusted Publishing | политика `Release workflow` у publisher `vjeka` (GitHub Actions OIDC; PAT не нужен, `VSCE_PAT` не заводить) |
| Локальный VS Code | 1.150.0, расширение установлено как `vjeka.tandem-comments-vscode@0.2.1` |

Заметка про Microsoft-аккаунт: если вход в `marketplace.visualstudio.com/manage`
даёт `AADSTS50020` / «Microsoft Services» / Azure Portal (`c44b4083-…`) —
использовать инкогнито и свежий личный аккаунт `@outlook.com`; **не** ходить
на `dev.azure.com`/`portal.azure.com` (это старый PAT-путь, он больше не нужен).

## 8. Где что читать (навигация)

- `README.md` — публичное описание (EN): фичи, установка, команды, настройки,
  совместимость, ограничения.
- `AGENTS.md` — правила для ИИ-агентов: SDD-цикл, инварианты, карта репо, стиль.
- `CONTRIBUTING.md` — как контрибьютить.
- `CHANGELOG.md` — история версий (`0.2.0`, `0.2.1`).
- `specs/000-master-spec.md` — мастер-спека: цели, границы, контракт формата,
  архитектура, маппинг Obsidian→VS Code, милстоуны, тесты, риски, ADR D1–D15.
- `specs/001-core-port/spec.md` — перенос ядра (M1).
- `specs/002-extension-mvp/spec.md` + `acceptance-checklist.md` — MVP (M2) и
  ручной чек-лист.
- `specs/003-preview/spec.md` — preview с комментариями (M3), §8 — чек-лист.
- `specs/tasks.md` — единый трекер и журнал выполнения (там же хронология).
- `third_party/obsidian-tandem-comments/` — снапшот upstream v0.6.1 (read-only;
  формат-источник истины; тесты upstream 231 шт. портированы в `tests/`).
- `docs/PROJECT-CONTEXT.md` — этот файл.

## 9. Быстрый старт для нового агента

```bash
cd ~/nl-vds/tandem-comments-vscode
git status && git log --oneline -5
cat AGENTS.md
sed -n 1,80p specs/tasks.md     # что в работе / что дальше
npm ci && npm test && npm run typecheck
gh run list -R vjeka1/tandem-comments-vscode --limit 3
```

Дальше:
- Если в `specs/tasks.md` есть `[~]`/`[ ]` задачи — брать следующую по M4 или
  закрывать ручные приёмки M2/M3 (нужен пользователь для UI-проверки).
- Новую фичу начинать со спеки в `specs/00N-…/spec.md`, затем код + тесты,
  затем запись в журнал и коммит/пуш.
- Не менять формат `tandem-comments` v0.6.1 и `src/core` без ADR.
- Для релиза — см. §6 (бамп версии → тег `vX.Y.Z` → workflow → опубликовать
  draft release).

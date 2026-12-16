# AGENTS.md — правила для ИИ-агентов

Проект: расширение VS Code для комментариев Tandem Comments (формат Obsidian
`tandem-comments` v0.6.1). Работаем по **spec-driven development**.

## Порядок работы

1. Прочитай `specs/000-master-spec.md` (§4 ограничения, §5 формат, §6 архитектура)
   и `docs/PROJECT-CONTEXT.md` (как всё устроено, как деплоить).
2. Найди текущий милстоун в `specs/tasks.md` и его спеку в `specs/NNN-*/spec.md`.
3. Перед реализацией убедись, что спека милстоуна в статусе `approved`; если
   `draft` — сначала уточни/закрой открытые вопросы вместе с пользователем.
4. Бери задачи строго по одной (по ID из спеки). Статус: `[ ]` → `[~]` при
   старте, `[x]` только после проверки из колонки «Проверка».
5. После задачи: обнови `specs/tasks.md` (статус + строка в «Журнале» с датой
   и результатом проверки). Если решение меняет архитектуру/формат — добавь
   запись в ADR-таблицу мастер-спеки (§10) и обнови затронутые спеки.
6. Коммит — после завершённого и проверенного милстоуна (или логичной задачи):
   `M1: перенос ядра + тесты`, `M2: sidebar webview` и т. п. Не коммить
   незавершённые задачи в `main`.

## Незыблемые инварианты

- **Формат v0.6.1 заморожен.** Не менять `SCHEMA_HINT_LINES`, правила
  сериализации, схему JSON, алгоритм `resolveAnchor`, `makeAnchor`.
  Источник истины — `src/core/store.ts`, `src/core/reanchor.ts`,
  `third_party/obsidian-tandem-comments/`.
- `src/core/**` — копия upstream 1:1; правятся только import-пути. Любое
  изменение логики ядра = отдельное решение в ADR + правка спеки M1 (§6).
  Не рефакторить, не переименовывать, не «улучшать» ядро.
- `third_party/obsidian-tandem-comments/**` — **read-only**.
- `src/core` не импортирует `vscode`, `obsidian`, `@codemirror/view`, DOM-API.
  В рантайме доступен только `@codemirror/state` (и Node `fs`/`os`/`path` в
  `skill-export.ts`).
- **Никакой сети/телеметрии/шеллов** в расширении: запрещены `fetch`, `http(s)`,
  `net`, `child_process`, `eval`. Webview — только локальный бандл + CSP,
  `markdown-it` с `html: false`.
- **Запись в markdown-файлы** — только через `WorkspaceEdit` по живому
  `TextDocument` (`DocumentService.mutateDocument`), не через `fs.writeFile`.
  Невалидный блок (`doc.error`) не мутируем.
- `src/webview/**` не импортирует Node-модули и `vscode`; только `postMessage`.
- Реальные файлы вольта пользователя (вне репозитория) не модифицировать:
  только копии в temp.
- Секреты, токены, содержимое файлов никуда не отправлять.

## Проверки перед закрытием задачи

```bash
npm test            # vitest: ядро + адаптерные unit-тесты
npm run typecheck   # tsc --noEmit
npm run build       # (M2+) esbuild: extension + webview
```

Плюс для M2+:
```bash
grep -rnE "fetch\(|https?://|child_process|eval\(" src dist | grep -v "\.map"   # должно быть пусто (кроме комментариев/ссылок в UI)
```

Ручная приёмка (M2+) — по чек-листу в `specs/002-extension-mvp/spec.md` §6
на **копии** реального файла из вольта. Результат — в «Журнал».

## Карта репозитория

| Путь | Что там |
|---|---|
| `.github/workflows/` | CI (`ci.yml`) и релиз по тегу `v*` (`release.yml` → draft release с `.vsix`; публикация в Marketplace при секрете `VSCE_PAT`) |
| `specs/000-master-spec.md` | мастер-спека: цели, границы, формат, архитектура, ADR |
| `specs/tasks.md` | единый трекер задач + журнал |
| `docs/PROJECT-CONTEXT.md` | контекст проекта: путь, архитектура, деплой (Marketplace/OIDC), доработка, доступы |
| `specs/001-core-port/` | M1: ядро |
| `specs/002-extension-mvp/` | M2: расширение MVP (draft) |
| `src/core/` | портированное ядро (M1) |
| `src/vscode/`, `src/webview/` | адаптеры и UI (M2) |
| `tests/` | vitest-тесты |
| `third_party/obsidian-tandem-comments/` | снапшот upstream v0.6.1, read-only |

## Стиль кода

- TypeScript strict; `noEmit`; сборка esbuild (CJS, target node/ES2021).
- Ядро — стиль upstream без изменений. Новый код — короткие модули, чистые
  функции там, где возможно (тестируемость без VS Code), без новых runtime-
  зависимостей без записи в ADR.
- UI webview: vanilla TS, CSS на переменных темы VS Code, без фреймворков.
- Сообщения пользователю — по-английски (как в VS Code/upstream); спеки и
  журнал — по-русски.

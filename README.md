# Tandem Comments for VS Code

Расширение VS Code для цитатно-привязанных комментариев и предложений правок в
формате [obsidian-tandem-comments](https://github.com/leonpawelzik/obsidian-tandem-comments)
v0.6.1 (MIT). Один и тот же markdown-файл можно открывать в Obsidian и в VS Code:
треды, якоря и предложения правок хранятся в блоке ```` ```tandem-comments ````
в конце файла и читаются обоими редакторами.

## Статус

| Этап | Статус |
|---|---|
| M0 — спеки и каркас | done |
| M1 — ядро (`src/core`, 231 тест) | done |
| M2 — расширение MVP | реализовано, `.vsix` установлен; идёт ручная приёмка (`specs/002-extension-mvp/acceptance-checklist.md`) |
| M3 — preview с комментариями (`003-preview`) | реализовано, `.vsix` 0.2.0 установлен; идёт ручная приёмка (§8 спеки) |
| M4 — паритет с Obsidian | запланировано |
| M5 — упаковка `.vsix` и приёмка | запланировано |

## Документация (spec-driven)

- `specs/000-master-spec.md` — мастер-спека: цели, формат, архитектура, ADR.
- `specs/001-core-port/spec.md` — M1: перенос ядра.
- `specs/002-extension-mvp/spec.md` — M2: расширение VS Code MVP.
- `specs/003-preview/spec.md` — M3: preview с комментариями.
- `specs/tasks.md` — трекер задач и журнал.
- `AGENTS.md` — правила работы для ИИ-агентов.

## Разработка

```bash
npm install
npm test          # vitest
npm run typecheck # tsc --noEmit
```

Сборка: `npm run build` / `npm run build:prod`; упаковка `.vsix` — `npm run package`.

## Безопасность

Расширение не делает сетевых запросов, не собирает телеметрию и не запускает
внешние процессы. Вся сборка локальная; `third_party/` — read-only снапшот
upstream.


## Лицензия

MIT (см. `LICENSE`, `THIRD_PARTY_NOTICES.md`).

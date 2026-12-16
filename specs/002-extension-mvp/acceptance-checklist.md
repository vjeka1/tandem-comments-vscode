# M2 — чек-лист ручной приёмки

Расширение установлено: `vjeka1.tandem-comments-vscode@0.2.0`
(команда установки: `/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code --install-extension tandem-comments-vscode-0.2.0.vsix --force`).

**Важно:** проверяем на **копии** файла из вольта (например,
`cp "<vault>/<note>.md" /tmp/tc-smoke/`), не на оригинале. После любых правок в VS Code файл можно открыть в Obsidian и
проверить, что треды на месте.

## Подготовка

- [ ] Перезагрузить окно VS Code (`Cmd+Shift+P` → `Developer: Reload Window`).
- [ ] Открыть папку `/tmp/tc-smoke/` с копией файла, содержащего блок
      `tandem-comments` (подойдёт любой файл с блоком `tandem-comments`).
- [ ] В Activity Bar появилась иконка Tandem Comments (пузырь комментария).
- [ ] Открыть панель Comments: видны треды активного файла, в заголовке
      имя файла и счётчики `N open · M resolved`.
- [ ] Проверить `Developer: Show Logs…` → Extension Host: нет ошибок
      `tandem-comments-vscode`.

## S1 — Просмотр файла

- [ ] Открытые разрешимые цитаты подсвечены цветом `tandemComments.highlightColor`.
- [ ] Блок `tandem-comments` в конце файла свёрнут (авто-фолд).
      Стрелка gutter'а разворачивает/сворачивает его вручную.
- [ ] Клик по цитате в карточке → редактор открывает файл и выделяет фрагмент.

## S2 — Добавить комментарий к выделению

- [ ] Выделить фрагмент текста → правый клик: видны «Add Comment» и «Suggest Edit».
- [ ] `Cmd+Alt+M` (или «Tandem Comments: Add Comment») открывает панель с
      черновиком: цитата + поле текста.
- [ ] Ввести текст → Save (или Enter) → в файле появился JSON-блок с новой
      записью (`anchor.exact`, `prefix`, `suffix`, `pos`, `status: open`,
      `thread[0]`), цитата подсвечена.
- [ ] Отменить (Cancel) → ничего не записалось.

## S3 — Комментарий к заметке

- [ ] Без выделения «Add Comment» (или кнопка «+ Note comment») открывает
      черновик «Comment on note»; после Save появляется запись с
      `"anchor": {"exact": "", "scope": "note"}` и она не подсвечивается.
- [ ] Команда «Add Comment to Note» в палитре работает так же.

## S4 — Ответ, правка, удаление, резолв

- [ ] В карточке: ответ (Enter или Cmd/Ctrl+Enter по настройке
      `submitShortcut`; Shift+Enter — перенос строки) → запись в `thread`.
- [ ] Edit у записи → правка текста, Save → текст изменился, автор и ts прежние.
- [ ] Delete у ответа → удаляется только ответ; Delete у первого ответа
      обычного комментария удаляет тред (с подтверждением).
- [ ] Resolve: при `resolveBehavior = remove` (дефолт) — подтверждение и
      удаление записи; при `keep` — `status: resolved`, в панели появляется
      переключатель Show resolved и кнопка Reopen.
- [ ] «Tandem Comments: Remove Resolved Threads from File» чистит resolved-записи.

## S5 — Suggest edit + Accept/Decline

- [ ] Выделить прозу → «Suggest Edit» → черновик: Replacement (обязательно) +
      Comment (опционально) → Save → в блоке появился `suggestion`.
- [ ] В карточке видны «Suggested edit», исходная цитата → замена, Accept/Decline.
- [ ] Accept: проза заменена, запись удалена (или `result: accepted` при keep),
      **один** Cmd+Z отменяет и прозу, и изменения блока.
- [ ] Decline: проза не тронута, запись удалена (или `result: declined` при keep).
- [ ] Если цитата встречается дважды / потеряна — Accept недоступен, есть
      бейдж ambiguous/orphaned и кнопка «Re-anchor to selection».

## S6 — Orphaned

- [ ] Взять файл, где цитата не находится (или отредактировать цитату в тексте) →
      карточка с бейджем orphaned.
- [ ] Выделить новый фрагмент в редакторе → «Re-anchor to selection» →
      якорь обновился, подсветка появилась.
- [ ] Команда «Re-anchor Comment to Selection» из палитры: QuickPick тредов →
      re-anchor.

## S7 — Навигация и фокус

- [ ] Переключение между двумя `.md`-файлами переключает содержимое панели.
- [ ] Клик в webview не сбрасывает панель на «No file».

## S8 — Экспорт

- [ ] «Export Review Threads of Active File» → рядом с файлом создаётся
      `<имя> – Comments.md` (или в `exportFolder`), внутри `# Comments: <имя>`,
      секции Open/Resolved/Orphaned; повторный экспорт перезаписывает файл.

## S9 — Ошибки

- [ ] Файл с битым JSON в блоке: в панели баннер `Comment block is invalid: …`,
      команды/интенты показывают предупреждение, файл не меняется.
- [ ] Файл без блока: панель показывает пустое состояние; добавление
      комментария создаёт блок в конце файла (с 3 строками `// Schema`, если
      `schemaHint = true`).
- [ ] Выделение, заходящее в блок комментариев: команда отказывает с
      сообщением «Only prose can be commented or suggested…».

## Round-trip с Obsidian

- [ ] Файл, изменённый в VS Code (добавлен комментарий/ответ/принято
      предложение), открыть в Obsidian с плагином v0.6.1 → треды видны,
      ошибок блока нет.
- [ ] Наоборот: изменить комментарий в Obsidian → открыть в VS Code →
      изменения видны в панели.

## Настройки

- [ ] `tandemComments.highlightColor` / `highlightOpacity` меняют подсветку
      без перезапуска.
- [ ] `tandemComments.autoFoldBlock = false` → блок не сворачивается сам.
- [ ] `tandemComments.authorName` → новые записи подписываются этим именем
      (пусто = имя пользователя ОС).
- [ ] `tandemComments.schemaHint = false` → новые блоки без строк `// Schema`.

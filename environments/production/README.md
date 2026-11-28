# Production template / Шаблон продакшена

Этот каталог содержит production mapping и рабочий пример правил для Wiren Board.

1. Для общей модели используйте `config.example.js`.
2. Для Wiren Board скопируйте `wb-rules/config.example.cjs` в `wb-rules/config.cjs`.
3. Заполните `REPLACE_*` по актуальному inventory оборудования.
4. Скопируйте `wb-rules/main.cjs`, `rules/*.cjs` и `config.cjs` в `/etc/wb-rules`.
5. Перезапустите `wb-rules` и выполните чек-лист из `contract/acceptance-checklist.md`.

`config.cjs` игнорируется Git и используется только локально после заполнения карты оборудования.

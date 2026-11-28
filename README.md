# Wiren Board Smart House Automation

Ознакомительный инженерный проект по автоматизации вентиляции и отопления на контроллере Wiren Board: отдельная тестовая среда, production mapping и технические критерии приёмки.

[English version](README.en.md) · [Технические требования](contract/requirements.md) · [Полевой runbook](docs/field-runbook.md) · [Чек-лист приёмки](contract/acceptance-checklist.md) · [Архитектура](docs/architecture.md)

## Исходные условия проекта

Ниже зафиксирована исходная постановка: какие помещения есть на объекте, какие датчики и исполнительные модули используются и что именно должна делать автоматика.

| Помещение / зона | Датчик | Исполнительные устройства | Условие работы |
|---|---|---|---|
| Спальня 1 | `WB-MSW v.4`, CO₂ | Клапан канала 1 на `WB-MR6CU v.2` + общий вентилятор спален на `WB-MR3LV/I` | При превышении CO₂ открыть канал и включить 1-ю скорость |
| Спальня 2 | `WB-MSW v.4`, CO₂ | Клапан канала 2 на `WB-MR6CU v.2` + общий вентилятор спален | Второй активный канал переводит вентилятор на 2-ю скорость |
| Спальня 3 | `WB-MSW v.4`, CO₂ | Клапан канала 3 на `WB-MR6CU v.2` + общий вентилятор спален | Третий активный канал переводит вентилятор на 3-ю скорость |
| Санузел 1 | `WB-MSW v.4`, влажность | Клапан канала 1 на втором `WB-MR6CU v.2` + общий вентилятор санузлов на `WB-MR3LV/I` | Влажность включает канал и 1-ю/2-ю скорость по числу активных санузлов |
| Санузел 2 | `WB-MSW v.4`, влажность | Клапан канала 2 на втором `WB-MR6CU v.2` + общий вентилятор санузлов | Работает по той же логике, что и санузел 1 |
| Гостиная | `WB-MSW v.4`, CO₂ | Отдельный вентилятор на третьем `WB-MR3LV/I` | CO₂ выше порога включает вентилятор; клапанов и переключения скорости нет |
| Отопительные зоны | Температура из тех же `WB-MSW v.4` | Сервоприводы через `WBIO-DO-R1G-16` | Температура зоны управляет соответствующей группой сервоприводов |

Всего в исходной схеме: 6 универсальных датчиков `WB-MSW v.4`, 3 релейных модуля `WB-MR3LV/I` для вентиляторов, 2 модуля `WB-MR6CU v.2` для управления клапанами и 1 модуль `WBIO-DO-R1G-16` для отопительных контуров.

Это и есть начальные условия, от которых строится конфигурация. В репозитории указаны роли и каналы, а конкретные instance ID оборудования заполняются на объекте в локальном production-файле.

## Что требуется получить

1. Реализовать правила `wb-rules` для Wiren Board и привязать входы/выходы через конфигурацию.
2. Проверить работу правил в эмуляторе без физического контроллера.
3. Для каждой комнаты проверить включение, удержание состояния в зоне гистерезиса и выключение.
4. Проверить взаимную блокировку пар `open/close` каждого клапана.
5. Проверить, что несколько активных спален или санузлов выбирают правильную скорость общего вентилятора.
6. Проверить отопительные зоны по температуре и направлению реле.
7. Подготовить production-пакет, который можно установить в `/etc/wb-rules` после сверки карты оборудования.

## Как это связано с Wiren Board

Production-часть находится в [`environments/production/wb-rules`](environments/production/wb-rules):

- `config.example.cjs` — карта помещений, датчиков и исполнительных каналов;
- `rules/ventilation.cjs` — правила CO₂/влажности, клапаны и скорости вентиляторов;
- `rules/heating.cjs` — температура, гистерезис и сервоприводы отопления;
- `main.cjs` — загрузчик для `wb-rules`.

Правила используют стандартный интерфейс Wiren Board: `dev[device][control]`, `defineRule`, `whenChanged` и MQTT-каналы вида `/devices/<device>/controls/<control>`. Перед установкой `config.example.cjs` копируется в локальный `config.cjs`, после чего в нём заменяются только `REPLACE_*` значения на фактическую карту объекта.

## Что здесь показано

- вентиляция спален: CO₂ → клапаны + трёхскоростной вентилятор;
- вентиляция санузлов: влажность → клапаны + двухскоростной вентилятор;
- вентиляция общей комнаты: CO₂ → один вентилятор;
- отопление зон: средняя температура → реле;
- гистерезис, защита от дребезга, игнорирование некорректных показаний;
- взаимная блокировка `open/close` у двухвыходного клапана;
- проверка конфликтов hardware mappings;
- тестовый симулятор и отдельный production-пакет для `wb-rules`.

## Быстрый старт

Требуется Node.js 20+.

```bash
npm ci
npm test
npm run demo -- all
```

Отдельные сценарии:

```bash
npm run demo -- bedrooms
npm run demo -- bathrooms
npm run demo -- living
npm run demo -- heating
npm run demo -- interactive
```

`interactive` позволяет вручную переключать сценарии и смотреть команды на виртуальные выходы. Никакое физическое оборудование и MQTT для этого не нужны.

Для запуска в контейнере:

```bash
docker compose run --rm test
docker compose run --rm test npm run demo -- all
```

## Как читать проект

```text
src/core/                  правила вентиляции, отопления и hysteresis
src/config/                проверка конфигурации и коллизий
src/runtime/               сборка контроллеров с test output adapter
environments/test/         фиктивная конфигурация для CI и демо
environments/production/   безопасный шаблон mapping для продакшена
contract/                  requirements и acceptance checklist
test/                      исполняемые сценарии приёмки
scripts/demo.js            CLI для ручной демонстрации
```

Поток данных выглядит так:

```text
датчик → threshold + hysteresis → состояние группы → выходы клапана/вентилятора/реле
```

## Test и production

В `environments/test/config.js` лежат только фиктивные имена. Тесты используют `MemoryOutput`, который запоминает команды и позволяет проверять их в CI.

В `environments/production/config.example.js` лежит пример общей модели. Для Wiren Board используется [`wb-rules/config.example.cjs`](environments/production/wb-rules/config.example.cjs): его копируют в `config.cjs`, заполняют по актуальной карте оборудования и не коммитят.

Пример безопасного процесса:

1. Создать локальный production-конфиг:

   ```bash
   cp environments/production/wb-rules/config.example.cjs environments/production/wb-rules/config.cjs
   ```

2. Заполнить `REPLACE_*` по фактическому MQTT inventory и проверить `node --check`.
3. Прогнать `npm test` и `npm run demo -- all`.
4. На стенде проверить mapping и направления реле.
5. Скопировать пакет на Wiren Board:

   ```bash
   scp environments/production/wb-rules/config.cjs wb@<wiren-board>:/tmp/config.cjs
   scp environments/production/wb-rules/main.cjs wb@<wiren-board>:/tmp/main.js
   scp environments/production/wb-rules/rules/ventilation.cjs environments/production/wb-rules/rules/heating.cjs wb@<wiren-board>:/tmp/
   ssh wb@<wiren-board> 'sudo install -d /etc/wb-rules/rules && sudo install -m 0644 /tmp/config.cjs /etc/wb-rules/config.cjs && sudo install -m 0644 /tmp/main.js /etc/wb-rules/main.js && sudo install -m 0644 /tmp/ventilation.cjs /tmp/heating.cjs /etc/wb-rules/rules/ && sudo systemctl restart wb-rules'
   ```

6. Проверить статус и логи:

   ```bash
   ssh wb@<wiren-board> 'systemctl --no-pager status wb-rules; journalctl -u wb-rules -n 100 --no-pager'
   ```

7. Выполнить сценарии из [полевого runbook](docs/field-runbook.md) и отметить результат в [чек-листе](contract/acceptance-checklist.md).

Лицензия: MIT.

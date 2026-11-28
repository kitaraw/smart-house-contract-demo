# Architecture / Архитектура

```mermaid
flowchart LR
  Sensors[CO2 / humidity / temperature] --> Rules[Domain controllers]
  Config[Test config or production mapping] --> Rules
  Rules --> Safety[Validation + hysteresis + interlock]
  Safety --> TestOutput[MemoryOutput in test]
  Safety --> WB[Wiren Board wb-rules / MQTT]
  TestOutput --> Tests[Node test runner + CI]
```

## Layers

- `src/core` — правила предметной области, не знают о MQTT и о конкретных устройствах.
- `src/config` — проверка thresholds и коллизий выходов.
- `src/runtime` — сборка контроллеров с адаптером выходов.
- `environments/test` — фиктивная карта оборудования для CI и демонстрации.
- `environments/production` — шаблон карты реального объекта; локальный файл игнорируется Git.
- `environments/production/wb-rules` — production-слой для Wiren Board: `dev`, `defineRule`, `whenChanged`, MQTT controls.
- `contract` — технические требования и проверяемые критерии приёмки.

Главное решение — разделить правило и wiring. Поэтому одну и ту же бизнес-логику можно прогнать на ноутбуке через `MemoryOutput`, а затем подключить к адаптеру Wiren Board после отдельной проверки hardware mapping.

## Field deployment

На контроллере Wiren Board пакет разворачивается в `/etc/wb-rules`:

```text
/etc/wb-rules/
├── main.js
├── config.cjs
└── rules/
    ├── ventilation.cjs
    └── heating.cjs
```

`config.cjs` содержит конкретные device IDs объекта. Правила читают значения через `dev[device][control]`, подписываются через `defineRule`/`whenChanged` и записывают команды обратно в controls. После копирования пакета выполняется `systemctl restart wb-rules`, затем — ручной прозвон реле, клапанов и отопительных контуров.

## Safety decisions

1. Hysteresis prevents relay and fan chattering near a threshold.
2. Invalid readings are ignored and do not create a new active state.
3. A hold valve always receives the opposite direction as `false` before the requested direction is enabled.
4. Output collisions fail configuration validation before a run.

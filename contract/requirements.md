# Technical requirements demo / Демонстрация технических требований

Это компактная техническая постановка для ознакомительного проекта: она показывает логику автоматизации, состав работ и критерии приёмки.

## RU

### Цель

Автоматизировать вентиляцию и отопление по показаниям датчиков, сохранив предсказуемое поведение при переходе между тестовой средой и продакшеном.

### Начальные условия объекта

- 6 универсальных датчиков `WB-MSW v.4`: по одному в трёх спальнях, двух санузлах и гостиной;
- 3 релейных модуля `WB-MR3LV/I`: общий трёхскоростной вентилятор спален, общий двухскоростной вентилятор санузлов и отдельный вентилятор гостиной;
- 2 модуля `WB-MR6CU v.2`: управление пятью вентиляционными клапанами, по два выхода `open/close` на клапан;
- 1 модуль `WBIO-DO-R1G-16`: управление сервоприводами отопительных групп;
- контроллер Wiren Board с `wb-rules` и MQTT-интерфейсом устройств.

Начальные привязки помещений:

| Зона | Вход | Выход | Логика |
|---|---|---|---|
| Спальни 1–3 | `WB-MSW v.4.CO2` | 3 клапана + `WB-MR3LV/I` на 3 скорости | число активных датчиков определяет скорость 1–3 |
| Санузлы 1–2 | `WB-MSW v.4.Humidity` | 2 клапана + `WB-MR3LV/I` на 2 скорости | число активных датчиков определяет скорость 1–2 |
| Гостиная | `WB-MSW v.4.CO2` | `WB-MR3LV/I`, один выход | включить/выключить вентилятор |
| Отопительные зоны | `WB-MSW v.4.Temperature` | `WBIO-DO-R1G-16` | включить/выключить группу сервоприводов по температуре |

### Функциональные требования

1. В спальнях CO₂ выше верхнего порога открывает соответствующий канал и включает скорость вентилятора по количеству активных каналов.
2. В санузлах влажность управляет каналом и двухскоростным вентилятором.
3. В общей комнате CO₂ управляет одним вентилятором.
4. Отопление работает по средней температуре доступных датчиков зоны.
5. Для всех аналоговых сигналов используется гистерезис: отдельные пороги включения и выключения.
6. Неверное или нечисловое показание не должно ломать контроллер и не должно самопроизвольно включать оборудование.
7. Клапан с двумя выходами должен иметь взаимную блокировку: `open` и `close` не включаются одновременно.
8. Каждая привязка к реальному устройству задаётся конфигурацией, а не захардкожена в правилах.

### Нефункциональные требования

- тестовая конфигурация не содержит реальных device/control ID;
- production-конфигурация хранится отдельно и не коммитится;
- правила должны запускаться локально без физического оборудования;
- критичные выходы валидируются на дублирование;
- запуск должен быть повторяемым из чистого checkout;
- изменения проходят автоматические тесты в CI.

### Формат проекта

В репозитории показаны доменные правила, симулятор выходов и production mapping template. Такой формат позволяет разобраться в логике, запустить сценарии локально и затем адаптировать пример под конкретную систему.

Рабочий слой для Wiren Board находится в `environments/production/wb-rules`: он использует `dev`, `defineRule` и MQTT controls, а конфигурация отделена от правил.

## EN

### Goal

Automate ventilation and heating from sensor readings while keeping behavior predictable across test and production environments.

### Initial site conditions

- 6 universal `WB-MSW v.4` sensors: three bedrooms, two bathrooms, and a living room;
- 3 `WB-MR3LV/I` relay modules: shared three-speed bedroom fan, shared two-speed bathroom fan, and a dedicated living-room fan;
- 2 `WB-MR6CU v.2` modules: five ventilation valves with two `open/close` outputs per valve;
- 1 `WBIO-DO-R1G-16` module for heating servo drives;
- a Wiren Board controller running `wb-rules` with the MQTT device interface.

Room mapping:

| Zone | Input | Output | Logic |
|---|---|---|---|
| Bedrooms 1–3 | `WB-MSW v.4.CO2` | 3 valves + 3-speed `WB-MR3LV/I` fan | active sensor count selects speed 1–3 |
| Bathrooms 1–2 | `WB-MSW v.4.Humidity` | 2 valves + 2-speed `WB-MR3LV/I` fan | active sensor count selects speed 1–2 |
| Living room | `WB-MSW v.4.CO2` | single-output `WB-MR3LV/I` fan | switch the fan on/off |
| Heating zones | `WB-MSW v.4.Temperature` | `WBIO-DO-R1G-16` | switch the matching servo group by temperature |

### Functional requirements

1. Bedroom CO₂ opens the matching channel and selects fan speed by the number of active channels.
2. Bathroom humidity controls the matching channel and a two-speed fan.
3. Living-room CO₂ controls one fan.
4. Heating uses the average of available zone temperatures.
5. Every analog signal uses hysteresis with separate on/off thresholds.
6. Invalid sensor data must not crash the controller or turn equipment on unexpectedly.
7. Two-output valves must be interlocked: `open` and `close` cannot be active together.
8. Hardware mappings belong to configuration, not to business rules.

### Non-functional requirements

- test configuration contains no real device/control IDs;
- production configuration is separate and ignored by Git;
- rules run locally without physical hardware;
- critical outputs are checked for collisions;
- a clean checkout can be tested reproducibly;
- CI runs the automated tests.

The repository is an educational technical example with runnable scenarios and a production-oriented configuration template.

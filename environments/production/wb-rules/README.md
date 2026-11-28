# Wiren Board production package

Это рабочий слой для `wb-rules`, а не абстрактный Node.js пример.

## Состав

- `config.example.cjs` — начальная карта помещений и модулей `WB-MSW v.4`, `WB-MR3LV/I`, `WB-MR6CU v.2`, `WBIO-DO-R1G-16`;
- `rules/ventilation.cjs` — CO₂/влажность, клапаны и ступени вентиляторов;
- `rules/heating.cjs` — температура и сервоприводы отопительных зон;
- `main.cjs` — загрузчик обоих наборов правил.

## Установка на контроллер

На подготовленном Wiren Board:

```bash
mkdir -p /etc/wb-rules/rules
cp config.cjs /etc/wb-rules/config.cjs
cp main.cjs /etc/wb-rules/main.js
cp rules/*.cjs /etc/wb-rules/rules/
systemctl restart wb-rules
```

Перед этим `config.cjs` нужно создать из `config.example.cjs` и заменить все `REPLACE_*` значения на реальные device IDs из MQTT inventory.

Проверка доступности входов:

```bash
mosquitto_sub -t '/devices/+/controls/+' -v
```

После установки нужно пройти `contract/acceptance-checklist.md`: сначала проверить клапаны и скорости вентиляторов, затем отопительные реле и восстановление после перезапуска.

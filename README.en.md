# Wiren Board Smart House Automation

A house with three bedrooms, two bathrooms and a living room. Ventilation responds to CO₂ and humidity; heating responds to temperature. Run the house model on your computer, change sensor readings and see which valves, fans and relays switch on.

[Русская версия](README.md) · [Technical requirements](contract/requirements.md) · [Field runbook](docs/field-runbook.md) · [Acceptance checklist](contract/acceptance-checklist.md) · [Architecture](docs/architecture.md)

## Initial project conditions

The starting brief defines the rooms, hardware roles, and expected behavior below.

| Room / zone | Sensor | Actuators | Expected behavior |
|---|---|---|---|
| Bedroom 1 | `WB-MSW v.4`, CO₂ | Channel 1 valve on `WB-MR6CU v.2` + shared bedroom fan on `WB-MR3LV/I` | High CO₂ opens the channel and selects speed 1 |
| Bedroom 2 | `WB-MSW v.4`, CO₂ | Channel 2 valve + shared bedroom fan | A second active channel selects speed 2 |
| Bedroom 3 | `WB-MSW v.4`, CO₂ | Channel 3 valve + shared bedroom fan | A third active channel selects speed 3 |
| Bathroom 1 | `WB-MSW v.4`, humidity | Channel 1 valve on the second `WB-MR6CU v.2` + shared bathroom fan | Humidity selects speed 1 or 2 by active channel count |
| Bathroom 2 | `WB-MSW v.4`, humidity | Channel 2 valve + shared bathroom fan | Same behavior as bathroom 1 |
| Living room | `WB-MSW v.4`, CO₂ | Dedicated fan on the third `WB-MR3LV/I` | CO₂ controls one fan without valves or speed switching |
| Heating zones | Temperature from the same `WB-MSW v.4` sensors | Servo drives through `WBIO-DO-R1G-16` | Zone temperature controls the matching servo group |

The initial hardware set is six `WB-MSW v.4` universal sensors, three `WB-MR3LV/I` relay modules for fans, two `WB-MR6CU v.2` modules for valves, and one `WBIO-DO-R1G-16` module for heating actuators.

That means **six sensors, five air valves and three fans**. One bedroom requesting air selects speed 1; two select speed 2; three select speed 3. Bathrooms follow the same rule with two speeds. The living room has no valve. The production template defines four heating zones: the bedrooms and living room. Exact fan models and actuator counts per heating zone are not specified by the brief.

For example, bedroom 1 becomes stuffy: its valve opens and the shared fan starts at speed 1. Bedroom 2 also needs fresh air: its valve opens and speed 2 is selected. Once bedroom 1 clears, its valve closes and the fan returns to speed 1 for bedroom 2.

| Reading | Switch on | Switch off |
|---|---|---|
| Bedroom/living CO₂ | ≥1000 ppm | ≤600 ppm |
| Bathroom humidity | ≥80% | ≤60% |
| Heating temperature | ≤20.5 °C | ≥21.5 °C |

Between these limits, the previous state is retained. This is hysteresis: it avoids repeated switching near a single threshold.

## Wiren Board implementation

The deployable `wb-rules` example is in [`environments/production/wb-rules`](environments/production/wb-rules): the configuration template, ventilation rules, heating rules, and entry point. It uses the standard Wiren Board `dev`, `defineRule`, `whenChanged`, and MQTT device-control interface. Replace the `REPLACE_*` mappings after checking the actual hardware inventory.

## What it demonstrates

- bedroom ventilation: CO₂ → valves + a three-speed fan;
- bathroom ventilation: humidity → valves + a two-speed fan;
- living-room ventilation: CO₂ → one fan;
- heating zones: average temperature → relay;
- hysteresis, anti-chatter behavior, and invalid-reading handling;
- open/close interlock for two-output valves;
- hardware mapping collision checks;
- a test simulator and a separate production package for `wb-rules`.

## Quick start

Requires Git and Node.js 20+. Use PowerShell on Windows or a terminal on Linux/macOS.

```bash
git clone https://github.com/kitaraw/smart-house-contract-demo.git
cd smart-house-contract-demo
npm ci
npm test
npm run demo -- interactive
```

Tests should report `fail 0`. At the `>` prompt enter these commands one at a time:

| Command | Expected result |
|---|---|
| `set bedroom1 1200` | Bedroom 1 valve opens, shared fan speed 1 |
| `set bedroom2 1300` | Two valves open, speed 2 |
| `set bedroom3 1400` | Three valves open, speed 3 |
| `set bedroom1 800` | No change: reading is inside the hysteresis band |
| `set bedroom1 550` | Bedroom 1 closes, speed 2 |
| `set bedroom2 550` | Bedroom 2 closes, speed 1 |
| `set bedroom3 550` | All three valves close, fan stops |

Try `set bathroom1 85`, `set bathroom2 88`, then set each to `55`: bathroom fan speeds are 1 → 2 → 1 → 0. `set living 1200` turns the living-room fan on, `set living 550` turns it off. `set temperature 19.5`, then `21`, then `22` (repeat the full command each time) turns bedroom 1 heating on, keeps it on, then turns it off.

`status` shows the house, `help` lists room names, `reset` clears state, and `exit` quits. CLI room labels are Russian: «Спальня» means bedroom, «Санузел» bathroom, «Гостиная» living room, «открыт/закрыт» open/closed, «ВКЛ/ВЫКЛ» on/off. `SET true/false` means a relay output is on/off. Displayed valve states are model commands, not physical position feedback.

Run ready-made scenarios from your terminal using `npm run demo -- all`, or replace `all` with `bedrooms`, `bathrooms`, `living`, or `heating`. Each process starts fresh; the interactive session retains state until reset.

This is a console model with outputs stored in memory, without a web UI, MQTT or physical equipment. No controller dump is needed. If PowerShell blocks `npm.ps1`, use `npm.cmd`. If `package.json` is not found, change to the cloned repository directory.

Run the test environment in a container:

```bash
docker compose run --rm test
docker compose run --rm test node scripts/demo.js interactive
```

The first command runs tests; the second starts the interactive model. Containers are removed on exit. To run all scripted examples, replace `interactive` with `all`.

## Project layout

```text
src/core/                  ventilation, heating, and hysteresis rules
src/config/                configuration validation and collision checks
src/runtime/               controller composition and test output adapter
environments/test/         fake mapping used by CI and demos
environments/production/   safe production mapping template
contract/                  requirements and acceptance checklist
test/                      executable acceptance scenarios
scripts/demo.js            manual demo CLI
```

The data flow is:

```text
sensor → threshold + hysteresis → group state → valve/fan/relay outputs
```

## Test and production

`environments/test/config.js` contains fake names only. Tests use `MemoryOutput`, which records commands and runs in CI without MQTT or physical hardware.

Change `thresholds` for switching limits, `ventilation.groups` for room/fan assignments, and `heating.zones` for heating. The manual example covers ventilation in all six rooms and bedroom 1 heating. An additional `livingZone` fixture tests averaging two virtual temperature readings; these are not additional installed sensors.

The Node.js model and production wb-rules package are separate implementations. Passing local tests does not validate controller runtime compatibility or physical wiring; verify production rules on a bench controller before field deployment.

A wb-dump helps find device IDs and control names; it is not a running simulator. On your controller, `mosquitto_sub -t '/devices/+/controls/+' -v` shows readings (Ctrl+C to stop). In `/devices/<ID>/controls/CO2 650`, copy `<ID>` into `sensor.dev` and `CO2` into `sensor.control`. Check room assignments against the wiring and actual sensor readings.

`environments/production/wb-rules/config.example.cjs` is the Wiren Board mapping template. Copy it to the ignored `config.cjs`, fill it from the actual MQTT inventory, and run the local tests.

## Deployment to Wiren Board

Back up existing controller rules first. After copying the template below, replace every `REPLACE_*` locally, check valve pairs, fan speed outputs, heating relay direction (`invert`), valve modes and fan startup delays. Do this before uploading. Replace `wb@<wiren-board>` with your SSH user and address.

```bash
cp environments/production/wb-rules/config.example.cjs environments/production/wb-rules/config.cjs
npm test
scp environments/production/wb-rules/config.cjs wb@<wiren-board>:/tmp/config.cjs
scp environments/production/wb-rules/main.cjs wb@<wiren-board>:/tmp/main.js
scp environments/production/wb-rules/rules/ventilation.cjs environments/production/wb-rules/rules/heating.cjs wb@<wiren-board>:/tmp/
ssh wb@<wiren-board> 'sudo install -d /etc/wb-rules/rules && sudo install -m 0644 /tmp/config.cjs /etc/wb-rules/config.cjs && sudo install -m 0644 /tmp/main.js /etc/wb-rules/main.js && sudo install -m 0644 /tmp/ventilation.cjs /tmp/heating.cjs /etc/wb-rules/rules/ && sudo systemctl restart wb-rules'
```

After deployment, check `systemctl status wb-rules`, `journalctl -u wb-rules`, MQTT values, and repeat the room sequences above on the bench. Confirm only one fan speed output is active and each valve's open/close outputs are never enabled together. MQTT reading injection in the field runbook is for an isolated bench: on a live broker it can switch real equipment. If deployment fails, restore the backed-up rules/configuration and restart wb-rules.

License: MIT.

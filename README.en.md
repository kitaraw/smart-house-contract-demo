# Wiren Board Smart House Automation

An educational, runnable Wiren Board building-automation project with a clear split between a test environment, production mapping, and technical acceptance criteria.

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

Requires Node.js 20+.

```bash
npm ci
npm test
npm run demo -- all
```

Run a single scenario with `bedrooms`, `bathrooms`, `living`, or `heating`; use `interactive` to switch between scenarios from a small CLI.

Run the test environment in a container:

```bash
docker compose run --rm test
docker compose run --rm test npm run demo -- all
```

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

`environments/production/wb-rules/config.example.cjs` is the Wiren Board mapping template. Copy it to the ignored `config.cjs`, fill it from the actual MQTT inventory, and run the local tests.

## Deployment to Wiren Board

```bash
cp environments/production/wb-rules/config.example.cjs environments/production/wb-rules/config.cjs
npm test
scp environments/production/wb-rules/config.cjs wb@<wiren-board>:/tmp/config.cjs
scp environments/production/wb-rules/main.cjs wb@<wiren-board>:/tmp/main.js
scp environments/production/wb-rules/rules/ventilation.cjs environments/production/wb-rules/rules/heating.cjs wb@<wiren-board>:/tmp/
ssh wb@<wiren-board> 'sudo install -d /etc/wb-rules/rules && sudo install -m 0644 /tmp/config.cjs /etc/wb-rules/config.cjs && sudo install -m 0644 /tmp/main.js /etc/wb-rules/main.js && sudo install -m 0644 /tmp/ventilation.cjs /tmp/heating.cjs /etc/wb-rules/rules/ && sudo systemctl restart wb-rules'
```

After deployment, check `systemctl status wb-rules`, `journalctl -u wb-rules`, MQTT values, and the field runbook scenarios.

License: MIT.

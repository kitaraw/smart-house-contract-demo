import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import config from "../environments/test/config.js";
import { createSystem } from "../src/runtime/system.js";

let system = createSystem(config);
const rooms = {
  bedroom1: ["bedrooms", "master", "Спальня 1", "ppm CO₂"],
  bedroom2: ["bedrooms", "guest", "Спальня 2", "ppm CO₂"],
  bedroom3: ["bedrooms", "office", "Спальня 3", "ppm CO₂"],
  bathroom1: ["bathrooms", "main", "Санузел 1", "% влажности"],
  bathroom2: ["bathrooms", "utility", "Санузел 2", "% влажности"],
  living: ["livingRoom", "co2", "Гостиная", "ppm CO₂"],
  temperature: ["bedroomZone", "bedroom", "Отопление спальни 1", "°C"]
};

function status() {
  for (const groupId of ["bedrooms", "bathrooms", "livingRoom"]) {
    const state = system.ventilation.state(groupId);
    const group = config.ventilation.groups[groupId];
    for (const [id, active] of Object.entries(state.channels)) {
      const room = Object.values(rooms).find(([g, c]) => g === groupId && c === id);
      const label = room?.[2] ?? `${groupId}/${id}`;
      const description = group.kind === "single"
        ? `вентилятор ${active ? "ВКЛ" : "ВЫКЛ"}`
        : `клапан ${active ? "ВКЛ / открыт" : "ВЫКЛ / закрыт"}`;
      console.log(`  ${label}: ${description}`);
    }
    if (group.kind === "multi") console.log(`  Общий вентилятор (${groupId === "bedrooms" ? "спальни" : "санузлы"}): скорость ${state.activeChannels.length}`);
  }
  console.log(`  Отопление спальни 1: ${system.heating.state("bedroomZone") ? "ВКЛ" : "ВЫКЛ"}`);
}

function help() {
  console.log("set <комната> <число> — задать показание; status — состояние; reset — сброс; exit — выход");
  for (const [key, [, , label, unit]] of Object.entries(rooms)) console.log(`  ${key}: ${label}, ${unit}`);
  console.log("Готовые сценарии: bedrooms, bathrooms, living, heating, all. Пример: set bedroom1 1200");
}

function printEvents() {
  const events = system.output.drainEvents();
  if (events.length === 0) {
    console.log("  изменений на выходах нет");
    return;
  }
  for (const event of events) {
    const target = `${event.target.device}.${event.target.control}`;
    const action = event.type === "pulse" ? `PULSE ${event.durationMs} ms` : `SET ${event.value}`;
    console.log(`  ${action.padEnd(14)} ${target}  (${event.reason})`);
  }
}

function publish(group, channel, value) {
  const result = system.sensor(group, channel, value);
  const room = Object.values(rooms).find(([g, c]) => g === group && c === channel);
  console.log(`\n${room ? `${room[2]}: ${value} ${room[3]}` : `${group}/${channel} <= ${value}`}`);
  if (!result.accepted) console.log(`  ignored: ${result.reason}`);
  else console.log(`  active=${result.active}; activeCount=${result.activeCount ?? "—"}`);
  printEvents();
  status();
}

function bedrooms() {
  console.log("\n=== Bedrooms: CO₂ -> valves + 3-speed fan ===");
  publish("bedrooms", "master", 500);
  publish("bedrooms", "master", 1200);
  publish("bedrooms", "guest", 1300);
  publish("bedrooms", "office", 1400);
  publish("bedrooms", "master", 800);
  publish("bedrooms", "master", 550);
  publish("bedrooms", "guest", 550);
  publish("bedrooms", "office", 550);
}

function bathrooms() {
  console.log("\n=== Bathrooms: humidity -> valves + 2-speed fan ===");
  publish("bathrooms", "main", 45);
  publish("bathrooms", "main", 85);
  publish("bathrooms", "utility", 88);
  publish("bathrooms", "main", 70);
  publish("bathrooms", "main", 55);
  publish("bathrooms", "utility", 55);
}

function livingRoom() {
  console.log("\n=== Living room: CO₂ -> one fan ===");
  publish("livingRoom", "co2", 500);
  publish("livingRoom", "co2", 1100);
  publish("livingRoom", "co2", 700);
  publish("livingRoom", "co2", 500);
}

function heating() {
  console.log("\n=== Отопление спальни 1: температура → реле ===");
  publish("bedroomZone", "bedroom", 19.5);
  publish("bedroomZone", "bedroom", 21.0);
  publish("bedroomZone", "bedroom", 22.0);
}

function all() {
  bedrooms();
  bathrooms();
  livingRoom();
  heating();
  console.log("\nFinal outputs:");
  console.log(JSON.stringify(system.output.snapshot(), null, 2));
}

async function interactive() {
  const rl = readline.createInterface({ input, output });
  help();
  try {
    while (true) {
      const command = (await rl.question("> ")).trim().toLowerCase();
      if (command === "exit" || command === "quit") break;
      if (command.startsWith("set ")) {
        const [, key, raw, extra] = command.split(/\s+/);
        const room = rooms[key];
        const value = Number(raw);
        if (!room || raw === undefined || !Number.isFinite(value) || extra) console.log("Пример: set bedroom1 1200. Список комнат: help");
        else publish(room[0], room[1], value);
      }
      else if (command === "status") status();
      else if (command === "help") help();
      else if (command === "reset") { system = createSystem(config); console.log("Состояние сброшено; показания ещё не поступали."); }
      else if (command === "bedrooms") bedrooms();
      else if (command === "bathrooms") bathrooms();
      else if (command === "living") livingRoom();
      else if (command === "heating") heating();
      else if (command === "all") all();
      else console.log("Неизвестная команда");
    }
  } finally {
    rl.close();
  }
}

const command = process.argv[2] ?? "all";
if (command === "--interactive" || command === "interactive") await interactive();
else if (command === "bedrooms") bedrooms();
else if (command === "bathrooms") bathrooms();
else if (command === "living") livingRoom();
else if (command === "heating") heating();
else if (command === "all") all();
else {
  console.error("Usage: npm run demo -- [all|bedrooms|bathrooms|living|heating|interactive]");
  process.exitCode = 1;
}

import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import config from "../environments/test/config.js";
import { createSystem } from "../src/runtime/system.js";

const system = createSystem(config);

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
  console.log(`\n${group}/${channel} <= ${value}`);
  if (!result.accepted) console.log(`  ignored: ${result.reason}`);
  else console.log(`  active=${result.active}; activeCount=${result.activeCount ?? "—"}`);
  printEvents();
}

function bedrooms() {
  console.log("\n=== Bedrooms: CO₂ -> valves + 3-speed fan ===");
  publish("bedrooms", "master", 500);
  publish("bedrooms", "master", 1200);
  publish("bedrooms", "guest", 1300);
  publish("bedrooms", "master", 800);
  publish("bedrooms", "master", 550);
  publish("bedrooms", "guest", 550);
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
  console.log("\n=== Heating: average temperature -> relay ===");
  publish("livingZone", "living", 19.5);
  publish("livingZone", "hall", 20.0);
  publish("livingZone", "living", 21.0);
  publish("livingZone", "hall", 22.0);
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
  console.log("Команды: bedrooms, bathrooms, living, heating, all, exit");
  try {
    while (true) {
      const command = (await rl.question("> ")).trim().toLowerCase();
      if (command === "exit" || command === "quit") break;
      if (command === "bedrooms") bedrooms();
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

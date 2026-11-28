import test from "node:test";
import assert from "node:assert/strict";
import config from "../environments/test/config.js";
import { createSystem } from "../src/runtime/system.js";

test("bedroom demand selects the corresponding fan speed", () => {
  const system = createSystem(config);
  system.sensor("bedrooms", "master", 1200);
  assert.equal(system.output.get({ device: "demo-bedroom-fan", control: "speed-1" }), true);
  assert.equal(system.output.get({ device: "demo-bedroom-fan", control: "speed-2" }), false);

  system.sensor("bedrooms", "guest", 1200);
  assert.equal(system.output.get({ device: "demo-bedroom-fan", control: "speed-1" }), false);
  assert.equal(system.output.get({ device: "demo-bedroom-fan", control: "speed-2" }), true);
  system.sensor("bedrooms", "office", 1400);
  assert.equal(system.output.get({ device: "demo-bedroom-fan", control: "speed-2" }), false);
  assert.equal(system.output.get({ device: "demo-bedroom-fan", control: "speed-3" }), true);
});

test("living room has only a fan, without valve outputs", () => {
  const system = createSystem(config);
  system.sensor("livingRoom", "co2", 1200);
  assert.equal(Object.keys(system.output.snapshot()).length, 1);
  assert.equal(system.output.get({ device: "demo-living-fan", control: "run" }), true);
});

test("hysteresis prevents premature ventilation shutdown", () => {
  const system = createSystem(config);
  system.sensor("livingRoom", "co2", 1100);
  system.sensor("livingRoom", "co2", 700);
  assert.equal(system.output.get({ device: "demo-living-fan", control: "run" }), true);
  system.sensor("livingRoom", "co2", 500);
  assert.equal(system.output.get({ device: "demo-living-fan", control: "run" }), false);
});

test("heating uses the average of available zone sensors", () => {
  const system = createSystem(config);
  system.sensor("livingZone", "living", 19);
  system.sensor("livingZone", "hall", 20);
  assert.equal(system.output.get({ device: "demo-heating-relays", control: "living" }), true);
  system.sensor("livingZone", "living", 22);
  system.sensor("livingZone", "hall", 22);
  assert.equal(system.output.get({ device: "demo-heating-relays", control: "living" }), false);
});

test("bad sensor payload is ignored", () => {
  const system = createSystem(config);
  const result = system.sensor("livingRoom", "co2", "not-a-number");
  assert.deepEqual(result, { accepted: false, reason: "invalid sensor value" });
  assert.deepEqual(system.output.snapshot(), {});
});

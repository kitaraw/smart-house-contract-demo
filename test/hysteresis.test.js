import test from "node:test";
import assert from "node:assert/strict";
import { nextHysteresisState } from "../src/core/hysteresis.js";

test("above threshold uses a dead band", () => {
  const threshold = { on: 1000, off: 600, direction: "above" };
  assert.equal(nextHysteresisState({ ...threshold, value: 1001 }), true);
  assert.equal(nextHysteresisState({ ...threshold, value: 800, previous: true }), true);
  assert.equal(nextHysteresisState({ ...threshold, value: 600, previous: true }), false);
});

test("below threshold uses a dead band", () => {
  const threshold = { on: 20, off: 22, direction: "below" };
  assert.equal(nextHysteresisState({ ...threshold, value: 19 }), true);
  assert.equal(nextHysteresisState({ ...threshold, value: 21, previous: true }), true);
  assert.equal(nextHysteresisState({ ...threshold, value: 22, previous: true }), false);
});

test("invalid readings do not change the state", () => {
  assert.equal(nextHysteresisState({ on: 1, off: 0, direction: "above", value: NaN, previous: true }), true);
});

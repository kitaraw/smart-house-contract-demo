import test from "node:test";
import assert from "node:assert/strict";
import config from "../environments/test/config.js";
import { validateConfig } from "../src/config/validate.js";

test("test configuration has no output collisions", () => {
  assert.equal(validateConfig(config), true);
});

test("invalid hysteresis direction is rejected", () => {
  assert.throws(
    () => validateConfig({ thresholds: { bad: { direction: "above", on: 10, off: 10 } } }),
    /off must be lower than on/
  );
});

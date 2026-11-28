/**
 * Calculates a binary state with two thresholds.
 *
 * For direction "above": turns on at >= on and turns off at <= off.
 * For direction "below": turns on at <= on and turns off at >= off.
 * Values between the thresholds keep the previous state.
 */
export function nextHysteresisState({ value, previous = false, on, off, direction }) {
  if (!Number.isFinite(value)) return previous;

  if (direction === "above") {
    if (value >= on) return true;
    if (value <= off) return false;
    return previous;
  }

  if (direction === "below") {
    if (value <= on) return true;
    if (value >= off) return false;
    return previous;
  }

  throw new Error(`Unsupported threshold direction: ${direction}`);
}

export function thresholdLabel(threshold) {
  const sign = threshold.direction === "above" ? ">=" : "<=";
  return `${sign} ${threshold.on}; reset at ${threshold.off}`;
}

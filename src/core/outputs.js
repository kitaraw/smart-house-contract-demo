function keyOf(target) {
  return `${target.device}/${target.control}`;
}

/**
 * Deterministic output adapter used by the test environment.
 * A real Wiren Board adapter can implement the same set/pulse contract.
 */
export class MemoryOutput {
  #values = new Map();
  #events = [];

  set(target, value, reason = "rule") {
    const key = keyOf(target);
    const previous = this.#values.get(key);
    if (Object.is(previous, value)) return false;

    this.#values.set(key, value);
    this.#events.push({ type: "set", target: { ...target }, value, reason });
    return true;
  }

  pulse(target, durationMs, reason = "rule") {
    this.#events.push({
      type: "pulse",
      target: { ...target },
      durationMs,
      reason
    });
  }

  get(target) {
    return this.#values.get(keyOf(target));
  }

  events() {
    return this.#events.map((event) => ({ ...event, target: { ...event.target } }));
  }

  drainEvents() {
    const events = this.events();
    this.#events = [];
    return events;
  }

  snapshot() {
    return Object.fromEntries(this.#values.entries());
  }
}

export function outputTarget(device, control) {
  return { device, control };
}

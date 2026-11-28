import { nextHysteresisState } from "./hysteresis.js";

function aggregate(values, method) {
  if (values.length === 0) return null;
  if (method === "min") return Math.min(...values);
  if (method === "max") return Math.max(...values);
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export class HeatingController {
  #config;
  #output;
  #readings = new Map();
  #states = new Map();

  constructor(config, output) {
    this.#config = config;
    this.#output = output;
  }

  publish(zoneId, sensorId, rawValue) {
    const zone = this.#config.zones.find((item) => item.id === zoneId);
    if (!zone) throw new Error(`Unknown heating zone: ${zoneId}`);
    if (!zone.sensors.some((sensor) => sensor.id === sensorId)) {
      throw new Error(`Unknown sensor ${zoneId}/${sensorId}`);
    }

    const value = typeof rawValue === "number" ? rawValue : Number(rawValue);
    if (!Number.isFinite(value)) return { accepted: false, reason: "invalid sensor value" };

    this.#readings.set(`${zoneId}/${sensorId}`, value);
    const values = zone.sensors
      .map((sensor) => this.#readings.get(`${zoneId}/${sensor.id}`))
      .filter((reading) => Number.isFinite(reading));
    const aggregated = aggregate(values, zone.aggregation);
    const threshold = this.#config.thresholds[zone.threshold];
    const previous = this.#states.get(zoneId) ?? false;
    const active = nextHysteresisState({ ...threshold, value: aggregated, previous });
    this.#states.set(zoneId, active);

    zone.relays.forEach((relay) => {
      this.#output.set(
        { device: relay.device, control: relay.control },
        relay.inverted ? !active : active,
        `${zoneId}: ${aggregated.toFixed(1)}°C`
      );
    });

    return { accepted: true, value, aggregated, active };
  }

  state(zoneId) {
    return this.#states.get(zoneId) ?? false;
  }
}

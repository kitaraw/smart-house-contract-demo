import { nextHysteresisState } from "./hysteresis.js";

function asNumber(value) {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function setValve(output, valve, active, reason) {
  if (valve.mode === "pulse") {
    const control = active ? valve.open : valve.close;
    if (control) output.pulse({ device: valve.device, control }, valve.pulseMs ?? 500, reason);
    return;
  }

  if (!valve.open || !valve.close) {
    throw new Error(`Hold valve requires both open and close controls: ${valve.device}`);
  }

  // Interlock: never leave both directions enabled.
  output.set({ device: valve.device, control: active ? valve.close : valve.open }, false, reason);
  output.set({ device: valve.device, control: active ? valve.open : valve.close }, true, reason);
}

function setExclusiveFan(output, fan, speed, reason) {
  fan.speeds.forEach((control, index) => {
    output.set(
      { device: fan.device, control },
      speed > 0 && index === speed - 1,
      reason
    );
  });
}

export class VentilationController {
  #config;
  #output;
  #states = new Map();

  constructor(config, output) {
    this.#config = config;
    this.#output = output;
  }

  publish(groupId, channelId, rawValue) {
    const group = this.#config.groups[groupId];
    if (!group) throw new Error(`Unknown ventilation group: ${groupId}`);

    const channel = group.channels.find((item) => item.id === channelId);
    if (!channel) throw new Error(`Unknown channel ${groupId}/${channelId}`);

    const value = asNumber(rawValue);
    if (value === null) return { accepted: false, reason: "invalid sensor value" };

    const threshold = this.#config.thresholds[group.threshold];
    const previous = this.#states.get(`${groupId}/${channelId}`) ?? false;
    const active = nextHysteresisState({ ...threshold, value, previous });
    this.#states.set(`${groupId}/${channelId}`, active);

    const activeCount = group.channels.reduce(
      (count, item) => count + (this.#states.get(`${groupId}/${item.id}`) ? 1 : 0),
      0
    );

    if (channel.valve) setValve(this.#output, channel.valve, active, `${groupId}/${channelId}`);

    if (group.kind === "multi") {
      const speed = Math.min(activeCount, group.fan.speeds.length);
      setExclusiveFan(this.#output, group.fan, speed, `${groupId}: ${activeCount} active`);
    } else {
      this.#output.set(
        { device: group.fan.device, control: group.fan.control },
        active,
        `${groupId}: sensor state`
      );
    }

    return { accepted: true, value, active, activeCount };
  }

  state(groupId) {
    const group = this.#config.groups[groupId];
    if (!group) return null;

    const channels = Object.fromEntries(
      group.channels.map((channel) => [
        channel.id,
        this.#states.get(`${groupId}/${channel.id}`) ?? false
      ])
    );
    return {
      activeChannels: Object.entries(channels).filter(([, active]) => active).map(([id]) => id),
      channels
    };
  }
}

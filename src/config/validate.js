export function validateConfig(config) {
  const errors = [];
  const outputs = new Map();

  if (!config?.thresholds) errors.push("thresholds are required");
  for (const [name, threshold] of Object.entries(config?.thresholds ?? {})) {
    if (!["above", "below"].includes(threshold.direction)) {
      errors.push(`${name}: direction must be above or below`);
    }
    if (!Number.isFinite(threshold.on) || !Number.isFinite(threshold.off)) {
      errors.push(`${name}: on/off must be finite numbers`);
    } else if (threshold.direction === "above" && threshold.off >= threshold.on) {
      errors.push(`${name}: off must be lower than on`);
    } else if (threshold.direction === "below" && threshold.off <= threshold.on) {
      errors.push(`${name}: off must be higher than on`);
    }
  }

  const register = (label, target) => {
    if (!target?.device || !target?.control) {
      errors.push(`${label}: device and control are required`);
      return;
    }
    const key = `${target.device}/${target.control}`;
    const previous = outputs.get(key);
    if (previous && previous !== label) errors.push(`output collision: ${key} (${previous}, ${label})`);
    outputs.set(key, label);
  };

  for (const [groupId, group] of Object.entries(config?.ventilation?.groups ?? {})) {
    if (!group.threshold || !config.thresholds?.[group.threshold]) {
      errors.push(`${groupId}: unknown threshold`);
    }
    if (!Array.isArray(group.channels) || group.channels.length === 0) {
      errors.push(`${groupId}: at least one channel is required`);
      continue;
    }
    const controls = group.kind === "multi"
      ? (group.fan?.speeds ?? [])
      : (group.fan?.control ? [group.fan.control] : []);
    controls.forEach((control, index) => register(`${groupId}:fan:${index + 1}`, {
      device: group.fan?.device,
      control
    }));
    for (const channel of group.channels) {
      if (!channel.id) errors.push(`${groupId}: channel id is required`);
      if (!channel.valve && group.kind === "single") continue;
      if (channel.valve?.mode === "pulse") {
        register(`${groupId}:${channel.id}:open`, { device: channel.valve.device, control: channel.valve.open });
        register(`${groupId}:${channel.id}:close`, { device: channel.valve.device, control: channel.valve.close });
      } else {
        register(`${groupId}:${channel.id}:open`, { device: channel.valve?.device, control: channel.valve?.open });
        register(`${groupId}:${channel.id}:close`, { device: channel.valve?.device, control: channel.valve?.close });
      }
    }
  }

  for (const zone of config?.heating?.zones ?? []) {
    if (!config.thresholds?.[zone.threshold]) errors.push(`${zone.id}: unknown threshold`);
    for (const relay of zone.relays ?? []) register(`heating:${zone.id}`, relay);
  }

  if (errors.length > 0) {
    throw new Error(`Invalid configuration:\n- ${errors.join("\n- ")}`);
  }
  return true;
}

import { HeatingController } from "../core/heating.js";
import { MemoryOutput } from "../core/outputs.js";
import { VentilationController } from "../core/ventilation.js";
import { validateConfig } from "../config/validate.js";

export function createSystem(config) {
  validateConfig(config);
  const output = new MemoryOutput();
  const ventilation = new VentilationController(
    { ...config.ventilation, thresholds: config.thresholds },
    output
  );
  const heating = new HeatingController(
    { ...config.heating, thresholds: config.thresholds },
    output
  );

  return {
    output,
    ventilation,
    heating,
    sensor(groupId, channelId, value) {
      if (config.ventilation.groups[groupId]) {
        return ventilation.publish(groupId, channelId, value);
      }
      return heating.publish(groupId, channelId, value);
    }
  };
}

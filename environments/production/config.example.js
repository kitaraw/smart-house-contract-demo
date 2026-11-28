/**
 * Production mapping template.
 *
 * Copy this file to config.local.js and replace only the demo identifiers
 * after the hardware inventory and commissioning checklist are approved.
 * config.local.js is ignored by Git on purpose.
 */
export default {
  environment: "production",
  thresholds: {
    bedroomCo2: { direction: "above", on: 1000, off: 600, unit: "ppm" },
    bathroomHumidity: { direction: "above", on: 80, off: 60, unit: "%" },
    livingCo2: { direction: "above", on: 900, off: 550, unit: "ppm" },
    heatingTemperature: { direction: "below", on: 20.5, off: 21.5, unit: "°C" }
  },
  ventilation: {
    groups: {
      bedrooms: {
        kind: "multi",
        threshold: "bedroomCo2",
        fan: { device: "REPLACE_WITH_REAL_DEVICE", speeds: ["REPLACE_SPEED_1", "REPLACE_SPEED_2", "REPLACE_SPEED_3"] },
        channels: [
          { id: "master", valve: { mode: "hold", device: "REPLACE_WITH_REAL_DEVICE", open: "REPLACE_OPEN", close: "REPLACE_CLOSE" } },
          { id: "guest", valve: { mode: "hold", device: "REPLACE_WITH_REAL_DEVICE", open: "REPLACE_OPEN", close: "REPLACE_CLOSE" } },
          { id: "office", valve: { mode: "hold", device: "REPLACE_WITH_REAL_DEVICE", open: "REPLACE_OPEN", close: "REPLACE_CLOSE" } }
        ]
      },
      bathrooms: {
        kind: "multi",
        threshold: "bathroomHumidity",
        fan: { device: "REPLACE_WITH_REAL_DEVICE", speeds: ["REPLACE_SPEED_1", "REPLACE_SPEED_2"] },
        channels: [
          { id: "main", valve: { mode: "hold", device: "REPLACE_WITH_REAL_DEVICE", open: "REPLACE_OPEN", close: "REPLACE_CLOSE" } },
          { id: "utility", valve: { mode: "hold", device: "REPLACE_WITH_REAL_DEVICE", open: "REPLACE_OPEN", close: "REPLACE_CLOSE" } }
        ]
      },
      livingRoom: {
        kind: "single",
        threshold: "livingCo2",
        fan: { device: "REPLACE_WITH_REAL_DEVICE", control: "REPLACE_RUN" },
        channels: [{ id: "co2", valve: { mode: "hold", device: "REPLACE_WITH_REAL_DEVICE", open: "REPLACE_OPEN", close: "REPLACE_CLOSE" } }]
      }
    }
  },
  heating: {
    zones: [
      {
        id: "livingZone",
        threshold: "heatingTemperature",
        aggregation: "average",
        sensors: [{ id: "living", unit: "°C" }, { id: "hall", unit: "°C" }],
        relays: [{ device: "REPLACE_WITH_REAL_DEVICE", control: "REPLACE_LIVING_RELAY", inverted: false }]
      },
      {
        id: "bedroomZone",
        threshold: "heatingTemperature",
        aggregation: "average",
        sensors: [{ id: "bedroom", unit: "°C" }],
        relays: [{ device: "REPLACE_WITH_REAL_DEVICE", control: "REPLACE_BEDROOM_RELAY", inverted: false }]
      }
    ]
  }
};

/**
 * Safe fixture configuration. Every identifier is deliberately fake.
 * It is suitable for local demos and CI only.
 */
export default {
  environment: "test",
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
        fan: { device: "demo-bedroom-fan", speeds: ["speed-1", "speed-2", "speed-3"] },
        channels: [
          {
            id: "master",
            valve: { mode: "hold", device: "demo-bedroom-valves", open: "master-open", close: "master-close" }
          },
          {
            id: "guest",
            valve: { mode: "hold", device: "demo-bedroom-valves", open: "guest-open", close: "guest-close" }
          },
          {
            id: "office",
            valve: { mode: "hold", device: "demo-bedroom-valves", open: "office-open", close: "office-close" }
          }
        ]
      },
      bathrooms: {
        kind: "multi",
        threshold: "bathroomHumidity",
        fan: { device: "demo-bathroom-fan", speeds: ["speed-1", "speed-2"] },
        channels: [
          {
            id: "main",
            valve: { mode: "hold", device: "demo-bathroom-valves", open: "main-open", close: "main-close" }
          },
          {
            id: "utility",
            valve: { mode: "hold", device: "demo-bathroom-valves", open: "utility-open", close: "utility-close" }
          }
        ]
      },
      livingRoom: {
        kind: "single",
        threshold: "livingCo2",
        fan: { device: "demo-living-fan", control: "run" },
        channels: [
          {
            id: "co2",
            valve: { mode: "hold", device: "demo-living-damper", open: "open", close: "close" }
          }
        ]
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
        relays: [{ device: "demo-heating-relays", control: "living", inverted: false }]
      },
      {
        id: "bedroomZone",
        threshold: "heatingTemperature",
        aggregation: "average",
        sensors: [{ id: "bedroom", unit: "°C" }],
        relays: [{ device: "demo-heating-relays", control: "bedroom", inverted: false }]
      }
    ]
  }
};

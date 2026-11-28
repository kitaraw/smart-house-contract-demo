"use strict";

// Initial hardware conditions from the technical brief.
// Replace only REPLACE_* identifiers after checking the actual MQTT inventory.
module.exports = {
  system: {
    name: "smart-house-wirenboard",
    selfTest: { enabled: true, skipDelays: true }
  },
  logging: {
    ventilation: true,
    ventilationDetails: true,
    heating: true,
    selfTest: true
  },
  thresholds: {
    co2: { direction: "above", on: 1000, off: 600 },
    humidity: { direction: "above", on: 80, off: 60 },
    temperature: { direction: "below", on: 20.5, off: 21.5 }
  },
  ventilation: {
    valveDefaults: { mode: "hold", pulseSec: 1 },
    bedrooms: {
      name: "bedrooms",
      type: "multi",
      threshold: "co2",
      fan: {
        dev: "REPLACE_WB_MR3LV_BEDROOMS",
        speeds: ["K1", "K2", "K3"],
        startDelaySec: 0,
        mode: "exclusive"
      },
      channels: [
        {
          id: "bedroom-1",
          label: "Bedroom 1",
          sensor: { dev: "REPLACE_WB_MSW_BEDROOM_1", control: "CO2" },
          valve: { dev: "REPLACE_WB_MR6CU_VALVES_1", open: "K1", close: "K2" }
        },
        {
          id: "bedroom-2",
          label: "Bedroom 2",
          sensor: { dev: "REPLACE_WB_MSW_BEDROOM_2", control: "CO2" },
          valve: { dev: "REPLACE_WB_MR6CU_VALVES_1", open: "K3", close: "K4" }
        },
        {
          id: "bedroom-3",
          label: "Bedroom 3",
          sensor: { dev: "REPLACE_WB_MSW_BEDROOM_3", control: "CO2" },
          valve: { dev: "REPLACE_WB_MR6CU_VALVES_1", open: "K5", close: "K6" }
        }
      ]
    },
    bathrooms: {
      name: "bathrooms",
      type: "multi",
      threshold: "humidity",
      fan: {
        dev: "REPLACE_WB_MR3LV_BATHROOMS",
        speeds: ["K1", "K2"],
        startDelaySec: 0,
        mode: "exclusive"
      },
      channels: [
        {
          id: "bathroom-1",
          label: "Bathroom 1",
          sensor: { dev: "REPLACE_WB_MSW_BATHROOM_1", control: "Humidity" },
          valve: { dev: "REPLACE_WB_MR6CU_VALVES_2", open: "K1", close: "K2" }
        },
        {
          id: "bathroom-2",
          label: "Bathroom 2",
          sensor: { dev: "REPLACE_WB_MSW_BATHROOM_2", control: "Humidity" },
          valve: { dev: "REPLACE_WB_MR6CU_VALVES_2", open: "K3", close: "K4" }
        }
      ]
    },
    living: {
      name: "living",
      type: "single",
      threshold: "co2",
      sensor: { dev: "REPLACE_WB_MSW_LIVING", control: "CO2" },
      fan: { dev: "REPLACE_WB_MR3LV_LIVING", control: "K1" }
    }
  },
  heating: {
    zones: [
      {
        name: "bedroom-1",
        threshold: "temperature",
        aggregation: "avg",
        sensors: [{ dev: "REPLACE_WB_MSW_BEDROOM_1", control: "Temperature" }],
        relays: [{ dev: "REPLACE_WBIO_DO_R1G_16", control: "K1", invert: false }]
      },
      {
        name: "bedroom-2",
        threshold: "temperature",
        aggregation: "avg",
        sensors: [{ dev: "REPLACE_WB_MSW_BEDROOM_2", control: "Temperature" }],
        relays: [{ dev: "REPLACE_WBIO_DO_R1G_16", control: "K2", invert: false }]
      },
      {
        name: "bedroom-3",
        threshold: "temperature",
        aggregation: "avg",
        sensors: [{ dev: "REPLACE_WB_MSW_BEDROOM_3", control: "Temperature" }],
        relays: [{ dev: "REPLACE_WBIO_DO_R1G_16", control: "K3", invert: false }]
      },
      {
        name: "living",
        threshold: "temperature",
        aggregation: "avg",
        sensors: [{ dev: "REPLACE_WB_MSW_LIVING", control: "Temperature" }],
        relays: [{ dev: "REPLACE_WBIO_DO_R1G_16", control: "K4", invert: false }]
      }
    ]
  }
};

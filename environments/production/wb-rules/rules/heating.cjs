"use strict";

const config = require("../config.cjs");

// Логика отопления:
// - агрегируем датчики зоны (avg/min/max) в одну температуру.
// - применяем гистерезис и управляем реле (при необходимости инвертируем).

// zoneState хранит последнее вычисленное состояние каждой зоны отопления.
const zoneState = Object.create(null);

function getThreshold(ref) {
  if (!ref) return null;
  if (typeof ref === "string") return config.thresholds?.[ref] || null;
  return ref;
}

function readNumber(devName, control) {
  const raw = dev[devName]?.[control];
  if (typeof raw === "number") return raw;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

// Агрегируем значения датчиков (avg/min/max), чтобы получить температуру зоны.
function aggregate(values, mode) {
  const list = values.filter((v) => Number.isFinite(v));
  if (list.length === 0) return null;
  if (mode === "min") return Math.min(...list);
  if (mode === "max") return Math.max(...list);
  const sum = list.reduce((acc, v) => acc + v, 0);
  return sum / list.length;
}

// Гистерезис: включаемся при threshold.on и выключаемся при threshold.off.
function applyHysteresis(prev, value, threshold) {
  if (!threshold) return false;
  if (!Number.isFinite(value)) return prev ?? false;
  const direction = threshold.direction || "above";

  if (direction === "below") {
    if (prev) return value < threshold.off;
    return value <= threshold.on;
  }

  if (prev) return value > threshold.off;
  return value >= threshold.on;
}

function setControl(target, value) {
  if (!target?.dev || !target?.control) return;
  dev[target.dev][target.control] = value;
}

// Обновляем зону: читаем датчики, агрегируем, применяем гистерезис, выставляем реле.
function updateZone(zone) {
  if (!zone) return;
  const threshold = getThreshold(zone.threshold);
  const sensors = zone.sensors || [];
  const values = sensors.map((sensor) => readNumber(sensor.dev, sensor.control));
  const temp = aggregate(values, zone.aggregation || "avg");
  const prev = zoneState[zone.name]?.active;
  const active = applyHysteresis(prev, temp, threshold);

  zoneState[zone.name] = { active, temp };

  (zone.relays || []).forEach((relay) => {
    const invert = !!relay.invert;
    setControl(relay, invert ? !active : active);
  });

  if (config.logging?.heating) {
    log(`[ОТОПЛ] ${zone.name} активен=${active} температура=${temp}`);
  }
}

function evaluateAll() {
  (config.heating?.zones || []).forEach((zone) => updateZone(zone));
}

function collectWhenChanged() {
  const list = [];
  const addSensor = (sensor) => {
    if (!sensor?.dev || !sensor?.control) return;
    list.push(`${sensor.dev}/${sensor.control}`);
  };
  (config.heating?.zones || []).forEach((zone) => {
    (zone.sensors || []).forEach((sensor) => addSensor(sensor));
  });
  return list;
}

defineRule("heating", {
  whenChanged: collectWhenChanged(),
  then: function () {
    evaluateAll();
  }
});

// Самотест имитирует значения датчиков и проверяет состояние реле.
function selfTest() {
  if (!config.logging?.selfTest) return { passed: 0, failed: 0 };
  const simulate =
    typeof global.simulateChange === "function"
      ? global.simulateChange
      : (devName, control, value) => {
          dev[devName][control] = value;
        };

  const results = { passed: 0, failed: 0 };
  const ok = (label, actual, expected) => {
    const pass = actual === expected;
    const prefix = pass ? "ОК" : "ОШИБКА";
    log(
      `[САМОТЕСТ][ОТОПЛ] ${prefix} ${label} (получено ${actual}, ожидается ${expected})`
    );
    if (pass) results.passed += 1;
    else results.failed += 1;
  };

  function readBool(target) {
    if (!target?.dev || !target?.control) return false;
    return !!dev[target.dev][target.control];
  }

  function setZoneSensors(zone, value) {
    (zone.sensors || []).forEach((sensor) => simulate(sensor.dev, sensor.control, value));
  }

  (config.heating?.zones || []).forEach((zone) => {
    const threshold = getThreshold(zone.threshold) || {};
    if (typeof threshold.on !== "number" || typeof threshold.off !== "number") {
      log(`[САМОТЕСТ][ОТОПЛ] пропуск ${zone.name} некорректная уставка`);
      return;
    }
    const direction = threshold.direction || "above";
    const onValue =
      direction === "below" ? threshold.on - 1 : threshold.on + 1;
    const offValue =
      direction === "below" ? threshold.off + 1 : threshold.off - 1;

    setZoneSensors(zone, offValue);
    (zone.relays || []).forEach((relay, idx) => {
      const expected = !!relay.invert;
      ok(`${zone.name}:relay:${idx + 1}`, readBool(relay), expected);
    });

    setZoneSensors(zone, onValue);
    (zone.relays || []).forEach((relay, idx) => {
      const expected = !relay.invert;
      ok(`${zone.name}:relay:${idx + 1}`, readBool(relay), expected);
    });
  });

  log(
    `[САМОТЕСТ][ОТОПЛ] завершен успешно=${results.passed} ошибок=${results.failed}`
  );
  return results;
}

module.exports = {
  evaluateAll,
  selfTest
};

"use strict";

const config = require("../config.cjs");

// Логика вентиляции:
// - updateMultiGroup: читаем датчики -> гистерезис -> клапаны -> скорость по числу активных.
// - updateSingleGroup: один датчик управляет одним реле вентилятора.
// - Режим скорости: `exclusive` (одно реле) или `stacked` (все ниже).
// - Клапаны: одиночный канал или пары `open`/`close` (режим `pulse`/`hold`).

// groupState хранит состояние датчиков по группе и таймеры старта вентилятора.
// valveState хранит логическое состояние клапана для pulse-режима (без обратной связи).
// pulseTimers предотвращает перекрытие импульсов на одном реле.
const groupState = Object.create(null);
const valveState = Object.create(null);
const pulseTimers = Object.create(null);
let selfTestMode = false;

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

// Соответствие скоростей: "exclusive" -> одно реле, "stacked" -> все ниже включены.
function setFanSpeeds(fan, level) {
  if (!fan?.dev || !Array.isArray(fan.speeds)) return;
  const mode = fan.mode || "exclusive";
  if (mode !== "stacked") {
    // Сначала выключаем все скорости, затем включаем нужную, чтобы избежать пересечения.
    fan.speeds.forEach((control) => {
      dev[fan.dev][control] = false;
    });
    if (level > 0 && level <= fan.speeds.length) {
      dev[fan.dev][fan.speeds[level - 1]] = true;
    }
    return;
  }

  fan.speeds.forEach((control, idx) => {
    dev[fan.dev][control] = idx < level;
  });
}

// Слияние дефолтов клапана с настройками группы и канала.
function resolveValve(group, valve) {
  if (!valve) return null;
  const defaults = config.ventilation?.valveDefaults || {};
  const groupDefaults = group?.valveDefaults || {};
  return { ...defaults, ...groupDefaults, ...valve };
}

function getValveKey(valve) {
  if (!valve?.dev) return null;
  if (valve.control) return `${valve.dev}/${valve.control}`;
  if (valve.open || valve.close) {
    return `${valve.dev}/${valve.open || ""}/${valve.close || ""}`;
  }
  return null;
}

// Отправить короткий импульс на реле; нужно для клапанов `open`/`close`.
function pulseControl(target, pulseMs) {
  if (!target?.dev || !target?.control) return;
  const key = `${target.dev}/${target.control}`;
  if (pulseTimers[key]) {
    clearTimeout(pulseTimers[key]);
    pulseTimers[key] = null;
  }

  setControl(target, true);

  if (pulseMs <= 0) {
    setControl(target, false);
    return;
  }

  pulseTimers[key] = setTimeout(() => {
    setControl(target, false);
    pulseTimers[key] = null;
  }, pulseMs);
}

// Установить состояние клапана. Для `open`/`close`: импульс или удержание уровня.
function setValveState(group, channel, active, prev) {
  const valve = resolveValve(group, channel.valve);
  if (!valve) return;
  const key = getValveKey(valve);
  if (key) valveState[key] = active;

  if (valve.control) {
    setControl(valve, active);
    return;
  }

  if (!valve.open || !valve.close) return;
  if (prev === undefined || prev === active) return;

  const mode = valve.mode || "pulse";
  if (mode === "hold") {
    if (active) {
      setControl({ dev: valve.dev, control: valve.close }, false);
      setControl({ dev: valve.dev, control: valve.open }, true);
    } else {
      setControl({ dev: valve.dev, control: valve.open }, false);
      setControl({ dev: valve.dev, control: valve.close }, true);
    }
    return;
  }

  const pulseSec = Number.isFinite(valve.pulseSec) ? valve.pulseSec : 1;
  const pulseMs = Math.max(0, pulseSec * 1000);
  const openTarget = { dev: valve.dev, control: valve.open };
  const closeTarget = { dev: valve.dev, control: valve.close };

  setControl(active ? closeTarget : openTarget, false);
  pulseControl(active ? openTarget : closeTarget, pulseMs);
}

function getGroupState(name) {
  if (!groupState[name]) {
    groupState[name] = {
      sensors: Object.create(null),
      fanRunning: false,
      fanTimer: null,
      pendingLevel: 0
    };
  }
  return groupState[name];
}

function applyFanState(group, activeCount, state, skipDelay) {
  const fan = group?.fan;
  if (!fan || !Array.isArray(fan.speeds) || fan.speeds.length === 0) return 0;

  const speedLevel = Math.min(activeCount, fan.speeds.length);
  const delayMs = Math.max(0, (fan.startDelaySec || 0) * 1000);

  if (speedLevel === 0) {
    if (state.fanTimer) {
      clearTimeout(state.fanTimer);
      state.fanTimer = null;
    }
    setFanSpeeds(fan, 0);
    state.fanRunning = false;
    return speedLevel;
  }

  if (state.fanRunning || skipDelay || delayMs === 0) {
    if (state.fanTimer) {
      clearTimeout(state.fanTimer);
      state.fanTimer = null;
    }
    setFanSpeeds(fan, speedLevel);
    state.fanRunning = true;
    return speedLevel;
  }

  if (state.fanTimer) clearTimeout(state.fanTimer);
  state.pendingLevel = speedLevel;
  state.fanTimer = setTimeout(() => {
    state.fanTimer = null;
    setFanSpeeds(fan, state.pendingLevel);
    state.fanRunning = true;
  }, delayMs);

  return speedLevel;
}

// Многоканальная группа: оцениваем датчики, ставим клапаны, затем скорость вентилятора.
function updateMultiGroup(group, opts = {}) {
  if (!group) return;
  const threshold = getThreshold(group.threshold);
  const skipDelay = !!opts.skipDelay || selfTestMode;
  const state = getGroupState(group.name || "multi");

  let activeCount = 0;

  (group.channels || []).forEach((channel, idx) => {
    const sensor = channel.sensor || {};
    const value = readNumber(sensor.dev, sensor.control);
    const key = channel.id || String(idx);
    const prev = state.sensors[key];
    const active = applyHysteresis(prev, value, threshold);
    state.sensors[key] = active;

    if (channel.valve) setValveState(group, channel, active, prev);
    if (active) activeCount += 1;

    if (config.logging?.ventilationDetails) {
      const label = channel.label || key;
      log(`[ВЕНТ] ${group.name}:${label} значение=${value} активен=${active}`);
    }
  });

  const speedLevel = applyFanState(group, activeCount, state, skipDelay);

  if (config.logging?.ventilation) {
    log(`[ВЕНТ] ${group.name} активных=${activeCount} скорость=${speedLevel}`);
  }
}

// Одиночная группа: один датчик управляет одним реле вентилятора.
function updateSingleGroup(group) {
  if (!group) return;
  const threshold = getThreshold(group.threshold);
  const state = getGroupState(group.name || "single");
  const sensor = group.sensor || {};
  const value = readNumber(sensor.dev, sensor.control);
  const prev = state.singleActive;
  const active = applyHysteresis(prev, value, threshold);
  state.singleActive = active;

  if (group.fan) setControl(group.fan, active);

  if (config.logging?.ventilation) {
    log(`[ВЕНТ] ${group.name} активен=${active} значение=${value}`);
  }
}

function evaluateAll(opts = {}) {
  updateMultiGroup(config.ventilation?.bedrooms, opts);
  updateMultiGroup(config.ventilation?.bathrooms, opts);
  updateSingleGroup(config.ventilation?.living);
}

function collectWhenChanged() {
  const list = [];
  const addSensor = (sensor) => {
    if (!sensor?.dev || !sensor?.control) return;
    list.push(`${sensor.dev}/${sensor.control}`);
  };

  const ventilation = config.ventilation || {};
  [ventilation.bedrooms, ventilation.bathrooms].forEach((group) => {
    (group?.channels || []).forEach((channel) => addSensor(channel.sensor));
  });
  if (ventilation.living?.sensor) addSensor(ventilation.living.sensor);

  return list;
}

defineRule("ventilation", {
  whenChanged: collectWhenChanged(),
  then: function () {
    evaluateAll();
  }
});

// Самотест имитирует значения датчиков и проверяет выходы без внешних инструментов.
function selfTest(opts = {}) {
  if (!config.logging?.selfTest) return { passed: 0, failed: 0 };
  selfTestMode = true;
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
      `[САМОТЕСТ][ВЕНТ] ${prefix} ${label} (получено ${actual}, ожидается ${expected})`
    );
    if (pass) results.passed += 1;
    else results.failed += 1;
  };

  function readBool(target) {
    if (!target?.dev || !target?.control) return false;
    return !!dev[target.dev][target.control];
  }

  function readValve(group, channel) {
    const valve = resolveValve(group, channel.valve);
    if (!valve) return false;
    const key = getValveKey(valve);
    if (key && Object.prototype.hasOwnProperty.call(valveState, key)) {
      return !!valveState[key];
    }
    if (valve.control) return readBool(valve);
    return false;
  }

  function checkMulti(group, activeIdxs) {
    if (!group) return;
    const activeSet = new Set(activeIdxs);
    (group.channels || []).forEach((channel, idx) => {
      if (!channel.valve) return;
      const label = `${group.name}:${channel.id || idx}:valve`;
      ok(label, readValve(group, channel), activeSet.has(idx));
    });

    const fan = group.fan;
    if (!fan?.dev || !Array.isArray(fan.speeds)) return;
    const expectedSpeed = Math.min(activeIdxs.length, fan.speeds.length);
    fan.speeds.forEach((control, idx) => {
      const label = `${group.name}:fan:${idx + 1}`;
      const mode = fan.mode || "exclusive";
      const expected =
        mode === "stacked" ? idx < expectedSpeed : idx === expectedSpeed - 1;
      ok(label, readBool({ dev: fan.dev, control }), expected);
    });
  }

  function checkSingle(group, expectedActive) {
    if (!group?.fan) return;
    ok(`${group.name}:fan`, readBool(group.fan), expectedActive);
  }

  function runMulti(group) {
    if (!group) return;
    const threshold = getThreshold(group.threshold) || {};
    if (typeof threshold.on !== "number" || typeof threshold.off !== "number") {
      log(`[САМОТЕСТ][ВЕНТ] пропуск ${group.name} некорректная уставка`);
      return;
    }
    const offValue = threshold.direction === "above" ? threshold.off - 50 : threshold.off + 1;
    const onValue = threshold.direction === "above" ? threshold.on + 50 : threshold.on - 1;

    (group.channels || []).forEach((ch) => simulate(ch.sensor.dev, ch.sensor.control, offValue));
    checkMulti(group, []);

    if ((group.channels || []).length > 0) {
      simulate(group.channels[0].sensor.dev, group.channels[0].sensor.control, onValue);
      checkMulti(group, [0]);
    }
    if ((group.channels || []).length > 1) {
      simulate(group.channels[1].sensor.dev, group.channels[1].sensor.control, onValue);
      checkMulti(group, [0, 1]);
    }
    if ((group.channels || []).length > 2) {
      simulate(group.channels[2].sensor.dev, group.channels[2].sensor.control, onValue);
      checkMulti(group, [0, 1, 2]);
    }

    (group.channels || []).forEach((ch) => simulate(ch.sensor.dev, ch.sensor.control, offValue));
    checkMulti(group, []);
  }

  function runSingle(group) {
    if (!group) return;
    const threshold = getThreshold(group.threshold) || {};
    if (typeof threshold.on !== "number" || typeof threshold.off !== "number") {
      log(`[САМОТЕСТ][ВЕНТ] пропуск ${group.name} некорректная уставка`);
      return;
    }
    const offValue = threshold.direction === "above" ? threshold.off - 50 : threshold.off + 1;
    const onValue = threshold.direction === "above" ? threshold.on + 50 : threshold.on - 1;

    simulate(group.sensor.dev, group.sensor.control, offValue);
    checkSingle(group, false);
    simulate(group.sensor.dev, group.sensor.control, onValue);
    checkSingle(group, true);
    simulate(group.sensor.dev, group.sensor.control, offValue);
    checkSingle(group, false);
  }

  try {
    runMulti(config.ventilation?.bedrooms);
    runMulti(config.ventilation?.bathrooms);
    runSingle(config.ventilation?.living);
  } finally {
    selfTestMode = false;
  }

  log(
    `[САМОТЕСТ][ВЕНТ] завершен успешно=${results.passed} ошибок=${results.failed}`
  );
  return results;
}

module.exports = {
  evaluateAll,
  selfTest
};

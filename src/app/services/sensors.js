/**
 * Unified sensor hub.
 *
 * Bridges either real Web Bluetooth packets OR the opt-in demo simulator,
 * applies finger/grip calibration, maintains rolling history for experimental
 * tremor analysis, and runs deterministic gesture matching.
 */

import { clamp } from '../../shared/dom.js';
import { FINGERS } from '../../shared/constants.js';
import { store } from '../store.js';
import { connectGlove, disconnectGlove, setBluetoothHandlers } from './bluetooth.js';
import { setSimEmitter, startSimulator, stopSimulator } from './simulator.js';
import { analyzeTremorWindow } from './tremor.js';

const MAX_GYRO_WINDOW = 80; // ~4 seconds at 20 Hz

let latestRaw = null;
let latestCalibrated = null;
const gyroWindow = [];
const tickListeners = new Set();

let lastGestureId = null;
let lastGestureAt = 0;
let activeGestureMatch = null;

function applyCalibration(raw) {
  const cal = store.get().calibration;
  const fingers = {};
  for (const { key } of FINGERS) {
    const r = Number(raw.fingers?.[key] ?? 0);
    const min = cal.fingers?.[key]?.min ?? 0;
    const max = cal.fingers?.[key]?.max ?? 100;
    const span = max - min;
    const pct = span > 2 ? ((r - min) / span) * 100 : r;
    fingers[key] = Math.round(clamp(pct, 0, 100));
  }

  return {
    timestamp: raw.timestamp || Date.now(),
    fingers,
    grip: Number(clamp(raw.grip ?? 0, 0, 100).toFixed(1)),
    wrist: {
      pitch: Math.round(clamp(raw.wrist?.pitch ?? 0, -180, 180)),
      roll: Math.round(clamp(raw.wrist?.roll ?? 0, -180, 180)),
      yaw: Math.round(clamp(raw.wrist?.yaw ?? 0, -180, 180)),
    },
    gyro: {
      x: Number(raw.gyro?.x ?? 0),
      y: Number(raw.gyro?.y ?? 0),
      z: Number(raw.gyro?.z ?? 0),
    },
    wellness: raw.wellness || null,
  };
}

function matchConfiguredGesture(reading) {
  const gestures = store.get().gestures.filter((g) => g.enabled && g.calibrated && g.template);
  let best = null;
  let bestErr = Infinity;

  for (const g of gestures) {
    const tpl = g.template;
    const tol = g.tolerance ?? 20;

    if (tpl.wristYawMin != null && reading.wrist.yaw < tpl.wristYawMin) continue;
    if (tpl.wristRollAbsMin != null && Math.abs(reading.wrist.roll) < tpl.wristRollAbsMin) continue;

    let totalDiff = 0;
    let count = 0;
    if (tpl.fingers) {
      for (const { key } of FINGERS) {
        if (tpl.fingers[key] != null) {
          totalDiff += Math.abs(reading.fingers[key] - tpl.fingers[key]);
          count++;
        }
      }
    }
    const meanErr = count > 0 ? totalDiff / count : 0;
    if (meanErr <= tol && meanErr < bestErr) {
      bestErr = meanErr;
      best = g;
    }
  }

  activeGestureMatch = best ? { id: best.id, name: best.name, action: best.action } : null;

  // Increment usage count at most once every 2.5s per distinct trigger
  if (best && (best.id !== lastGestureId || Date.now() - lastGestureAt > 2500)) {
    lastGestureId = best.id;
    lastGestureAt = Date.now();
    store.update((s) => {
      const target = s.gestures.find((x) => x.id === best.id);
      if (target) target.usageCount = (target.usageCount || 0) + 1;
    }, 'gesture-trigger');
  } else if (!best) {
    lastGestureId = null;
  }
}

function ingestPacket(raw) {
  latestRaw = raw;
  latestCalibrated = applyCalibration(raw);

  const g = latestCalibrated.gyro;
  const mag = Math.sqrt(g.x * g.x + g.y * g.y + g.z * g.z);
  gyroWindow.push({ t: latestCalibrated.timestamp, mag, x: g.x, y: g.y, z: g.z });
  if (gyroWindow.length > MAX_GYRO_WINDOW) gyroWindow.shift();

  matchConfiguredGesture(latestCalibrated);

  for (const fn of tickListeners) {
    try {
      fn(latestCalibrated);
    } catch (err) {
      console.error('Sensor listener error:', err);
    }
  }
}

export const sensors = {
  init() {
    setBluetoothHandlers({
      onPacket: ingestPacket,
      onDisconnect: () => {
        // Clear active streaming readings on disconnect; never switch to simulator
        gyroWindow.length = 0;
        activeGestureMatch = null;
        for (const fn of tickListeners) fn(null);
      },
    });
    setSimEmitter(ingestPacket);

    if (store.get().settings.startInDemoMode) {
      this.enableDemoMode();
    }
  },

  subscribe(fn) {
    tickListeners.add(fn);
    return () => tickListeners.delete(fn);
  },

  getLatest() {
    const src = store.getRuntime().dataSource;
    if (src !== 'live' && src !== 'sim') return null;
    return latestCalibrated;
  },

  getLatestRaw() {
    const src = store.getRuntime().dataSource;
    if (src !== 'live' && src !== 'sim') return null;
    return latestRaw;
  },

  getActiveGesture() {
    const src = store.getRuntime().dataSource;
    if (src !== 'live' && src !== 'sim') return null;
    return activeGestureMatch;
  },

  getGyroWindow() {
    return gyroWindow.slice();
  },

  getTremorAnalysis() {
    const src = store.getRuntime().dataSource;
    if (src !== 'live' && src !== 'sim') return null;
    return analyzeTremorWindow(gyroWindow);
  },

  async connectLiveDevice() {
    // Stop demo mode before attempting real Bluetooth connection
    stopSimulator();
    gyroWindow.length = 0;
    const ok = await connectGlove();
    return ok;
  },

  disconnectLiveDevice() {
    disconnectGlove();
  },

  enableDemoMode() {
    // If live BLE is connected, disconnect cleanly first
    if (store.getRuntime().bluetoothState === 'connected') {
      disconnectGlove();
    }
    gyroWindow.length = 0;
    store.setRuntime(
      {
        dataSource: 'sim',
        deviceName: 'Simulated Glove (Demo)',
        deviceBattery: null,
        lastSyncedAt: Date.now(),
      },
      'connection'
    );
    startSimulator();
  },

  stopDemoMode() {
    stopSimulator();
    gyroWindow.length = 0;
    latestRaw = null;
    latestCalibrated = null;
    activeGestureMatch = null;
    store.setRuntime(
      {
        dataSource: 'none',
        deviceName: null,
        deviceBattery: null,
      },
      'connection'
    );
    for (const fn of tickListeners) fn(null);
  },
};

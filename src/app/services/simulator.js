/**
 * Explicit Demo Simulator for college demonstrations and UI testing without hardware.
 *
 * Only runs when the user explicitly starts demo mode. Never silently replaces live hardware.
 */

import { clamp } from '../../shared/dom.js';

const PRESETS = {
  rest: {
    label: 'Relaxed open hand',
    fingers: { thumb: 14, index: 12, middle: 12, ring: 14, little: 16 },
    grip: 3.5,
    wrist: { pitch: 0, roll: 0, yaw: 0 },
  },
  pinch: {
    label: 'Thumb-index pinch',
    fingers: { thumb: 68, index: 76, middle: 18, ring: 16, little: 18 },
    grip: 14.0,
    wrist: { pitch: 6, roll: 12, yaw: 0 },
  },
  fist: {
    label: 'Closed grip (fist)',
    fingers: { thumb: 70, index: 88, middle: 90, ring: 86, little: 82 },
    grip: 34.0,
    wrist: { pitch: -4, roll: 4, yaw: 0 },
  },
  supinated: {
    label: 'Wrist supinated (palm up)',
    fingers: { thumb: 20, index: 22, middle: 20, ring: 22, little: 24 },
    grip: 6.0,
    wrist: { pitch: 5, roll: 64, yaw: 0 },
  },
  swipe: {
    label: 'Swipe right motion',
    fingers: { thumb: 15, index: 12, middle: 12, ring: 14, little: 16 },
    grip: 3.0,
    wrist: { pitch: 0, roll: 0, yaw: 44 },
  },
  thumbsUp: {
    label: 'Thumbs up',
    fingers: { thumb: 10, index: 86, middle: 88, ring: 85, little: 82 },
    grip: 22.0,
    wrist: { pitch: 8, roll: 20, yaw: 0 },
  },
};

const simState = {
  running: false,
  timer: null,
  phase: 0,
  manualFingers: { thumb: 18, index: 24, middle: 16, ring: 18, little: 20 },
  manualGrip: 9.0,
  manualWrist: { pitch: 2, roll: 8, yaw: 0 },
  tremorEnabled: false,
  tremorFreqHz: 5.5,
  tremorAmplitudeDeg: 22,
  autoExerciseMotion: false,
  wellness: {
    heartRateBpm: 72,
    skinTempC: 36.4,
    steps: 4120,
    caloriesKcal: 185,
  },
};

let emitFn = null;

export function getSimPresets() {
  return PRESETS;
}

export function getSimState() {
  return simState;
}

export function setSimEmitter(fn) {
  emitFn = fn;
}

export function applySimPreset(key) {
  const p = PRESETS[key];
  if (!p) return;
  simState.manualFingers = { ...p.fingers };
  simState.manualGrip = p.grip;
  simState.manualWrist = { ...p.wrist };
  emitSample();
}

export function setSimFinger(key, value) {
  simState.manualFingers[key] = clamp(value, 0, 100);
  // Estimate proportional grip unless manually overridden separately
  const avg =
    (simState.manualFingers.index +
      simState.manualFingers.middle +
      simState.manualFingers.ring +
      simState.manualFingers.little) /
    4;
  simState.manualGrip = Number((avg * 0.4).toFixed(1));
  emitSample();
}

export function setSimGrip(value) {
  simState.manualGrip = clamp(value, 0, 50);
  emitSample();
}

export function setSimWrist(axis, value) {
  simState.manualWrist[axis] = clamp(value, -90, 90);
  emitSample();
}

export function setSimTremor({ enabled, freqHz, amplitudeDeg }) {
  if (typeof enabled === 'boolean') simState.tremorEnabled = enabled;
  if (freqHz != null) simState.tremorFreqHz = clamp(freqHz, 3, 10);
  if (amplitudeDeg != null) simState.tremorAmplitudeDeg = clamp(amplitudeDeg, 6, 40);
}

export function setSimAutoMotion(enabled) {
  simState.autoExerciseMotion = Boolean(enabled);
}

function emitSample() {
  if (!simState.running || !emitFn) return;
  const dt = 0.05; // 20 Hz sample rate
  simState.phase += dt;

  const t = simState.phase;
  const fingers = { ...simState.manualFingers };
  let grip = simState.manualGrip;
  const wrist = { ...simState.manualWrist };

  if (simState.autoExerciseMotion) {
    // Smooth periodic exercise cycle (~0.25 Hz, 4s per rep) for unattended demos
    const wave = (Math.sin(2 * Math.PI * 0.25 * t - Math.PI / 2) + 1) / 2;
    fingers.thumb = clamp(Math.round(14 + wave * 58), 0, 100);
    fingers.index = clamp(Math.round(12 + wave * 68), 0, 100);
    fingers.middle = clamp(Math.round(12 + wave * 60), 0, 100);
    fingers.ring = clamp(Math.round(14 + wave * 55), 0, 100);
    fingers.little = clamp(Math.round(16 + wave * 50), 0, 100);
    grip = Number((4 + wave * 30).toFixed(1));
    wrist.roll = Math.round(wave * 65);
  }

  // Gyroscope angular velocity (°/s): small resting micro-noise + optional periodic tremor
  let gx = (Math.sin(t * 1.7) * 0.8);
  let gy = (Math.cos(t * 1.3) * 0.8);
  let gz = (Math.sin(t * 1.1) * 0.6);

  if (simState.tremorEnabled) {
    const omega = 2 * Math.PI * simState.tremorFreqHz;
    gx += Math.sin(omega * t) * simState.tremorAmplitudeDeg;
    gy += Math.cos(omega * t + 0.4) * (simState.tremorAmplitudeDeg * 0.65);
  }

  // Gentle simulated wellness drift (only shown if user enables demo wristband section)
  simState.wellness.heartRateBpm = Math.round(72 + Math.sin(t * 0.3) * 3);

  emitFn({
    timestamp: Date.now(),
    fingers,
    grip,
    wrist,
    gyro: {
      x: Number(gx.toFixed(1)),
      y: Number(gy.toFixed(1)),
      z: Number(gz.toFixed(1)),
    },
    battery: null,
    wellness: { ...simState.wellness },
  });
}

export function startSimulator() {
  if (simState.running) return;
  simState.running = true;
  emitSample();
  simState.timer = setInterval(emitSample, 50); // 20 Hz
}

export function stopSimulator() {
  simState.running = false;
  if (simState.timer) {
    clearInterval(simState.timer);
    simState.timer = null;
  }
}

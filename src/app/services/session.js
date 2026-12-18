/**
 * Rehabilitation session runner.
 *
 * Manages active exercise timing, sensor-driven repetition detection,
 * manual rep logging (for accessibility / when no sensor is attached),
 * automatic pause if a live Bluetooth glove disconnects, and saving
 * completed session records.
 */

import { getExerciseById } from '../data/exercises.js';
import { store } from '../store.js';
import { sensors } from './sensors.js';

const sessionState = {
  status: 'idle', // 'idle' | 'running' | 'paused' | 'completed'
  pauseReason: '',
  exercise: null,
  planItem: null,
  startedAt: null,
  elapsedSec: 0,
  repsCompleted: 0,
  repsTarget: 8,
  targetValue: 70,
  isDemoTarget: true,
  inRepZone: false,
  currentMetric: null,
  peakFlexPct: 0,
  flexSum: 0,
  flexSamples: 0,
  peakGripN: 0,
  minWristRoll: null,
  maxWristRoll: null,
  completedSummary: null,
  sourceAtStart: 'none',
};

let timerId = null;
let unsubSensors = null;
let unsubStore = null;
const listeners = new Set();

function emit() {
  for (const fn of listeners) {
    try {
      fn(sessionState);
    } catch (err) {
      console.error('Session listener error:', err);
    }
  }
}

export function extractExerciseMetric(exercise, reading) {
  if (!exercise || !reading) return null;
  if (exercise.metricType === 'finger') {
    return reading.fingers[exercise.metricKey] ?? 0;
  }
  if (exercise.metricType === 'grip') {
    return reading.grip ?? 0;
  }
  if (exercise.metricType === 'wrist') {
    return Math.abs(reading.wrist[exercise.metricKey] ?? 0);
  }
  if (exercise.metricType === 'avgFinger') {
    const f = reading.fingers;
    return Math.round((f.index + f.middle + f.ring + f.little) / 4);
  }
  return 0;
}

function onSensorReading(reading) {
  if (sessionState.status !== 'running') return;
  if (!reading) return;

  const ex = sessionState.exercise;
  const f = reading.fingers;
  const avgFlex = (f.thumb + f.index + f.middle + f.ring + f.little) / 5;
  const maxFinger = Math.max(f.thumb, f.index, f.middle, f.ring, f.little);

  sessionState.peakFlexPct = Math.max(sessionState.peakFlexPct, Math.round(maxFinger));
  sessionState.flexSum += avgFlex;
  sessionState.flexSamples += 1;
  sessionState.peakGripN = Math.max(sessionState.peakGripN, reading.grip);

  const roll = reading.wrist.roll;
  if (sessionState.minWristRoll === null || roll < sessionState.minWristRoll) {
    sessionState.minWristRoll = roll;
  }
  if (sessionState.maxWristRoll === null || roll > sessionState.maxWristRoll) {
    sessionState.maxWristRoll = roll;
  }

  const metric = extractExerciseMetric(ex, reading);
  sessionState.currentMetric = metric;

  // Hysteresis-based repetition detection: enter zone >= target, complete rep when returning <= restThreshold
  if (!sessionState.inRepZone && metric >= sessionState.targetValue) {
    sessionState.inRepZone = true;
  } else if (sessionState.inRepZone && metric <= ex.restThreshold) {
    sessionState.inRepZone = false;
    sessionState.repsCompleted += 1;
  }

  emit();
}

function onStoreChange(topic) {
  if (topic !== 'connection') return;
  const rt = store.getRuntime();
  if (sessionState.status === 'running' && sessionState.sourceAtStart === 'live' && rt.dataSource === 'disconnected') {
    pauseSession('Glove disconnected. Reconnect the device before resuming.');
  }
}

function stopLoops() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}

export function startSession(exerciseId) {
  const exercise = getExerciseById(exerciseId);
  const planItem = store.get().assignedPlan.find((p) => p.exerciseId === exercise.id) || null;
  const rt = store.getRuntime();

  stopLoops();

  Object.assign(sessionState, {
    status: 'running',
    pauseReason: '',
    exercise,
    planItem,
    startedAt: new Date().toISOString(),
    elapsedSec: 0,
    repsCompleted: 0,
    repsTarget: planItem?.targetReps ?? exercise.defaultReps,
    targetValue: planItem?.targetValue ?? exercise.defaultTarget,
    isDemoTarget: planItem ? Boolean(planItem.isDemoTarget) : true,
    inRepZone: false,
    currentMetric: null,
    peakFlexPct: 0,
    flexSum: 0,
    flexSamples: 0,
    peakGripN: 0,
    minWristRoll: null,
    maxWristRoll: null,
    completedSummary: null,
    sourceAtStart: rt.dataSource,
  });

  if (!unsubSensors) unsubSensors = sensors.subscribe(onSensorReading);
  if (!unsubStore) unsubStore = store.subscribe(onStoreChange);

  timerId = setInterval(() => {
    if (sessionState.status === 'running') {
      sessionState.elapsedSec += 1;
      emit();
    }
  }, 1000);

  emit();
}

export function pauseSession(reason = '') {
  if (sessionState.status !== 'running') return;
  sessionState.status = 'paused';
  sessionState.pauseReason = reason;
  emit();
}

export function resumeSession() {
  if (sessionState.status !== 'paused') return;
  sessionState.status = 'running';
  sessionState.pauseReason = '';
  emit();
}

export function logManualRep() {
  if (sessionState.status !== 'running' && sessionState.status !== 'paused') return;
  sessionState.repsCompleted += 1;
  emit();
}

export function endSession(saveRecord = true) {
  stopLoops();
  const ex = sessionState.exercise;
  const rt = store.getRuntime();

  const wristRange =
    sessionState.minWristRoll !== null && sessionState.maxWristRoll !== null
      ? Math.round(Math.abs(sessionState.maxWristRoll - sessionState.minWristRoll))
      : 0;

  const avgFlexPct =
    sessionState.flexSamples > 0 ? Math.round(sessionState.flexSum / sessionState.flexSamples) : 0;

  const sourceLabel =
    sessionState.sourceAtStart === 'live'
      ? 'recorded'
      : sessionState.sourceAtStart === 'sim' || rt.dataSource === 'sim'
      ? 'simulated'
      : 'manual';

  const record = ex
    ? {
        id: `sess-${Date.now()}`,
        patientId: 'self',
        exerciseId: ex.id,
        exerciseName: ex.name,
        startedAt: sessionState.startedAt,
        completedAt: new Date().toISOString(),
        durationSec: Math.max(1, sessionState.elapsedSec),
        repsCompleted: sessionState.repsCompleted,
        repsTarget: sessionState.repsTarget,
        peakFlexPct: sessionState.peakFlexPct,
        avgFlexPct,
        peakGripN: Number(sessionState.peakGripN.toFixed(1)),
        wristRangeDeg: wristRange,
        source: sourceLabel,
      }
    : null;

  if (saveRecord && record && (record.durationSec >= 3 || record.repsCompleted > 0)) {
    store.update((s) => {
      s.sessions.push(record);
    }, 'sessions');
    sessionState.completedSummary = record;
    sessionState.status = 'completed';
  } else {
    sessionState.completedSummary = null;
    sessionState.status = 'idle';
  }
  emit();
}

export function resetSessionToIdle() {
  stopLoops();
  sessionState.status = 'idle';
  sessionState.completedSummary = null;
  emit();
}

export function getSessionState() {
  return sessionState;
}

export function subscribeSession(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

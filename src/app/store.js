// Centralized application state with localStorage persistence for user data
// and ephemeral runtime state for device connections and active sessions.

import { DEFAULT_GESTURES } from './data/gestures.js';
import { createDemoPatients, createDemoSessions } from './data/demoData.js';

const STORAGE_KEY = 'neurolink.v2.state';

function createDefaultPlan() {
  return [
    {
      exerciseId: 'finger-opposition',
      targetReps: 8,
      targetValue: 70,
      note: 'Demo target. Adjust with your physiotherapist if needed.',
      isDemoTarget: true,
    },
    {
      exerciseId: 'grip-strength',
      targetReps: 10,
      targetValue: 28,
      note: 'Demo target. Keep grip steady without straining the wrist.',
      isDemoTarget: true,
    },
    {
      exerciseId: 'wrist-supination',
      targetReps: 12,
      targetValue: 55,
      note: 'Demo target. Rotate forearm smoothly with elbow supported.',
      isDemoTarget: true,
    },
  ];
}

function createDefaultCalibration() {
  return {
    calibratedAt: null,
    source: null,
    fingers: {
      thumb: { min: 0, max: 100 },
      index: { min: 0, max: 100 },
      middle: { min: 0, max: 100 },
      ring: { min: 0, max: 100 },
      little: { min: 0, max: 100 },
    },
    gripMaxN: 50,
  };
}

function createDefaultPersistedState() {
  return {
    version: 2,
    role: 'patient', // 'patient' | 'therapist' (demo role view)
    profile: {
      name: 'Alex Morgan',
      patientCode: 'NL-1001',
      affectedHand: 'Right hand',
      therapistName: 'Dr. R. Subramanian, PT',
      therapistEmail: '',
    },
    settings: {
      theme: 'light', // 'light' | 'dark'
      textSize: 'default', // 'default' | 'large' | 'larger'
      motion: 'system', // 'system' | 'reduce' | 'full'
      startInDemoMode: false,
      showWellnessDemo: false,
      hapticFeedback: true,
      remindersEnabled: true,
      demoDataLoaded: true,
      gameHighScore: Number(localStorage.getItem('neurolink_highscore') || 0),
    },
    calibration: createDefaultCalibration(),
    assignedPlan: createDefaultPlan(),
    therapistNotes: [
      {
        id: 'note-welcome',
        author: 'Dr. R. Subramanian, PT',
        createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        text: 'Sample therapist note (demo data): Focus on full finger extension between repetitions and rest for two minutes between exercises.',
        source: 'demo',
      },
    ],
    sessions: createDemoSessions(),
    demoPatients: createDemoPatients(),
    gestures: DEFAULT_GESTURES.map((g) => ({ ...g })),
    reminders: [
      { id: 'rem-1', label: 'Morning hand exercises', time: '09:30', enabled: true },
      { id: 'rem-2', label: 'Afternoon grip practice', time: '16:00', enabled: true },
    ],
  };
}

function loadPersisted() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultPersistedState();
    const parsed = JSON.parse(raw);
    const defaults = createDefaultPersistedState();
    return {
      ...defaults,
      ...parsed,
      profile: { ...defaults.profile, ...(parsed.profile || {}) },
      settings: { ...defaults.settings, ...(parsed.settings || {}) },
      calibration: { ...defaults.calibration, ...(parsed.calibration || {}) },
      assignedPlan: Array.isArray(parsed.assignedPlan) ? parsed.assignedPlan : defaults.assignedPlan,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : defaults.sessions,
      demoPatients: Array.isArray(parsed.demoPatients) ? parsed.demoPatients : defaults.demoPatients,
      gestures: Array.isArray(parsed.gestures) ? parsed.gestures : defaults.gestures,
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : defaults.reminders,
      therapistNotes: Array.isArray(parsed.therapistNotes) ? parsed.therapistNotes : defaults.therapistNotes,
    };
  } catch {
    return createDefaultPersistedState();
  }
}

const persisted = loadPersisted();

const runtime = {
  // 'none' | 'live' | 'sim' | 'disconnected'
  dataSource: 'none',
  // Bluetooth states: 'idle' | 'unavailable' | 'permission-denied' | 'searching' | 'connecting' | 'connected' | 'disconnected' | 'failed' | 'no-devices'
  bluetoothState: typeof navigator !== 'undefined' && navigator.bluetooth ? 'idle' : 'unavailable',
  bluetoothMessage: '',
  deviceName: null,
  deviceBattery: null,
  lastSyncedAt: null,
  activeBanner: null, // { tone, title, text }
};

const listeners = new Set();

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function notify(topic = '*') {
  for (const fn of listeners) {
    try {
      fn(topic);
    } catch (err) {
      console.error('Store listener error:', err);
    }
  }
}

export const store = {
  get() {
    return persisted;
  },
  getRuntime() {
    return runtime;
  },
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  update(mutator, topic = '*') {
    mutator(persisted);
    persist();
    notify(topic);
  },
  setRuntime(patch, topic = 'runtime') {
    Object.assign(runtime, patch);
    notify(topic);
  },
  getAllPatients() {
    const selfSessions = persisted.sessions;
    const selfPatient = {
      id: 'self',
      name: persisted.profile.name,
      code: persisted.profile.patientCode,
      hand: persisted.profile.affectedHand,
      status: runtime.dataSource === 'live' ? 'Connected' : 'Active',
      source: 'local',
      assignedPlan: persisted.assignedPlan,
      notes: persisted.therapistNotes,
      sessions: selfSessions,
    };
    return [selfPatient, ...(persisted.settings.demoDataLoaded ? persisted.demoPatients : [])];
  },
  getPatientById(id) {
    return this.getAllPatients().find((p) => p.id === id) || null;
  },
  toggleDemoData(load) {
    this.update((s) => {
      s.settings.demoDataLoaded = load;
      if (load) {
        const existingIds = new Set(s.sessions.map((x) => x.id));
        for (const ds of createDemoSessions()) {
          if (!existingIds.has(ds.id)) s.sessions.push(ds);
        }
        if (!s.demoPatients.length) s.demoPatients = createDemoPatients();
      } else {
        s.sessions = s.sessions.filter((x) => x.source !== 'demo');
        s.therapistNotes = s.therapistNotes.filter((n) => n.source !== 'demo');
      }
    }, 'sessions');
  },
  resetAll() {
    localStorage.removeItem(STORAGE_KEY);
    const fresh = createDefaultPersistedState();
    Object.keys(persisted).forEach((k) => delete persisted[k]);
    Object.assign(persisted, fresh);
    persist();
    notify('reset');
  },
  exportData() {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        application: 'NEUROLINK Research Prototype',
        data: persisted,
      },
      null,
      2
    );
  },
  importData(jsonText) {
    const parsed = JSON.parse(jsonText);
    const payload = parsed.data || parsed;
    if (!payload || typeof payload !== 'object' || !payload.profile) {
      throw new Error('File does not match the NEUROLINK export format.');
    }
    const defaults = createDefaultPersistedState();
    const merged = {
      ...defaults,
      ...payload,
      profile: { ...defaults.profile, ...(payload.profile || {}) },
      settings: { ...defaults.settings, ...(payload.settings || {}) },
    };
    Object.keys(persisted).forEach((k) => delete persisted[k]);
    Object.assign(persisted, merged);
    persist();
    notify('import');
  },
};

/** Applies theme, text size and motion preferences to the document root. */
export function applyPreferences() {
  const { theme, textSize, motion } = store.get().settings;
  const root = document.documentElement;
  if (theme === 'dark') root.setAttribute('data-theme', 'dark');
  else root.removeAttribute('data-theme');

  if (textSize && textSize !== 'default') root.setAttribute('data-text-size', textSize);
  else root.removeAttribute('data-text-size');

  if (motion && motion !== 'system') root.setAttribute('data-motion', motion);
  else root.removeAttribute('data-motion');
}

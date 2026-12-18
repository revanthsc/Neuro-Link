// Domain constants shared across the application.

export const FINGERS = [
  { key: 'thumb', label: 'Thumb', short: 'Thumb' },
  { key: 'index', label: 'Index finger', short: 'Index' },
  { key: 'middle', label: 'Middle finger', short: 'Middle' },
  { key: 'ring', label: 'Ring finger', short: 'Ring' },
  { key: 'little', label: 'Little finger', short: 'Little' },
];

export const DISCLAIMER_TEXT =
  'NEUROLINK is a rehabilitation research prototype. It is not a clinically validated diagnostic device or a substitute for professional medical advice.';

export const DATA_SOURCES = {
  live: { key: 'live', label: 'Live device data', short: 'Live device', icon: 'bluetooth' },
  sim: { key: 'sim', label: 'Simulated data (demo mode)', short: 'Simulated data', icon: 'flask' },
  disconnected: { key: 'disconnected', label: 'Device disconnected', short: 'Disconnected', icon: 'bluetooth-off' },
  none: { key: 'none', label: 'No data source active', short: 'Not connected', icon: 'radio' },
};

export const GESTURE_ACTIONS = [
  { value: 'pause-play', label: 'Pause or resume media' },
  { value: 'next-item', label: 'Next item or slide' },
  { value: 'previous-item', label: 'Previous item or slide' },
  { value: 'scroll-down', label: 'Scroll page down' },
  { value: 'confirm', label: 'Confirm selection' },
  { value: 'none', label: 'Log gesture only (no action)' },
];

export const ROLE_VIEWS = {
  patient: 'Patient view',
  therapist: 'Therapist view',
};

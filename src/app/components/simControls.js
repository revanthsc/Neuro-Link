/**
 * Simulation / Testing Controls Panel (Demo mode only).
 *
 * Explicitly separated from real hardware measurements with a dashed border
 * and clear "Demo mode" labelling. Provides both sliders and accessible
 * step (− / +) buttons so users with motor impairments never have to drag.
 */

import { esc } from '../../shared/dom.js';
import { FINGERS } from '../../shared/constants.js';
import { icon } from '../../shared/icons.js';
import { store } from '../store.js';
import { sensors } from '../services/sensors.js';
import {
  applySimPreset,
  getSimPresets,
  getSimState,
  setSimAutoMotion,
  setSimFinger,
  setSimGrip,
  setSimTremor,
  setSimWrist,
} from '../services/simulator.js';

export function renderSimControlsPanel() {
  const rt = store.getRuntime();
  if (rt.dataSource !== 'sim') return '';

  const sim = getSimState();
  const presets = getSimPresets();

  const presetButtons = Object.entries(presets)
    .map(
      ([key, p]) =>
        `<button type="button" class="btn btn-secondary btn-sm" data-sim-preset="${key}">${esc(p.label)}</button>`
    )
    .join('');

  const fingerControls = FINGERS.map(
    ({ key, label }) => `
      <div class="sim-row">
        <label for="sim-f-${key}">${esc(label)}</label>
        <button type="button" class="btn btn-secondary btn-icon btn-sm" data-sim-step-finger="${key}" data-delta="-10" aria-label="Decrease ${esc(label)} flexion by 10%">
          ${icon('minus', { size: 14 })}
        </button>
        <input type="range" id="sim-f-${key}" min="0" max="100" step="1" value="${sim.manualFingers[key]}" data-sim-finger="${key}" />
        <button type="button" class="btn btn-secondary btn-icon btn-sm" data-sim-step-finger="${key}" data-delta="10" aria-label="Increase ${esc(label)} flexion by 10%">
          ${icon('plus', { size: 14 })}
        </button>
        <output for="sim-f-${key}" data-sim-out-finger="${key}">${sim.manualFingers[key]}%</output>
      </div>
    `
  ).join('');

  return `
    <section class="panel panel-demo no-print" data-sim-panel aria-labelledby="sim-panel-heading">
      <div class="panel-header">
        <div>
          <h2 class="panel-title" id="sim-panel-heading">Simulation controls (demo mode)</h2>
          <p class="hint">Manual test inputs for demonstration without an ESP32 glove. Use presets or step buttons instead of dragging.</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-sim-stop>Stop demo mode</button>
      </div>
      <div class="panel-body stack-sm">
        <div>
          <div class="sensor-group-title">Quick hand postures</div>
          <div class="sim-presets">${presetButtons}</div>
        </div>

        <div class="sim-sliders">
          ${fingerControls}

          <div class="sim-row">
            <label for="sim-grip">Grip pressure</label>
            <button type="button" class="btn btn-secondary btn-icon btn-sm" data-sim-step-grip="-5" aria-label="Decrease grip pressure by 5 N">
              ${icon('minus', { size: 14 })}
            </button>
            <input type="range" id="sim-grip" min="0" max="50" step="0.5" value="${sim.manualGrip}" data-sim-grip />
            <button type="button" class="btn btn-secondary btn-icon btn-sm" data-sim-step-grip="5" aria-label="Increase grip pressure by 5 N">
              ${icon('plus', { size: 14 })}
            </button>
            <output for="sim-grip" data-sim-out-grip>${sim.manualGrip.toFixed(1)} N</output>
          </div>

          <div class="sim-row">
            <label for="sim-roll">Wrist roll</label>
            <button type="button" class="btn btn-secondary btn-icon btn-sm" data-sim-step-roll="-15" aria-label="Decrease wrist roll by 15 degrees">
              ${icon('minus', { size: 14 })}
            </button>
            <input type="range" id="sim-roll" min="-90" max="90" step="1" value="${sim.manualWrist.roll}" data-sim-roll />
            <button type="button" class="btn btn-secondary btn-icon btn-sm" data-sim-step-roll="15" aria-label="Increase wrist roll by 15 degrees">
              ${icon('plus', { size: 14 })}
            </button>
            <output for="sim-roll" data-sim-out-roll>${sim.manualWrist.roll}°</output>
          </div>
        </div>

        <div class="toolbar">
          <label class="check check-inline">
            <input type="checkbox" data-sim-auto ${sim.autoExerciseMotion ? 'checked' : ''} />
            <span>Auto-cycle exercise motion</span>
          </label>
          <label class="check check-inline">
            <input type="checkbox" data-sim-tremor ${sim.tremorEnabled ? 'checked' : ''} />
            <span>Inject simulated 5.5 Hz tremor (testing)</span>
          </label>
        </div>
      </div>
    </section>
  `;
}

export function bindSimControls(rootEl) {
  const panel = rootEl?.querySelector('[data-sim-panel]');
  if (!panel) return;

  const syncInputs = () => {
    const sim = getSimState();
    for (const { key } of FINGERS) {
      const inp = panel.querySelector(`[data-sim-finger="${key}"]`);
      const out = panel.querySelector(`[data-sim-out-finger="${key}"]`);
      if (inp) inp.value = String(sim.manualFingers[key]);
      if (out) out.textContent = `${sim.manualFingers[key]}%`;
    }
    const gripInp = panel.querySelector('[data-sim-grip]');
    const gripOut = panel.querySelector('[data-sim-out-grip]');
    if (gripInp) gripInp.value = String(sim.manualGrip);
    if (gripOut) gripOut.textContent = `${sim.manualGrip.toFixed(1)} N`;

    const rollInp = panel.querySelector('[data-sim-roll]');
    const rollOut = panel.querySelector('[data-sim-out-roll]');
    if (rollInp) rollInp.value = String(sim.manualWrist.roll);
    if (rollOut) rollOut.textContent = `${sim.manualWrist.roll}°`;
  };

  panel.querySelector('[data-sim-stop]')?.addEventListener('click', () => {
    sensors.stopDemoMode();
  });

  panel.querySelectorAll('[data-sim-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSimAutoMotion(false);
      const autoBox = panel.querySelector('[data-sim-auto]');
      if (autoBox) autoBox.checked = false;
      applySimPreset(btn.dataset.simPreset);
      syncInputs();
    });
  });

  panel.querySelectorAll('[data-sim-finger]').forEach((inp) => {
    inp.addEventListener('input', () => {
      setSimFinger(inp.dataset.simFinger, Number(inp.value));
      syncInputs();
    });
  });

  panel.querySelectorAll('[data-sim-step-finger]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.simStepFinger;
      const delta = Number(btn.dataset.delta);
      const cur = getSimState().manualFingers[key];
      setSimFinger(key, cur + delta);
      syncInputs();
    });
  });

  panel.querySelector('[data-sim-grip]')?.addEventListener('input', (e) => {
    setSimGrip(Number(e.target.value));
    syncInputs();
  });

  panel.querySelectorAll('[data-sim-step-grip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSimGrip(getSimState().manualGrip + Number(btn.dataset.simStepGrip));
      syncInputs();
    });
  });

  panel.querySelector('[data-sim-roll]')?.addEventListener('input', (e) => {
    setSimWrist('roll', Number(e.target.value));
    syncInputs();
  });

  panel.querySelectorAll('[data-sim-step-roll]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSimWrist('roll', getSimState().manualWrist.roll + Number(btn.dataset.simStepRoll));
      syncInputs();
    });
  });

  panel.querySelector('[data-sim-auto]')?.addEventListener('change', (e) => {
    setSimAutoMotion(e.target.checked);
  });

  panel.querySelector('[data-sim-tremor]')?.addEventListener('change', (e) => {
    setSimTremor({ enabled: e.target.checked, freqHz: 5.5, amplitudeDeg: 22 });
  });
}

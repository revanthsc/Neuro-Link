/**
 * Experimental movement & tremor frequency analysis panel.
 *
 * Plots recent MPU6050 gyroscope magnitude samples (°/s) and displays the
 * real Discrete Fourier Transform result from tremor.js.
 * Clearly labelled as experimental research monitoring — never a medical diagnosis.
 */

import { esc } from '../../shared/dom.js';
import { icon } from '../../shared/icons.js';
import { store } from '../store.js';
import { sensors } from '../services/sensors.js';

export function renderTremorPanel() {
  return `
    <section class="panel" data-tremor-panel aria-labelledby="tremor-panel-heading">
      <div class="panel-header">
        <div>
          <h2 class="panel-title" id="tremor-panel-heading">Experimental tremor monitoring</h2>
          <p class="hint">Frequency analysis (2–12 Hz DFT) of IMU angular velocity. Research observation only — not a medical diagnosis.</p>
        </div>
        <span class="badge">Experimental</span>
      </div>
      <div class="panel-body stack-sm">
        <div class="sparkline-box">
          <svg class="sparkline" viewBox="0 0 320 64" role="img" aria-label="Gyroscope angular velocity waveform">
            <line x1="0" y1="32" x2="320" y2="32" stroke="var(--color-border)" stroke-dasharray="3 3" />
            <path data-tremor-path d="" />
          </svg>
        </div>

        <dl class="plain">
          <div class="kv">
            <dt>Observation</dt>
            <dd data-tremor-band>No active sensor stream</dd>
          </div>
          <div class="kv">
            <dt>Dominant frequency (2–12 Hz)</dt>
            <dd data-tremor-freq>—</dd>
          </div>
          <div class="kv">
            <dt>Angular velocity (RMS)</dt>
            <dd data-tremor-rms>—</dd>
          </div>
          <div class="kv">
            <dt>Sample window</dt>
            <dd data-tremor-samples>—</dd>
          </div>
        </dl>

        <p class="hint" data-tremor-note>
          Connect the ESP32 glove or start demo mode to measure hand oscillation frequency.
        </p>
      </div>
    </section>
  `;
}

export function bindTremorPanel(rootEl) {
  const panel = rootEl?.querySelector('[data-tremor-panel]');
  if (!panel) return () => {};

  const pathEl = panel.querySelector('[data-tremor-path]');
  const bandEl = panel.querySelector('[data-tremor-band]');
  const freqEl = panel.querySelector('[data-tremor-freq]');
  const rmsEl = panel.querySelector('[data-tremor-rms]');
  const samplesEl = panel.querySelector('[data-tremor-samples]');
  const noteEl = panel.querySelector('[data-tremor-note]');

  let lastDraw = 0;

  const refresh = () => {
    const now = Date.now();
    if (now - lastDraw < 150) return;
    lastDraw = now;

    const rt = store.getRuntime();
    if (rt.dataSource !== 'live' && rt.dataSource !== 'sim') {
      if (pathEl) pathEl.setAttribute('d', '');
      if (bandEl) bandEl.textContent = 'No active sensor stream';
      if (freqEl) freqEl.textContent = '—';
      if (rmsEl) rmsEl.textContent = '—';
      if (samplesEl) samplesEl.textContent = '—';
      if (noteEl) {
        noteEl.textContent =
          'Connect the ESP32 glove or start demo mode to inspect experimental tremor frequency readings.';
      }
      return;
    }

    const win = sensors.getGyroWindow();
    const res = sensors.getTremorAnalysis();

    if (pathEl && win.length > 1) {
      const maxVal = Math.max(15, ...win.map((s) => s.mag));
      const pts = win.map((s, i) => {
        const x = (i / Math.max(1, win.length - 1)) * 320;
        const y = 60 - Math.min(1, s.mag / maxVal) * 54;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      });
      pathEl.setAttribute('d', pts.join(' '));
    }

    if (!res) return;
    if (!res.ready) {
      if (bandEl) bandEl.textContent = res.bandLabel;
      if (freqEl) freqEl.textContent = 'Collecting…';
      if (rmsEl) rmsEl.textContent = '—';
      if (samplesEl) samplesEl.textContent = `${res.sampleCount} / ${res.requiredSamples}`;
      if (noteEl) noteEl.textContent = res.note;
      return;
    }

    if (bandEl) bandEl.textContent = res.bandLabel;
    if (freqEl) freqEl.textContent = res.dominantFreqHz != null ? `${res.dominantFreqHz} Hz` : 'No clear peak';
    if (rmsEl) rmsEl.textContent = `${res.rmsDegPerSec} °/s`;
    if (samplesEl) samplesEl.textContent = `${res.sampleCount} samples (${res.sampleRateHz} Hz)`;
    if (noteEl) noteEl.textContent = res.note;
  };

  refresh();
  const unsubSensors = sensors.subscribe(refresh);
  const unsubStore = store.subscribe((topic) => {
    if (topic === 'connection') {
      lastDraw = 0;
      refresh();
    }
  });

  return () => {
    unsubSensors();
    unsubStore();
  };
}

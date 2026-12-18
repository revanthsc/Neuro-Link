/**
 * Live movement monitoring panel.
 *
 * Displays all five fingers, grip pressure (N), wrist movement (pitch, roll, yaw in °),
 * calibration status, data source badge and last-updated timestamp.
 * Shows an honest disconnected / empty prompt when no source is active.
 */

import { esc, formatTime } from '../../shared/dom.js';
import { FINGERS } from '../../shared/constants.js';
import { icon } from '../../shared/icons.js';
import { store } from '../store.js';
import { sensors } from '../services/sensors.js';
import { renderHandMarkup, updateHandSvg } from './handView.js';

export function renderLiveMonitorPanel({ showHand = true, idPrefix = 'mon', title = 'Hand movement monitoring' } = {}) {
  const cal = store.get().calibration;
  const rt = store.getRuntime();
  const isCalibrated = Boolean(cal.calibratedAt);
  const srcBadge =
    rt.dataSource === 'live'
      ? `<span class="badge badge-success">${icon('bluetooth', { size: 12 })} Live device</span>`
      : rt.dataSource === 'sim'
      ? `<span class="badge badge-warning">${icon('flask', { size: 12 })} Simulated data</span>`
      : rt.dataSource === 'disconnected'
      ? `<span class="badge badge-error">${icon('bluetooth-off', { size: 12 })} Disconnected</span>`
      : `<span class="badge">${icon('radio', { size: 12 })} No data source</span>`;

  const fingerRows = FINGERS.map(
    ({ key, label }) => `
      <div class="sensor-row">
        <span class="sensor-name">${esc(label)}</span>
        <div class="bar" role="progressbar" aria-label="${esc(label)} flexion" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-mon-bar="${key}">
          <span class="bar-fill" style="width: 0%"></span>
        </div>
        <span class="sensor-value num" data-mon-val="${key}">—</span>
      </div>
    `
  ).join('');

  return `
    <section class="panel" data-live-monitor="${idPrefix}" aria-labelledby="${idPrefix}-heading">
      <div class="panel-header">
        <div>
          <h2 class="panel-title" id="${idPrefix}-heading">${esc(title)}</h2>
          <div class="monitor-meta">
            <span>${icon('gauge', { size: 13 })} Calibration: <strong data-mon-cal>${isCalibrated ? 'Calibrated' : 'Default range (uncalibrated)'}</strong></span>
            <span>${icon('clock', { size: 13 })} Updated: <span class="num" data-mon-ts>—</span></span>
          </div>
        </div>
        <div data-mon-source-badge>${srcBadge}</div>
      </div>

      <div class="panel-body">
        <div data-mon-empty ${rt.dataSource === 'live' || rt.dataSource === 'sim' ? 'hidden' : ''}>
          <div class="empty-state">
            ${icon(rt.dataSource === 'disconnected' ? 'bluetooth-off' : 'hand', { size: 28 })}
            <h3>${rt.dataSource === 'disconnected' ? 'Smart glove disconnected' : 'No sensor stream active'}</h3>
            <p>${
              rt.dataSource === 'disconnected'
                ? 'The Bluetooth link to your glove was lost. Reconnect from My Devices or enable demo mode to inspect simulated readings.'
                : 'Connect your ESP32 rehabilitation glove over Bluetooth to see live finger, grip and wrist measurements, or start demo mode to test the interface.'
            }</p>
            <div class="empty-actions">
              <a href="#devices" class="btn btn-primary btn-sm">${icon('bluetooth', { size: 16 })} Connect glove</a>
              <button type="button" class="btn btn-secondary btn-sm" data-action="start-demo">${icon('flask', { size: 16 })} Start demo mode</button>
            </div>
          </div>
        </div>

        <div class="monitor-body ${showHand ? '' : 'no-hand'}" data-mon-active ${rt.dataSource === 'live' || rt.dataSource === 'sim' ? '' : 'hidden'}>
          ${showHand ? renderHandMarkup({ idPrefix }) : ''}
          <div>
            <div class="sensor-group-title">Finger flexion (% of calibrated range)</div>
            <div class="sensor-list">
              ${fingerRows}
              <div class="sensor-row">
                <span class="sensor-name">Grip pressure</span>
                <div class="bar" role="progressbar" aria-label="Grip pressure" aria-valuemin="0" aria-valuemax="50" aria-valuenow="0" data-mon-bar="grip">
                  <span class="bar-fill" style="width: 0%"></span>
                </div>
                <span class="sensor-value num" data-mon-val="grip">—</span>
              </div>
            </div>

            <div class="wrist-grid" aria-label="Wrist movement orientation">
              <div>
                <div class="stat-label">Wrist pitch</div>
                <div class="stat-value num" data-mon-wrist="pitch">—</div>
              </div>
              <div>
                <div class="stat-label">Wrist roll</div>
                <div class="stat-value num" data-mon-wrist="roll">—</div>
              </div>
              <div>
                <div class="stat-label">Wrist yaw</div>
                <div class="stat-value num" data-mon-wrist="yaw">—</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;
}

/**
 * Attaches live sensor + connection listeners to a rendered monitor panel.
 * Returns a cleanup function.
 */
export function bindLiveMonitor(rootEl) {
  if (!rootEl) return () => {};

  const updateConnectionView = () => {
    const rt = store.getRuntime();
    const active = rt.dataSource === 'live' || rt.dataSource === 'sim';
    const emptyEl = rootEl.querySelector('[data-mon-empty]');
    const activeEl = rootEl.querySelector('[data-mon-active]');
    const badgeEl = rootEl.querySelector('[data-mon-source-badge]');
    const calEl = rootEl.querySelector('[data-mon-cal]');

    if (emptyEl) emptyEl.hidden = active;
    if (activeEl) activeEl.hidden = !active;
    if (calEl) {
      calEl.textContent = store.get().calibration.calibratedAt
        ? 'Calibrated'
        : 'Default range (uncalibrated)';
    }
    if (badgeEl) {
      badgeEl.innerHTML =
        rt.dataSource === 'live'
          ? `<span class="badge badge-success">${icon('bluetooth', { size: 12 })} Live device</span>`
          : rt.dataSource === 'sim'
          ? `<span class="badge badge-warning">${icon('flask', { size: 12 })} Simulated data</span>`
          : rt.dataSource === 'disconnected'
          ? `<span class="badge badge-error">${icon('bluetooth-off', { size: 12 })} Disconnected</span>`
          : `<span class="badge">${icon('radio', { size: 12 })} No data source</span>`;
    }
  };

  const updateReading = (reading) => {
    const tsEl = rootEl.querySelector('[data-mon-ts]');
    if (!reading) {
      if (tsEl) tsEl.textContent = '—';
      updateHandSvg(rootEl, null);
      return;
    }

    if (tsEl) tsEl.textContent = formatTime(reading.timestamp);

    for (const { key } of FINGERS) {
      const pct = reading.fingers[key] ?? 0;
      const bar = rootEl.querySelector(`[data-mon-bar="${key}"]`);
      const val = rootEl.querySelector(`[data-mon-val="${key}"]`);
      if (bar) {
        bar.setAttribute('aria-valuenow', String(pct));
        const fill = bar.querySelector('.bar-fill');
        if (fill) fill.style.width = `${pct}%`;
      }
      if (val) val.textContent = `${pct}%`;
    }

    const gripBar = rootEl.querySelector('[data-mon-bar="grip"]');
    const gripVal = rootEl.querySelector('[data-mon-val="grip"]');
    const gripPct = Math.min(100, Math.round((reading.grip / 50) * 100));
    if (gripBar) {
      gripBar.setAttribute('aria-valuenow', String(reading.grip));
      const fill = gripBar.querySelector('.bar-fill');
      if (fill) fill.style.width = `${gripPct}%`;
    }
    if (gripVal) gripVal.textContent = `${reading.grip.toFixed(1)} N`;

    for (const axis of ['pitch', 'roll', 'yaw']) {
      const el = rootEl.querySelector(`[data-mon-wrist="${axis}"]`);
      if (el) el.textContent = `${reading.wrist[axis]}°`;
    }

    updateHandSvg(rootEl, reading);
  };

  rootEl.querySelector('[data-action="start-demo"]')?.addEventListener('click', () => {
    sensors.enableDemoMode();
  });

  updateConnectionView();
  updateReading(sensors.getLatest());

  const unsubSensors = sensors.subscribe(updateReading);
  const unsubStore = store.subscribe((topic) => {
    if (topic === 'connection' || topic === 'calibration' || topic === '*') {
      updateConnectionView();
    }
  });

  return () => {
    unsubSensors();
    unsubStore();
  };
}

// My Devices page — honest Web Bluetooth device management, sensor calibration,
// planned wristband status, demo simulator toggle and troubleshooting guide.

import { esc, formatDateTime } from '../../shared/dom.js';
import { FINGERS } from '../../shared/constants.js';
import { icon } from '../../shared/icons.js';
import { HARDWARE_CONFIG } from '../config/hardware.js';
import { store } from '../store.js';
import { isBluetoothSupported } from '../services/bluetooth.js';
import { sensors } from '../services/sensors.js';
import { openDialog, showToast } from '../components/ui.js';

const BT_STATE_META = {
  idle: { badge: '', label: 'Not connected', tone: null },
  unavailable: { badge: 'badge-warning', label: 'Bluetooth unavailable', tone: 'warning' },
  'permission-denied': { badge: 'badge-error', label: 'Permission denied', tone: 'error' },
  searching: { badge: 'badge-info', label: 'Searching for devices…', tone: 'info' },
  connecting: { badge: 'badge-info', label: 'Connecting…', tone: 'info' },
  connected: { badge: 'badge-success', label: 'Connected', tone: 'success' },
  disconnected: { badge: 'badge-error', label: 'Disconnected', tone: 'warning' },
  failed: { badge: 'badge-error', label: 'Connection failed', tone: 'error' },
  'no-devices': { badge: 'badge-warning', label: 'No devices found', tone: 'warning' },
};

export function renderDevices(container) {
  const draw = () => {
    const rt = store.getRuntime();
    const cal = store.get().calibration;
    const btSupported = isBluetoothSupported();
    const btMeta = BT_STATE_META[rt.bluetoothState] || BT_STATE_META.idle;
    const isLive = rt.dataSource === 'live';
    const isSim = rt.dataSource === 'sim';
    const isBusy = rt.bluetoothState === 'searching' || rt.bluetoothState === 'connecting';

    container.innerHTML = `
      <div class="page">
        <header class="page-header">
          <div>
            <h1 class="page-title" tabindex="-1">My Devices</h1>
            <p class="page-subtitle">Connect your ESP32 rehabilitation glove over Bluetooth, calibrate sensors or run demo mode.</p>
          </div>
        </header>

        <div class="stack">
          ${
            !btSupported
              ? `
            <div class="alert alert-warning" role="status">
              ${icon('alert', { size: 18 })}
              <div class="alert-body">
                <div class="alert-title">Web Bluetooth is unavailable in this browser</div>
                <div>Real ESP32 Bluetooth connections require a Chromium-based browser (Chrome or Edge) on desktop or Android served over HTTPS or localhost. You can still test the application using Demo mode below.</div>
              </div>
            </div>
          `
              : ''
          }

          ${
            rt.bluetoothMessage && btMeta.tone
              ? `
            <div class="alert alert-${btMeta.tone}" role="status">
              ${icon(btMeta.tone === 'success' ? 'check-circle' : btMeta.tone === 'info' ? 'info' : 'alert', { size: 18 })}
              <div class="alert-body">
                <div class="alert-title">${esc(btMeta.label)}</div>
                <div>${esc(rt.bluetoothMessage)}</div>
              </div>
            </div>
          `
              : ''
          }

          <!-- Hardware devices -->
          <section class="panel" aria-labelledby="dev-hw-h">
            <div class="panel-header">
              <div>
                <h2 class="panel-title" id="dev-hw-h">Rehabilitation hardware</h2>
                <p class="hint">Hardware connections use browser Web Bluetooth directly with the ESP32 microcontroller.</p>
              </div>
            </div>

            <!-- ESP32 Smart Glove -->
            <div class="device-row">
              <div class="device-icon ${isLive ? 'on' : ''}">${icon('hand', { size: 22 })}</div>
              <div class="device-main">
                <div class="device-name">
                  <span>${esc(isLive && rt.deviceName ? rt.deviceName : 'NEUROLINK Smart Glove (ESP32)')}</span>
                  <span class="badge ${btMeta.badge}">${esc(btMeta.label)}</span>
                </div>
                <p class="device-desc">5 flex sensors, palm grip pressure sensor and MPU6050 6-axis IMU over BLE.</p>
                <dl class="device-facts">
                  <div>
                    <dt>Battery</dt>
                    <dd>${rt.deviceBattery != null ? `${icon('battery', { size: 15 })} ${rt.deviceBattery}%` : 'Not reported'}</dd>
                  </div>
                  <div>
                    <dt>Last synchronized</dt>
                    <dd>${rt.lastSyncedAt && isLive ? formatDateTime(rt.lastSyncedAt) : '—'}</dd>
                  </div>
                  <div>
                    <dt>Sensors available</dt>
                    <dd>${isLive ? 'Flex (5), Grip, IMU' : 'Available when connected'}</dd>
                  </div>
                  <div>
                    <dt>Calibration</dt>
                    <dd>${cal.calibratedAt ? `Calibrated ${formatDateTime(cal.calibratedAt)}` : 'Default range'}</dd>
                  </div>
                </dl>
              </div>
              <div class="device-actions">
                ${
                  isLive
                    ? `
                  <button type="button" class="btn btn-secondary btn-sm" data-open-cal>Calibrate sensors</button>
                  <button type="button" class="btn btn-danger-outline btn-sm" data-bt-disconnect>Disconnect</button>
                `
                    : `
                  <button type="button" class="btn btn-primary btn-sm" data-bt-connect ${!btSupported || isBusy ? 'disabled' : ''}>
                    ${isBusy ? '<span class="spinner" aria-hidden="true"></span>' : icon('bluetooth', { size: 16 })}
                    ${isBusy ? esc(btMeta.label) : 'Connect via Bluetooth'}
                  </button>
                `
                }
              </div>
            </div>

            <!-- Planned Companion Wristband -->
            <div class="device-row">
              <div class="device-icon">${icon('watch', { size: 22 })}</div>
              <div class="device-main">
                <div class="device-name">
                  <span>Companion Wellness Wristband</span>
                  <span class="badge">Planned</span>
                </div>
                <p class="device-desc">
                  Heart rate, skin temperature and activity tracking wristband planned for a future hardware revision. Not yet integrated into the current ESP32 prototype.
                </p>
              </div>
              <div class="device-actions">
                <button type="button" class="btn btn-secondary btn-sm" disabled aria-disabled="true" title="Companion wristband hardware is planned and not yet supported">
                  Not available yet
                </button>
              </div>
            </div>
          </section>

          <!-- Demo mode / Simulator -->
          <section class="panel panel-demo" aria-labelledby="dev-sim-h">
            <div class="panel-header">
              <div>
                <h2 class="panel-title" id="dev-sim-h">Demo mode (sensor simulator)</h2>
                <p class="hint">Generate clearly labelled simulated finger, grip and IMU streams when testing without physical hardware.</p>
              </div>
              <span class="badge ${isSim ? 'badge-warning' : ''}">${isSim ? 'Active' : 'Inactive'}</span>
            </div>
            <div class="device-row">
              <div class="device-icon ${isSim ? 'on' : ''}">${icon('flask', { size: 22 })}</div>
              <div class="device-main">
                <div class="device-name">
                  <span>Simulated NEUROLINK Glove</span>
                  ${isSim ? '<span class="badge badge-warning">Simulated data</span>' : ''}
                </div>
                <p class="device-desc">
                  Streams simulated 20 Hz sensor packets locally in the browser. Demo mode never activates automatically when a real glove disconnects.
                </p>
              </div>
              <div class="device-actions">
                ${
                  isSim
                    ? `
                  <button type="button" class="btn btn-secondary btn-sm" data-open-cal>Test calibration</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-stop-demo>Stop demo mode</button>
                `
                    : `
                  <button type="button" class="btn btn-secondary btn-sm" data-start-demo>${icon('flask', { size: 16 })} Start demo mode</button>
                `
                }
              </div>
            </div>
          </section>

          <!-- Troubleshooting & Firmware spec -->
          <section class="panel" aria-labelledby="dev-help-h">
            <div class="panel-header">
              <h2 class="panel-title" id="dev-help-h">Connection troubleshooting &amp; ESP32 specification</h2>
            </div>
            <div class="panel-body disclosure-list">
              <details class="disclosure">
                <summary>${icon('chevron-right', { size: 16 })} Glove does not appear in the Bluetooth picker</summary>
                <div class="disclosure-body">
                  <ol>
                    <li>Verify that the ESP32 is powered on and advertising a BLE name starting with <strong>${esc(HARDWARE_CONFIG.deviceNamePrefix)}</strong>.</li>
                    <li>Confirm Bluetooth is enabled in your operating system settings and close any other app currently connected to the glove.</li>
                    <li>Restart the ESP32 board and select <strong>Connect via Bluetooth</strong> again.</li>
                  </ol>
                </div>
              </details>

              <details class="disclosure">
                <summary>${icon('chevron-right', { size: 16 })} Connection drops during an exercise</summary>
                <div class="disclosure-body">
                  <ol>
                    <li>Active exercises pause automatically if the Bluetooth link drops so data is never mixed with simulated values.</li>
                    <li>Keep the glove within 3–5 metres of your laptop or phone and check the battery power supply on the ESP32.</li>
                    <li>Reconnect here and return to Rehabilitation to resume.</li>
                  </ol>
                </div>
              </details>

              <details class="disclosure">
                <summary>${icon('chevron-right', { size: 16 })} Expected ESP32 BLE UUIDs and packet format</summary>
                <div class="disclosure-body">
                  <p style="margin-bottom: 8px;">Update <code>src/app/config/hardware.js</code> if your ESP32 firmware uses different UUIDs.</p>
                  <div class="code-list">Device prefix:       ${esc(HARDWARE_CONFIG.deviceNamePrefix)}
GATT Service UUID:   ${esc(HARDWARE_CONFIG.serviceUuid)}
Sensor Notify Char:  ${esc(HARDWARE_CONFIG.sensorCharacteristicUuid)}
Sample payload JSON: {"flex":[15,40,20,18,12],"grip":18.4,"imu":{"pitch":2,"roll":12,"yaw":0,"gx":0.4,"gy":-0.2,"gz":0.1},"battery":86}</div>
                </div>
              </details>
            </div>
          </section>
        </div>
      </div>
    `;

    container.querySelector('[data-bt-connect]')?.addEventListener('click', async () => {
      const ok = await sensors.connectLiveDevice();
      if (ok) showToast('Connected to NEUROLINK glove.', { tone: 'success' });
    });

    container.querySelector('[data-bt-disconnect]')?.addEventListener('click', () => {
      sensors.disconnectLiveDevice();
      showToast('Glove disconnected.', { tone: 'info' });
    });

    container.querySelector('[data-start-demo]')?.addEventListener('click', () => {
      sensors.enableDemoMode();
      showToast('Demo mode started with simulated data.', { tone: 'info' });
    });

    container.querySelector('[data-stop-demo]')?.addEventListener('click', () => {
      sensors.stopDemoMode();
      showToast('Demo mode stopped.', { tone: 'info' });
    });

    container.querySelector('[data-open-cal]')?.addEventListener('click', () => {
      openSensorCalibrationDialog(draw);
    });
  };

  draw();
  const unsub = store.subscribe((topic) => {
    if (topic === 'connection' || topic === 'calibration' || topic === 'runtime') draw();
  });

  return () => unsub();
}

function openSensorCalibrationDialog(onSaved) {
  let step = 1; // 1: open hand min, 2: closed hand max
  let minSample = null;
  let maxSample = null;
  let unsub = null;

  const { bodyEl, footerEl, close } = openDialog({
    title: 'Sensor range calibration',
    wide: true,
    onClose: () => {
      if (unsub) unsub();
    },
  });

  const render = () => {
    if (unsub) {
      unsub();
      unsub = null;
    }

    const rows = FINGERS.map(
      ({ key, label }) => `
        <div class="sensor-row">
          <span class="sensor-name">${esc(label)}</span>
          <div class="bar"><span class="bar-fill" data-sc-bar="${key}" style="width:0%"></span></div>
          <span class="sensor-value num" data-sc-val="${key}">—</span>
        </div>
      `
    ).join('');

    bodyEl.innerHTML = `
      <ol class="steps">
        <li class="${step > 1 ? 'done' : ''}" ${step === 1 ? 'aria-current="step"' : ''}>1. Relaxed open hand</li>
        <li ${step === 2 ? 'aria-current="step"' : ''}>2. Comfortable closed grip</li>
      </ol>
      <p class="hint">
        ${
          step === 1
            ? 'Open your fingers comfortably to your relaxed resting position, then record the baseline (0% flexion).'
            : 'Curl your fingers gently into your most comfortable closed grip, then record the maximum range (100% flexion).'
        }
      </p>
      <div class="sensor-list">${rows}</div>
    `;

    footerEl.innerHTML = `
      <button type="button" class="btn btn-ghost" data-sc-reset style="margin-right:auto;">Reset to defaults</button>
      <button type="button" class="btn btn-secondary" data-sc-cancel>Cancel</button>
      <button type="button" class="btn btn-primary" data-sc-next>
        ${step === 1 ? 'Record open hand' : 'Record closed grip & save'}
      </button>
    `;

    footerEl.querySelector('[data-sc-cancel]')?.addEventListener('click', close);
    footerEl.querySelector('[data-sc-reset]')?.addEventListener('click', () => {
      store.update((s) => {
        s.calibration.calibratedAt = null;
        for (const { key } of FINGERS) s.calibration.fingers[key] = { min: 0, max: 100 };
      }, 'calibration');
      close();
      showToast('Sensor calibration reset to default range.', { tone: 'info' });
      onSaved();
    });

    footerEl.querySelector('[data-sc-next]')?.addEventListener('click', () => {
      const raw = sensors.getLatestRaw();
      if (!raw) {
        showToast('No sensor readings available.', { tone: 'warning' });
        return;
      }
      if (step === 1) {
        minSample = { ...raw.fingers };
        step = 2;
        render();
      } else {
        maxSample = { ...raw.fingers };
        store.update((s) => {
          for (const { key } of FINGERS) {
            const lo = Number(minSample[key] ?? 0);
            const hi = Number(maxSample[key] ?? 100);
            s.calibration.fingers[key] = hi - lo >= 5 ? { min: lo, max: hi } : { min: 0, max: 100 };
          }
          s.calibration.calibratedAt = new Date().toISOString();
          s.calibration.source = store.getRuntime().dataSource;
        }, 'calibration');
        close();
        showToast('Sensor range calibration saved.', { tone: 'success' });
        onSaved();
      }
    });

    const onTick = () => {
      const raw = sensors.getLatestRaw();
      if (!raw) return;
      for (const { key } of FINGERS) {
        const v = Math.round(raw.fingers[key] ?? 0);
        const bar = bodyEl.querySelector(`[data-sc-bar="${key}"]`);
        const val = bodyEl.querySelector(`[data-sc-val="${key}"]`);
        if (bar) bar.style.width = `${Math.min(100, Math.max(0, v))}%`;
        if (val) val.textContent = String(v);
      }
    };
    onTick();
    unsub = sensors.subscribe(onTick);
  };

  render();
}

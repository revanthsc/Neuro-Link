// Static, accessible Help & Hardware Guide dialog (replaces the ungrounded chatbot widget).

import { DISCLAIMER_TEXT } from '../../shared/constants.js';
import { HARDWARE_CONFIG } from '../config/hardware.js';
import { openDialog } from './ui.js';

export function openHelpDialog() {
  openDialog({
    title: 'Help and hardware guide',
    wide: true,
    bodyHtml: `
      <div class="stack-sm">
        <div>
          <h3 class="panel-title">Connecting your ESP32 glove</h3>
          <p class="hint">
            Power on the NEUROLINK glove and open <strong>My Devices</strong>. Select <strong>Connect glove via Bluetooth</strong>
            in a Web Bluetooth–compatible browser (Chrome or Edge on desktop or Android over HTTPS or localhost).
          </p>
        </div>

        <div>
          <h3 class="panel-title">Using Demo mode without hardware</h3>
          <p class="hint">
            If you do not have the physical glove connected, start <strong>Demo mode</strong> from <strong>My Devices</strong> or
            the Overview empty state. All simulated readings are clearly marked with a <em>Simulated data</em> indicator and can be
            adjusted with posture presets or step buttons.
          </p>
        </div>

        <div>
          <h3 class="panel-title">Understanding data labels</h3>
          <ul class="editorial-list">
            <li><strong>Live device data</strong> — measurements arriving over Bluetooth from an ESP32 glove.</li>
            <li><strong>Simulated data</strong> — test readings generated locally in Demo mode.</li>
            <li><strong>Recorded</strong> — exercise sessions you ran and saved in this browser.</li>
            <li><strong>Demo data</strong> — sample session history provided for demonstration (can be removed in Settings).</li>
          </ul>
        </div>

        <div>
          <h3 class="panel-title">Expected BLE UUIDs</h3>
          <div class="code-list">Device prefix: ${HARDWARE_CONFIG.deviceNamePrefix}
Service UUID:  ${HARDWARE_CONFIG.serviceUuid}
Sensor char:   ${HARDWARE_CONFIG.sensorCharacteristicUuid}</div>
        </div>

        <div class="alert alert-info">
          <div class="alert-body">
            <div class="alert-title">Research prototype notice</div>
            <div>${DISCLAIMER_TEXT}</div>
          </div>
        </div>
      </div>
    `,
    footerHtml: `<button type="button" class="btn btn-primary" data-help-close>Close</button>`,
  }).dialog.querySelector('[data-help-close]')?.addEventListener('click', (e) => {
    e.target.closest('dialog')?.close();
  });
}

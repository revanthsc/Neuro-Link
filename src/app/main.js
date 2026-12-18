// Application entry point (app.html).

import '../styles/tokens.css';
import '../styles/base.css';
import '../styles/components.css';
import '../styles/app.css';

import { applyPreferences, store } from './store.js';
import { sensors } from './services/sensors.js';
import { mountShell } from './shell.js';
import { initRouter } from './router.js';
import { showToast } from './components/ui.js';

function startReminderWatcher() {
  let lastMinuteChecked = '';
  setInterval(() => {
    const s = store.get();
    if (!s.settings.remindersEnabled) return;

    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (hhmm === lastMinuteChecked) return;
    lastMinuteChecked = hhmm;

    for (const rem of s.reminders) {
      if (rem.enabled && rem.time === hhmm) {
        showToast(`Reminder (${rem.time}): ${rem.label}`, { tone: 'info', durationMs: 8000 });
        if (s.settings.hapticFeedback && navigator.vibrate) {
          navigator.vibrate([120, 80, 120]);
        }
      }
    }
  }, 15000);
}

applyPreferences();
sensors.init();

const root = document.getElementById('app-root');
const shell = mountShell(root);
initRouter(shell);
startReminderWatcher();

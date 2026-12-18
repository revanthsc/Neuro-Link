// Hash-based router with role guard, view cleanup and accessible heading focus.

import { store } from './store.js';
import { renderOverview } from './pages/overview.js';
import { renderRehabilitation } from './pages/rehabilitation.js';
import { renderProgress } from './pages/progress.js';
import { renderGestures } from './pages/gestures.js';
import { renderDevices } from './pages/devices.js';
import { renderSettings } from './pages/settings.js';
import { renderTherapistPatients } from './pages/therapistPatients.js';
import { renderTherapistPatientDetail } from './pages/therapistPatientDetail.js';

let activeCleanup = null;

export function initRouter({ mainEl, refreshNav }) {
  const renderRoute = (moveFocus = false) => {
    if (activeCleanup) {
      try {
        activeCleanup();
      } catch (err) {
        console.error('Route cleanup error:', err);
      }
      activeCleanup = null;
    }

    const raw = (window.location.hash || '').replace(/^#/, '');
    const role = store.get().role;

    let route = raw || (role === 'therapist' ? 'therapist/patients' : 'overview');

    // Sync role cleanly if user deep-links into a therapist route
    if (route.startsWith('therapist/') && role !== 'therapist') {
      store.update((s) => {
        s.role = 'therapist';
      }, 'role');
    } else if (!route.startsWith('therapist/') && route !== 'settings' && role === 'therapist') {
      store.update((s) => {
        s.role = 'patient';
      }, 'role');
    }

    if (route === 'overview') {
      activeCleanup = renderOverview(mainEl);
    } else if (route === 'rehabilitation') {
      activeCleanup = renderRehabilitation(mainEl);
    } else if (route.startsWith('rehabilitation/session/')) {
      const exId = decodeURIComponent(route.slice('rehabilitation/session/'.length));
      activeCleanup = renderRehabilitation(mainEl, { exerciseId: exId });
    } else if (route === 'progress') {
      activeCleanup = renderProgress(mainEl);
    } else if (route === 'gestures') {
      activeCleanup = renderGestures(mainEl);
    } else if (route === 'devices') {
      activeCleanup = renderDevices(mainEl);
    } else if (route === 'settings') {
      activeCleanup = renderSettings(mainEl);
    } else if (route === 'therapist/patients') {
      activeCleanup = renderTherapistPatients(mainEl);
    } else if (route.startsWith('therapist/patient/')) {
      const pid = decodeURIComponent(route.slice('therapist/patient/'.length));
      activeCleanup = renderTherapistPatientDetail(mainEl, pid);
    } else {
      window.location.hash = role === 'therapist' ? '#therapist/patients' : '#overview';
      return;
    }

    refreshNav();
    window.scrollTo({ top: 0, behavior: 'auto' });

    if (moveFocus) {
      const h1 = mainEl.querySelector('h1');
      if (h1) h1.focus({ preventScroll: true });
    }
  };

  window.addEventListener('hashchange', () => renderRoute(true));
  renderRoute(false);
}

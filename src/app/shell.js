// Application shell — 240px sidebar, 64px top bar, data-source indicator,
// clearly labelled demo role switcher, help button, mobile drawer and footer disclaimer.

import { esc, initials } from '../shared/dom.js';
import { DATA_SOURCES, DISCLAIMER_TEXT } from '../shared/constants.js';
import { icon } from '../shared/icons.js';
import { store } from './store.js';
import { openHelpDialog } from './components/helpDialog.js';

const PATIENT_NAV = [
  { hash: '#overview', label: 'Overview', icon: 'dashboard' },
  { hash: '#rehabilitation', label: 'Rehabilitation', icon: 'activity' },
  { hash: '#progress', label: 'Progress & Reports', icon: 'chart' },
  { hash: '#gestures', label: 'Gesture Mapping', icon: 'hand' },
  { hash: '#devices', label: 'My Devices', icon: 'bluetooth' },
  { hash: '#settings', label: 'Settings', icon: 'settings' },
];

const THERAPIST_NAV = [
  { hash: '#therapist/patients', label: 'Patients', icon: 'users' },
  { hash: '#settings', label: 'Settings', icon: 'settings' },
];

export function mountShell(rootEl) {
  rootEl.innerHTML = `
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <div class="app-shell">
      <div class="scrim" data-scrim hidden></div>

      <aside class="sidebar" id="app-sidebar" aria-label="Primary navigation" data-open="false">
        <a href="index.html" class="brand">
          <span class="brand-mark">${icon('hand', { size: 18 })}</span>
          <span>NEUROLINK</span>
        </a>
        <nav aria-label="Application sections">
          <ul class="nav-list" data-nav-list></ul>
        </nav>
        <div class="sidebar-footer">
          <div class="sidebar-note" data-sidebar-role-note></div>
          <a href="index.html" class="nav-link-quiet">
            ${icon('external', { size: 16 })}
            <span>Product website</span>
          </a>
        </div>
      </aside>

      <div class="main-col">
        <header class="topbar">
          <button type="button" class="btn btn-ghost btn-icon menu-btn" data-menu-toggle aria-label="Open navigation menu" aria-controls="app-sidebar" aria-expanded="false">
            ${icon('menu', { size: 20 })}
          </button>

          <a href="index.html" class="topbar-brand">
            <span class="brand-mark">${icon('hand', { size: 16 })}</span>
            <span>NEUROLINK</span>
          </a>

          <div class="topbar-spacer"></div>

          <a href="#devices" class="source-indicator" data-source-pill data-source="none" title="Data source status — click to manage devices">
            <span data-source-icon></span>
            <span class="source-label" data-source-label>Not connected</span>
          </a>

          <div class="role-switch">
            <label class="role-switch-label" for="role-select">Demo view</label>
            <select class="select select-sm" id="role-select" aria-label="Switch between patient and therapist demo views">
              <option value="patient">Patient view</option>
              <option value="therapist">Therapist view</option>
            </select>
          </div>

          <button type="button" class="btn btn-ghost btn-icon" data-open-help aria-label="Help and hardware guide" title="Help and hardware guide">
            ${icon('help', { size: 20 })}
          </button>

          <a href="#settings" class="avatar" data-profile-avatar aria-label="Profile and settings" title="Profile and settings">AM</a>
        </header>

        <main class="main" id="main-content" tabindex="-1"></main>

        <footer class="app-footer">
          <p>${esc(DISCLAIMER_TEXT)}</p>
        </footer>
      </div>
    </div>
  `;

  const sidebar = rootEl.querySelector('#app-sidebar');
  const scrim = rootEl.querySelector('[data-scrim]');
  const menuBtn = rootEl.querySelector('[data-menu-toggle]');
  const navList = rootEl.querySelector('[data-nav-list]');
  const roleSelect = rootEl.querySelector('#role-select');
  const roleNote = rootEl.querySelector('[data-sidebar-role-note]');
  const sourcePill = rootEl.querySelector('[data-source-pill]');
  const sourceIcon = rootEl.querySelector('[data-source-icon]');
  const sourceLabel = rootEl.querySelector('[data-source-label]');
  const avatar = rootEl.querySelector('[data-profile-avatar]');

  const setDrawerOpen = (open) => {
    sidebar.setAttribute('data-open', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    scrim.hidden = !open;
  };

  menuBtn.addEventListener('click', () => {
    setDrawerOpen(sidebar.getAttribute('data-open') !== 'true');
  });
  scrim.addEventListener('click', () => setDrawerOpen(false));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar.getAttribute('data-open') === 'true') {
      setDrawerOpen(false);
      menuBtn.focus();
    }
  });

  rootEl.querySelector('[data-open-help]').addEventListener('click', () => openHelpDialog());

  roleSelect.addEventListener('change', (e) => {
    const nextRole = e.target.value;
    store.update((s) => {
      s.role = nextRole;
    }, 'role');
    window.location.hash = nextRole === 'therapist' ? '#therapist/patients' : '#overview';
  });

  const renderChrome = () => {
    const s = store.get();
    const rt = store.getRuntime();
    const items = s.role === 'therapist' ? THERAPIST_NAV : PATIENT_NAV;
    const currentHash = window.location.hash || '#overview';

    navList.innerHTML = items
      .map((item) => {
        const active =
          currentHash === item.hash ||
          (item.hash === '#rehabilitation' && currentHash.startsWith('#rehabilitation/')) ||
          (item.hash === '#therapist/patients' && currentHash.startsWith('#therapist/'));
        return `
          <li>
            <a href="${item.hash}" ${active ? 'aria-current="page"' : ''}>
              ${icon(item.icon, { size: 18 })}
              <span>${esc(item.label)}</span>
            </a>
          </li>
        `;
      })
      .join('');

    navList.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => setDrawerOpen(false));
    });

    roleSelect.value = s.role;
    roleNote.textContent =
      s.role === 'therapist'
        ? 'Therapist demo view — sample caseload'
        : `Patient: ${s.profile.name} (${s.profile.patientCode})`;

    const src = DATA_SOURCES[rt.dataSource] || DATA_SOURCES.none;
    sourcePill.setAttribute('data-source', src.key);
    sourceIcon.innerHTML = icon(src.icon, { size: 16 });
    sourceLabel.textContent = src.short;

    avatar.textContent = initials(s.profile.name);
  };

  renderChrome();
  store.subscribe(() => renderChrome());

  return {
    mainEl: rootEl.querySelector('#main-content'),
    refreshNav: renderChrome,
  };
}

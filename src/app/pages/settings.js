// Settings page — conventional, accessible settings layout with validation and confirmation feedback.

import { downloadFile, esc } from '../../shared/dom.js';
import { icon } from '../../shared/icons.js';
import { applyPreferences, store } from '../store.js';
import { showToast } from '../components/ui.js';

export function renderSettings(container) {
  const draw = () => {
    const s = store.get();

    const reminderRows = s.reminders.length
      ? s.reminders
          .map(
            (r) => `
              <li class="list-row">
                <div class="row-main">
                  <div class="row-title">${esc(r.label)}</div>
                  <div class="row-meta"><span class="num">${esc(r.time)}</span> · ${r.enabled ? 'Active' : 'Paused'}</div>
                </div>
                <div class="row-actions">
                  <button type="button" class="btn btn-ghost btn-sm" data-rem-toggle="${esc(r.id)}">${r.enabled ? 'Pause' : 'Resume'}</button>
                  <button type="button" class="btn btn-ghost btn-icon btn-sm" data-rem-del="${esc(r.id)}" aria-label="Remove reminder ${esc(r.label)}">${icon('trash', { size: 15 })}</button>
                </div>
              </li>
            `
          )
          .join('')
      : `<li class="list-row"><div class="row-main"><div class="row-meta">No reminders scheduled.</div></div></li>`;

    container.innerHTML = `
      <div class="page">
        <header class="page-header">
          <div>
            <h1 class="page-title" tabindex="-1">Settings</h1>
            <p class="page-subtitle">Manage your profile, accessibility preferences, reminders and local data.</p>
          </div>
        </header>

        <div class="settings-layout">
          <nav class="settings-nav" aria-label="Settings sections">
            <a href="#settings" data-jump="sec-profile">Personal information</a>
            <a href="#settings" data-jump="sec-a11y">Accessibility &amp; theme</a>
            <a href="#settings" data-jump="sec-reminders">Reminders</a>
            <a href="#settings" data-jump="sec-device">Device &amp; demo preferences</a>
            <a href="#settings" data-jump="sec-data">Data &amp; privacy</a>
          </nav>

          <div class="stack">
            <!-- Personal Information -->
            <section class="panel settings-section" id="sec-profile" aria-labelledby="sec-profile-h">
              <div class="panel-header">
                <h2 class="panel-title" id="sec-profile-h">Personal information</h2>
              </div>
              <form class="panel-body" id="profile-form" novalidate>
                <div class="form-grid">
                  <div class="field">
                    <label class="label" for="prof-name">Full name</label>
                    <input class="input" id="prof-name" name="name" type="text" required value="${esc(s.profile.name)}" />
                    <div class="field-error" data-err="name" hidden></div>
                  </div>
                  <div class="field">
                    <label class="label" for="prof-code">Patient ID (local reference)</label>
                    <input class="input" id="prof-code" name="patientCode" type="text" value="${esc(s.profile.patientCode)}" />
                  </div>
                  <div class="field">
                    <label class="label" for="prof-hand">Rehabilitation hand</label>
                    <select class="select" id="prof-hand" name="affectedHand">
                      <option value="Right hand" ${s.profile.affectedHand === 'Right hand' ? 'selected' : ''}>Right hand</option>
                      <option value="Left hand" ${s.profile.affectedHand === 'Left hand' ? 'selected' : ''}>Left hand</option>
                      <option value="Both hands" ${s.profile.affectedHand === 'Both hands' ? 'selected' : ''}>Both hands</option>
                    </select>
                  </div>
                  <div class="field">
                    <label class="label" for="prof-therapist">Physiotherapist name</label>
                    <input class="input" id="prof-therapist" name="therapistName" type="text" value="${esc(s.profile.therapistName)}" />
                  </div>
                  <div class="field">
                    <label class="label" for="prof-email">Physiotherapist email (optional)</label>
                    <input class="input" id="prof-email" name="therapistEmail" type="email" value="${esc(s.profile.therapistEmail)}" placeholder="name@clinic.org" />
                    <div class="field-error" data-err="email" hidden></div>
                  </div>
                </div>
                <div class="form-actions">
                  <button type="submit" class="btn btn-primary">Save personal information</button>
                </div>
              </form>
            </section>

            <!-- Accessibility & Theme -->
            <section class="panel settings-section" id="sec-a11y" aria-labelledby="sec-a11y-h">
              <div class="panel-header">
                <div>
                  <h2 class="panel-title" id="sec-a11y-h">Accessibility &amp; appearance</h2>
                  <p class="hint">Adjust text size, motion and contrast theme to make the interface easier to read and operate.</p>
                </div>
              </div>
              <div class="panel-body">
                <div class="setting-row">
                  <div class="setting-text">
                    <div class="setting-title">Color theme</div>
                    <div class="hint">Light mode is the default healthcare theme. Dark mode uses muted contrast without bright accents.</div>
                  </div>
                  <fieldset class="segmented" aria-label="Color theme">
                    <legend class="visually-hidden">Color theme</legend>
                    <label class="choice">
                      <input type="radio" name="set-theme" value="light" ${s.settings.theme === 'light' ? 'checked' : ''} />
                      <span>Light</span>
                    </label>
                    <label class="choice">
                      <input type="radio" name="set-theme" value="dark" ${s.settings.theme === 'dark' ? 'checked' : ''} />
                      <span>Dark</span>
                    </label>
                  </fieldset>
                </div>

                <div class="setting-row">
                  <div class="setting-text">
                    <div class="setting-title">Text size</div>
                    <div class="hint">Increase overall text size across all dashboards and exercise instructions.</div>
                  </div>
                  <fieldset class="segmented" aria-label="Text size">
                    <legend class="visually-hidden">Text size</legend>
                    <label class="choice">
                      <input type="radio" name="set-text" value="default" ${s.settings.textSize === 'default' ? 'checked' : ''} />
                      <span>Standard</span>
                    </label>
                    <label class="choice">
                      <input type="radio" name="set-text" value="large" ${s.settings.textSize === 'large' ? 'checked' : ''} />
                      <span>Large</span>
                    </label>
                    <label class="choice">
                      <input type="radio" name="set-text" value="larger" ${s.settings.textSize === 'larger' ? 'checked' : ''} />
                      <span>Extra large</span>
                    </label>
                  </fieldset>
                </div>

                <div class="setting-row">
                  <div class="setting-text">
                    <div class="setting-title">Motion preference</div>
                    <div class="hint">Reduce transitions and animations across the application.</div>
                  </div>
                  <fieldset class="segmented" aria-label="Motion preference">
                    <legend class="visually-hidden">Motion preference</legend>
                    <label class="choice">
                      <input type="radio" name="set-motion" value="system" ${s.settings.motion === 'system' ? 'checked' : ''} />
                      <span>System</span>
                    </label>
                    <label class="choice">
                      <input type="radio" name="set-motion" value="reduce" ${s.settings.motion === 'reduce' ? 'checked' : ''} />
                      <span>Reduced</span>
                    </label>
                  </fieldset>
                </div>
              </div>
            </section>

            <!-- Reminders -->
            <section class="panel settings-section" id="sec-reminders" aria-labelledby="sec-rem-h">
              <div class="panel-header">
                <div>
                  <h2 class="panel-title" id="sec-rem-h">Exercise reminders</h2>
                  <p class="hint">In-app reminders appear while this application is open in your browser.</p>
                </div>
              </div>
              <div class="panel-body stack-sm">
                <label class="check">
                  <input type="checkbox" data-set-check="remindersEnabled" ${s.settings.remindersEnabled ? 'checked' : ''} />
                  <span class="check-text">
                    <span class="check-title">Enable in-app session reminders</span>
                    <span class="hint">Display a toast notification when a scheduled reminder time is reached.</span>
                  </span>
                </label>

                <ul class="list-rows" style="border: 1px solid var(--color-border); border-radius: var(--radius);">
                  ${reminderRows}
                </ul>

                <form id="add-rem-form" class="toolbar" novalidate>
                  <label class="visually-hidden" for="rem-label">Reminder title</label>
                  <input class="input" id="rem-label" name="label" type="text" placeholder="e.g. Evening wrist rotation" style="flex: 1; min-width: 180px;" />
                  <label class="visually-hidden" for="rem-time">Reminder time</label>
                  <input class="input" id="rem-time" name="time" type="time" value="18:00" style="width: 140px;" />
                  <button type="submit" class="btn btn-secondary">Add reminder</button>
                </form>
              </div>
            </section>

            <!-- Device & Demo Preferences -->
            <section class="panel settings-section" id="sec-device" aria-labelledby="sec-dev-h">
              <div class="panel-header">
                <h2 class="panel-title" id="sec-dev-h">Device &amp; demo preferences</h2>
              </div>
              <div class="panel-body">
                <label class="check">
                  <input type="checkbox" data-set-check="startInDemoMode" ${s.settings.startInDemoMode ? 'checked' : ''} />
                  <span class="check-text">
                    <span class="check-title">Start in demo mode automatically</span>
                    <span class="hint">Begin with clearly labelled simulated glove data when the app opens.</span>
                  </span>
                </label>
                <label class="check">
                  <input type="checkbox" data-set-check="showWellnessDemo" ${s.settings.showWellnessDemo ? 'checked' : ''} />
                  <span class="check-text">
                    <span class="check-title">Show optional simulated wellness panel on Overview</span>
                    <span class="hint">Displays simulated heart rate, temperature and steps while demo mode is active (wristband hardware is planned).</span>
                  </span>
                </label>
                <label class="check">
                  <input type="checkbox" data-set-check="hapticFeedback" ${s.settings.hapticFeedback ? 'checked' : ''} />
                  <span class="check-text">
                    <span class="check-title">Browser vibration feedback when supported</span>
                    <span class="hint">Uses gentle device vibration on mobile browsers when repetitions or gestures trigger.</span>
                  </span>
                </label>
              </div>
            </section>

            <!-- Data & Privacy -->
            <section class="panel settings-section" id="sec-data" aria-labelledby="sec-data-h">
              <div class="panel-header">
                <div>
                  <h2 class="panel-title" id="sec-data-h">Data &amp; privacy</h2>
                  <p class="hint">All data in this prototype is stored locally in your browser’s storage. Nothing is transmitted to an external server.</p>
                </div>
              </div>
              <div class="panel-body stack-sm">
                <div class="setting-row">
                  <div class="setting-text">
                    <div class="setting-title">Demonstration session history</div>
                    <div class="hint">Include sample sessions and demo patient records for college evaluation.</div>
                  </div>
                  <button type="button" class="btn btn-secondary btn-sm" data-toggle-demo-data>
                    ${s.settings.demoDataLoaded ? 'Remove demo data' : 'Load demo data'}
                  </button>
                </div>

                <div class="setting-row">
                  <div class="setting-text">
                    <div class="setting-title">Backup and transfer local data</div>
                    <div class="hint">Download a JSON archive of your profile, settings, gestures and session history, or restore from a previous export.</div>
                  </div>
                  <div class="cluster">
                    <button type="button" class="btn btn-secondary btn-sm" data-export-all>${icon('download', { size: 15 })} Export JSON</button>
                    <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                      ${icon('upload', { size: 15 })} Import JSON
                      <input type="file" accept="application/json" data-import-all class="visually-hidden" />
                    </label>
                  </div>
                </div>

                <div class="setting-row">
                  <div class="setting-text">
                    <div class="setting-title">Reset local storage</div>
                    <div class="hint">Clear all locally saved sessions, custom gestures and preferences back to initial defaults.</div>
                  </div>
                  <button type="button" class="btn btn-danger-outline btn-sm" data-reset-all>Reset application data</button>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    `;

    // Smooth anchor jumps inside settings without breaking hash router
    container.querySelectorAll('[data-jump]').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById(a.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    // Profile save with validation
    container.querySelector('#profile-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const name = form.name.value.trim();
      const email = form.therapistEmail.value.trim();

      const nameErr = form.querySelector('[data-err="name"]');
      const emailErr = form.querySelector('[data-err="email"]');
      nameErr.hidden = true;
      emailErr.hidden = true;
      form.name.removeAttribute('aria-invalid');
      form.therapistEmail.removeAttribute('aria-invalid');

      if (!name) {
        form.name.setAttribute('aria-invalid', 'true');
        nameErr.textContent = 'Enter your full name.';
        nameErr.hidden = false;
        form.name.focus();
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        form.therapistEmail.setAttribute('aria-invalid', 'true');
        emailErr.textContent = 'Enter a valid email address or leave this field blank.';
        emailErr.hidden = false;
        form.therapistEmail.focus();
        return;
      }

      store.update((st) => {
        st.profile.name = name;
        st.profile.patientCode = form.patientCode.value.trim() || 'NL-1001';
        st.profile.affectedHand = form.affectedHand.value;
        st.profile.therapistName = form.therapistName.value.trim() || 'Assigned Physiotherapist';
        st.profile.therapistEmail = email;
      }, 'profile');
      showToast('Personal information saved.', { tone: 'success' });
    });

    // Theme, text size, motion
    container.querySelectorAll('input[name="set-theme"]').forEach((r) => {
      r.addEventListener('change', (e) => {
        store.update((st) => {
          st.settings.theme = e.target.value;
        }, 'settings');
        applyPreferences();
        showToast(`Theme changed to ${e.target.value}.`, { tone: 'info' });
      });
    });

    container.querySelectorAll('input[name="set-text"]').forEach((r) => {
      r.addEventListener('change', (e) => {
        store.update((st) => {
          st.settings.textSize = e.target.value;
        }, 'settings');
        applyPreferences();
      });
    });

    container.querySelectorAll('input[name="set-motion"]').forEach((r) => {
      r.addEventListener('change', (e) => {
        store.update((st) => {
          st.settings.motion = e.target.value;
        }, 'settings');
        applyPreferences();
      });
    });

    container.querySelectorAll('[data-set-check]').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        const key = cb.dataset.setCheck;
        store.update((st) => {
          st.settings[key] = e.target.checked;
        }, 'settings');
        showToast('Preference updated.', { tone: 'info', durationMs: 1800 });
      });
    });

    // Reminders
    container.querySelector('#add-rem-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const label = form.label.value.trim();
      const time = form.time.value;
      if (!label || !time) {
        showToast('Enter a reminder title and time.', { tone: 'warning' });
        return;
      }
      store.update((st) => {
        st.reminders.push({ id: `rem-${Date.now()}`, label, time, enabled: true });
      }, 'reminders');
      showToast(`Reminder added for ${time}.`, { tone: 'success' });
      draw();
    });

    container.querySelectorAll('[data-rem-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.remToggle;
        store.update((st) => {
          const r = st.reminders.find((x) => x.id === id);
          if (r) r.enabled = !r.enabled;
        }, 'reminders');
        draw();
      });
    });

    container.querySelectorAll('[data-rem-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.remDel;
        store.update((st) => {
          st.reminders = st.reminders.filter((x) => x.id !== id);
        }, 'reminders');
        showToast('Reminder removed.', { tone: 'info' });
        draw();
      });
    });

    // Data controls
    container.querySelector('[data-toggle-demo-data]')?.addEventListener('click', () => {
      const next = !store.get().settings.demoDataLoaded;
      store.toggleDemoData(next);
      showToast(next ? 'Demo dataset loaded.' : 'Demo dataset removed.', { tone: 'info' });
      draw();
    });

    container.querySelector('[data-export-all]')?.addEventListener('click', () => {
      downloadFile('neurolink-backup.json', store.exportData(), 'application/json;charset=utf-8');
      showToast('Local data exported.', { tone: 'success' });
    });

    container.querySelector('[data-import-all]')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        store.importData(text);
        applyPreferences();
        showToast('Backup imported successfully.', { tone: 'success' });
        draw();
      } catch (err) {
        showToast(err.message || 'Could not import file.', { tone: 'error' });
      }
    });

    container.querySelector('[data-reset-all]')?.addEventListener('click', () => {
      store.resetAll();
      applyPreferences();
      showToast('Application data reset to defaults.', { tone: 'info' });
      draw();
    });
  };

  draw();
  return () => {};
}

// Gesture Mapping page — structured gesture table, creation/editing, pose calibration and live test step.

import { esc } from '../../shared/dom.js';
import { FINGERS, GESTURE_ACTIONS } from '../../shared/constants.js';
import { icon } from '../../shared/icons.js';
import { store } from '../store.js';
import { sensors } from '../services/sensors.js';
import { bindSimControls, renderSimControlsPanel } from '../components/simControls.js';
import { openDialog, showToast } from '../components/ui.js';

function actionLabel(val) {
  return GESTURE_ACTIONS.find((a) => a.value === val)?.label || val;
}

export function renderGestures(container) {
  let cleanups = [];

  const draw = () => {
    cleanups.forEach((fn) => fn && fn());
    cleanups = [];

    const gestures = store.get().gestures;
    const activeMatch = sensors.getActiveGesture();
    const rt = store.getRuntime();
    const streamActive = rt.dataSource === 'live' || rt.dataSource === 'sim';

    const rows = gestures
      .map(
        (g) => `
          <tr>
            <td class="td-primary">
              <div class="cell-title">${esc(g.name)}</div>
              <div class="cell-sub">${esc(g.description || 'Custom pose gesture')}</div>
            </td>
            <td data-label="Assigned action">${esc(actionLabel(g.action))}</td>
            <td data-label="Status">
              ${
                g.enabled
                  ? `<span class="badge badge-success">${icon('check', { size: 12 })} Enabled</span>`
                  : `<span class="badge">Disabled</span>`
              }
            </td>
            <td data-label="Calibration">
              ${g.calibrated ? '<span class="status status-ok">Calibrated</span>' : '<span class="status status-warn">Needs calibration</span>'}
            </td>
            <td data-label="Accuracy">
              ${g.evaluatedAccuracy != null ? `${g.evaluatedAccuracy}%` : '<span class="muted">Not evaluated</span>'}
            </td>
            <td data-label="Triggers" class="num">${g.usageCount || 0}</td>
            <td class="td-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-cal-g="${esc(g.id)}">Calibrate</button>
              <button type="button" class="btn btn-ghost btn-sm" data-edit-g="${esc(g.id)}">Edit</button>
              <button type="button" class="btn btn-ghost btn-sm" data-toggle-g="${esc(g.id)}">${g.enabled ? 'Disable' : 'Enable'}</button>
            </td>
          </tr>
        `
      )
      .join('');

    container.innerHTML = `
      <div class="page">
        <header class="page-header">
          <div>
            <h1 class="page-title" tabindex="-1">Gesture Mapping</h1>
            <p class="page-subtitle">Configure hand gestures, calibrate finger pose templates and test recognition with live or simulated data.</p>
          </div>
          <div class="page-actions">
            <button type="button" class="btn btn-primary" data-create-g>${icon('plus', { size: 16 })} Create gesture</button>
          </div>
        </header>

        <div class="stack">
          <section class="panel" aria-label="Live gesture recognition status">
            <div class="panel-body">
              <div class="toolbar">
                <div>
                  <div class="stat-label">Current detected gesture</div>
                  <div class="stat-value" style="font-size: var(--text-xl);" data-live-gesture>
                    ${
                      !streamActive
                        ? 'No active sensor stream'
                        : activeMatch
                        ? esc(activeMatch.name)
                        : 'No configured gesture matched'
                    }
                  </div>
                </div>
                <div class="toolbar-spacer"></div>
                ${
                  !streamActive
                    ? `
                  <a href="#devices" class="btn btn-secondary btn-sm">${icon('bluetooth', { size: 16 })} Connect glove</a>
                  <button type="button" class="btn btn-secondary btn-sm" data-g-demo>${icon('flask', { size: 16 })} Start demo mode</button>
                `
                    : `<span class="badge ${rt.dataSource === 'live' ? 'badge-success' : 'badge-warning'}">${rt.dataSource === 'live' ? 'Live device' : 'Simulated data'}</span>`
                }
              </div>
            </div>
          </section>

          <section class="panel" aria-labelledby="g-table-h">
            <div class="panel-header">
              <div>
                <h2 class="panel-title" id="g-table-h">Configured gestures</h2>
                <p class="hint">Recognition accuracy shows “Not evaluated” until formal evaluation trials are recorded.</p>
              </div>
            </div>
            <div class="table-wrap">
              <table class="table table-responsive">
                <thead>
                  <tr>
                    <th>Gesture</th>
                    <th>Assigned action</th>
                    <th>Status</th>
                    <th>Calibration</th>
                    <th>Accuracy</th>
                    <th>Triggers</th>
                    <th class="td-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>${rows}</tbody>
              </table>
            </div>
          </section>

          ${renderSimControlsPanel()}
        </div>
      </div>
    `;

    bindSimControls(container);

    container.querySelector('[data-g-demo]')?.addEventListener('click', () => {
      sensors.enableDemoMode();
    });

    container.querySelector('[data-create-g]')?.addEventListener('click', () => {
      openGestureEditor(null, draw);
    });

    container.querySelectorAll('[data-edit-g]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const g = store.get().gestures.find((x) => x.id === btn.dataset.editG);
        if (g) openGestureEditor(g, draw);
      });
    });

    container.querySelectorAll('[data-toggle-g]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.toggleG;
        store.update((s) => {
          const g = s.gestures.find((x) => x.id === id);
          if (g) g.enabled = !g.enabled;
        }, 'gestures');
        draw();
      });
    });

    container.querySelectorAll('[data-cal-g]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const g = store.get().gestures.find((x) => x.id === btn.dataset.calG);
        if (g) openCalibrationDialog(g, draw);
      });
    });

    const unsubSensors = sensors.subscribe(() => {
      const el = container.querySelector('[data-live-gesture]');
      if (!el) return;
      const m = sensors.getActiveGesture();
      el.textContent = m ? `${m.name} → ${actionLabel(m.action)}` : 'No configured gesture matched';
    });
    cleanups.push(unsubSensors);
  };

  draw();

  const unsubStore = store.subscribe((topic) => {
    if (topic === 'connection' || topic === 'gesture-trigger') draw();
  });

  return () => {
    cleanups.forEach((fn) => fn && fn());
    unsubStore();
  };
}

function openGestureEditor(existing, onSaved) {
  const isEdit = Boolean(existing);
  const actionOptions = GESTURE_ACTIONS.map(
    (a) => `<option value="${esc(a.value)}" ${existing?.action === a.value ? 'selected' : ''}>${esc(a.label)}</option>`
  ).join('');

  const { dialog, bodyEl, footerEl, close } = openDialog({
    title: isEdit ? `Edit gesture: ${existing.name}` : 'Create gesture',
    bodyHtml: `
      <form id="gesture-form" novalidate>
        <div class="field">
          <label class="label" for="g-name">Gesture name</label>
          <input class="input" id="g-name" name="name" type="text" required value="${esc(existing?.name || '')}" placeholder="e.g. Index pinch" />
          <div class="field-error" data-g-err hidden></div>
        </div>
        <div class="field">
          <label class="label" for="g-action">Assigned action</label>
          <select class="select" id="g-action" name="action">${actionOptions}</select>
        </div>
        <div class="field">
          <label class="label" for="g-desc">Description</label>
          <textarea class="textarea" id="g-desc" name="description" placeholder="Describe the hand position or movement">${esc(existing?.description || '')}</textarea>
        </div>
      </form>
    `,
    footerHtml: `
      ${isEdit ? `<button type="button" class="btn btn-danger-outline" data-g-delete style="margin-right:auto;">Delete gesture</button>` : ''}
      <button type="button" class="btn btn-secondary" data-g-cancel>Cancel</button>
      <button type="submit" form="gesture-form" class="btn btn-primary">${isEdit ? 'Save changes' : 'Create and calibrate'}</button>
    `,
  });

  footerEl.querySelector('[data-g-cancel]')?.addEventListener('click', close);
  footerEl.querySelector('[data-g-delete]')?.addEventListener('click', () => {
    store.update((s) => {
      s.gestures = s.gestures.filter((x) => x.id !== existing.id);
    }, 'gestures');
    close();
    showToast(`Deleted "${existing.name}".`, { tone: 'info' });
    onSaved();
  });

  bodyEl.querySelector('#gesture-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const name = form.name.value.trim();
    const errEl = bodyEl.querySelector('[data-g-err]');

    if (!name) {
      form.name.setAttribute('aria-invalid', 'true');
      errEl.textContent = 'Enter a name for this gesture.';
      errEl.hidden = false;
      form.name.focus();
      return;
    }

    if (isEdit) {
      store.update((s) => {
        const g = s.gestures.find((x) => x.id === existing.id);
        if (g) {
          g.name = name;
          g.action = form.action.value;
          g.description = form.description.value.trim();
        }
      }, 'gestures');
      close();
      showToast('Gesture updated.', { tone: 'success' });
      onSaved();
    } else {
      const created = {
        id: `g-${Date.now()}`,
        name,
        action: form.action.value,
        description: form.description.value.trim() || 'Custom calibrated pose',
        enabled: true,
        calibrated: false,
        type: 'pose',
        template: null,
        tolerance: 20,
        evaluatedAccuracy: null,
        usageCount: 0,
      };
      store.update((s) => {
        s.gestures.push(created);
      }, 'gestures');
      close();
      onSaved();
      openCalibrationDialog(created, onSaved);
    }
  });
}

function openCalibrationDialog(gesture, onDone) {
  let step = 1; // 1: Prepare & capture, 2: Test match
  let capturedTemplate = gesture.template ? { ...gesture.template } : null;
  let unsub = null;

  const { bodyEl, footerEl, close } = openDialog({
    title: `Calibrate gesture: ${gesture.name}`,
    wide: true,
    bodyHtml: '',
    footerHtml: '',
    onClose: () => {
      if (unsub) unsub();
    },
  });

  const renderStep = () => {
    if (unsub) {
      unsub();
      unsub = null;
    }

    const rt = store.getRuntime();
    const active = rt.dataSource === 'live' || rt.dataSource === 'sim';

    const fingerList = FINGERS.map(
      ({ key, label }) => `
        <div class="sensor-row">
          <span class="sensor-name">${esc(label)}</span>
          <div class="bar"><span class="bar-fill" data-cal-bar="${key}" style="width:0%"></span></div>
          <span class="sensor-value num" data-cal-val="${key}">—</span>
        </div>
      `
    ).join('');

    bodyEl.innerHTML = `
      <ol class="steps" aria-label="Calibration steps">
        <li class="${step > 1 ? 'done' : ''}" ${step === 1 ? 'aria-current="step"' : ''}>1. Capture pose</li>
        <li ${step === 2 ? 'aria-current="step"' : ''}>2. Test recognition</li>
      </ol>

      ${
        !active
          ? `
        <div class="alert alert-warning">
          ${icon('alert', { size: 18 })}
          <div class="alert-body">
            <div class="alert-title">No active sensor stream</div>
            <div>Connect your ESP32 glove on My Devices, or start Demo mode below to test calibration with simulated data.</div>
            <div class="alert-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-cal-demo>Start demo mode</button>
            </div>
          </div>
        </div>
      `
          : step === 1
          ? `
        <p class="hint">Hold your hand comfortably in the <strong>${esc(gesture.name)}</strong> position, then select <strong>Capture current pose</strong>.</p>
        <div class="sensor-list">${fingerList}</div>
      `
          : `
        <div class="alert alert-info" data-test-status>
          ${icon('info', { size: 18 })}
          <div class="alert-body">
            <div class="alert-title">Test your gesture</div>
            <div data-test-msg>Relax your hand, then perform <strong>${esc(gesture.name)}</strong> again to verify it matches the captured template.</div>
          </div>
        </div>
        <div class="sensor-list">${fingerList}</div>
      `
      }
    `;

    footerEl.innerHTML =
      step === 1
        ? `
        <button type="button" class="btn btn-secondary" data-cal-close>Cancel</button>
        <button type="button" class="btn btn-primary" data-cal-capture ${active ? '' : 'disabled'}>Capture current pose</button>
      `
        : `
        <button type="button" class="btn btn-secondary" data-cal-recapture>Recapture</button>
        <button type="button" class="btn btn-primary" data-cal-save>Save calibration</button>
      `;

    bodyEl.querySelector('[data-cal-demo]')?.addEventListener('click', () => {
      sensors.enableDemoMode();
      renderStep();
    });
    footerEl.querySelector('[data-cal-close]')?.addEventListener('click', close);
    footerEl.querySelector('[data-cal-recapture]')?.addEventListener('click', () => {
      step = 1;
      renderStep();
    });
    footerEl.querySelector('[data-cal-capture]')?.addEventListener('click', () => {
      const r = sensors.getLatest();
      if (!r) return;
      capturedTemplate = { fingers: { ...r.fingers } };
      step = 2;
      renderStep();
    });
    footerEl.querySelector('[data-cal-save]')?.addEventListener('click', () => {
      store.update((s) => {
        const g = s.gestures.find((x) => x.id === gesture.id);
        if (g && capturedTemplate) {
          g.template = capturedTemplate;
          g.calibrated = true;
        }
      }, 'gestures');
      close();
      showToast(`Saved calibration for "${gesture.name}".`, { tone: 'success' });
      onDone();
    });

    if (active) {
      const onTick = (r) => {
        if (!r) return;
        for (const { key } of FINGERS) {
          const pct = r.fingers[key] ?? 0;
          const bar = bodyEl.querySelector(`[data-cal-bar="${key}"]`);
          const val = bodyEl.querySelector(`[data-cal-val="${key}"]`);
          if (bar) bar.style.width = `${pct}%`;
          if (val) val.textContent = `${pct}%`;
        }
        if (step === 2 && capturedTemplate?.fingers) {
          let err = 0;
          for (const { key } of FINGERS) {
            err += Math.abs((r.fingers[key] ?? 0) - (capturedTemplate.fingers[key] ?? 0));
          }
          const avgErr = err / FINGERS.length;
          const statusEl = bodyEl.querySelector('[data-test-status]');
          const msgEl = bodyEl.querySelector('[data-test-msg]');
          if (avgErr <= 20) {
            statusEl?.classList.remove('alert-info');
            statusEl?.classList.add('alert-success');
            if (msgEl) msgEl.textContent = `Match detected (mean difference ${Math.round(avgErr)}%). Ready to save.`;
          } else {
            statusEl?.classList.remove('alert-success');
            statusEl?.classList.add('alert-info');
            if (msgEl) msgEl.textContent = `Current difference from captured pose: ${Math.round(avgErr)}%. Move into the pose to verify.`;
          }
        }
      };
      onTick(sensors.getLatest());
      unsub = sensors.subscribe(onTick);
    }
  };

  renderStep();
}

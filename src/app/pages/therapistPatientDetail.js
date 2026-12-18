// Therapist Patient Detail — review sessions, movement trends, assign exercises and add notes.

import { esc, formatDate, formatDateTime, formatMinutes, formatShortDate } from '../../shared/dom.js';
import { DISCLAIMER_TEXT } from '../../shared/constants.js';
import { icon } from '../../shared/icons.js';
import { EXERCISES, getExerciseById } from '../data/exercises.js';
import { store } from '../store.js';
import { exportSessionsCsv } from '../services/reports.js';
import { renderChart } from '../components/charts.js';
import { showToast, sourceBadge } from '../components/ui.js';

export function renderTherapistPatientDetail(container, patientId) {
  const draw = () => {
    const patient = store.getPatientById(patientId);
    if (!patient) {
      container.innerHTML = `
        <div class="page">
          <a href="#therapist/patients" class="back-link">${icon('arrow-left', { size: 16 })} Back to Patients</a>
          <div class="panel">
            <div class="empty-state">
              ${icon('users', { size: 28 })}
              <h3>Patient record not found</h3>
              <p>This patient record is no longer available. Return to the directory to select another patient.</p>
            </div>
          </div>
        </div>
      `;
      return;
    }

    const sessions = [...patient.sessions].sort(
      (a, b) => new Date(a.completedAt || a.startedAt) - new Date(b.completedAt || b.startedAt)
    );
    const totalSec = sessions.reduce((a, x) => a + (x.durationSec || 0), 0);
    const latest = sessions[sessions.length - 1] || null;

    const planRows = patient.assignedPlan.length
      ? patient.assignedPlan
          .map((item) => {
            const ex = getExerciseById(item.exerciseId);
            return `
              <li class="list-row">
                <div class="row-main">
                  <div class="row-title">${esc(ex.name)}</div>
                  <div class="row-meta">
                    <span class="num">${item.targetReps} reps</span>
                    <span class="num">Target: ${item.targetValue}${esc(ex.metricUnit)}</span>
                  </div>
                  ${item.note ? `<p class="hint" style="margin-top:4px;">${esc(item.note)}</p>` : ''}
                </div>
                <div class="row-actions">
                  <button type="button" class="btn btn-ghost btn-icon btn-sm" data-rm-plan="${esc(item.exerciseId)}" aria-label="Remove ${esc(ex.name)} from plan">
                    ${icon('trash', { size: 15 })}
                  </button>
                </div>
              </li>
            `;
          })
          .join('')
      : `<li class="list-row"><div class="row-main"><div class="row-meta">No exercises assigned yet.</div></div></li>`;

    const exerciseOptions = EXERCISES.map(
      (e) => `<option value="${esc(e.id)}">${esc(e.name)} (${esc(e.metricUnit)})</option>`
    ).join('');

    const sessionRows = [...sessions]
      .reverse()
      .map(
        (sess) => `
          <tr>
            <td class="td-primary">
              <div class="cell-title">${esc(sess.exerciseName)}</div>
              <div class="cell-sub">${formatDateTime(sess.completedAt || sess.startedAt)}</div>
            </td>
            <td data-label="Duration" class="num">${formatMinutes(sess.durationSec)}</td>
            <td data-label="Reps" class="num">${sess.repsCompleted}/${sess.repsTarget}</td>
            <td data-label="Peak flex" class="num">${sess.peakFlexPct}%</td>
            <td data-label="Peak grip" class="num">${sess.peakGripN} N</td>
            <td data-label="Wrist" class="num">${sess.wristRangeDeg}°</td>
            <td data-label="Source">${sourceBadge(sess.source)}</td>
          </tr>
        `
      )
      .join('');

    const notesHtml = patient.notes.length
      ? patient.notes
          .map(
            (n) => `
              <li class="list-row">
                <div class="row-main">
                  <div class="row-title">${esc(n.author)}</div>
                  <p style="margin-top:4px; font-size: var(--text-sm);">${esc(n.text)}</p>
                  <div class="row-meta"><span>${formatDate(n.createdAt)}</span></div>
                </div>
              </li>
            `
          )
          .join('')
      : `<li class="list-row"><div class="row-main"><div class="row-meta">No clinical notes added yet.</div></div></li>`;

    container.innerHTML = `
      <div class="page">
        <div class="print-only" style="margin-bottom: 16px; border-bottom: 1px solid #ccc; padding-bottom: 12px;">
          <h1>NEUROLINK — Patient Rehabilitation Summary</h1>
          <p>${esc(patient.name)} (${esc(patient.code)}) · ${esc(patient.hand)} · Printed ${formatDate(Date.now())}</p>
          <p style="font-size:12px; color:#555; margin-top:4px;">${esc(DISCLAIMER_TEXT)}</p>
        </div>

        <a href="#therapist/patients" class="back-link no-print">${icon('arrow-left', { size: 16 })} Back to Patients</a>

        <header class="page-header no-print">
          <div>
            <h1 class="page-title" tabindex="-1">${esc(patient.name)}</h1>
            <p class="page-subtitle">
              ${esc(patient.code)} · ${esc(patient.hand)} ·
              ${patient.source === 'demo' ? 'Demo patient record' : 'Current local patient profile'}
            </p>
          </div>
          <div class="page-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-tp-csv ${sessions.length ? '' : 'disabled'}>
              ${icon('download', { size: 16 })} Export CSV
            </button>
            <button type="button" class="btn btn-primary btn-sm" data-tp-print>
              ${icon('printer', { size: 16 })} Print report
            </button>
          </div>
        </header>

        <div class="stack">
          <section class="panel" aria-label="Patient summary">
            <div class="stats">
              <div class="stat">
                <div class="stat-label">Logged sessions</div>
                <div class="stat-value num">${sessions.length}</div>
              </div>
              <div class="stat">
                <div class="stat-label">Total exercise time</div>
                <div class="stat-value num">${formatMinutes(totalSec)}</div>
              </div>
              <div class="stat">
                <div class="stat-label">Latest peak flexion</div>
                <div class="stat-value num">${latest ? `${latest.peakFlexPct}<span class="stat-unit">%</span>` : '—'}</div>
              </div>
              <div class="stat">
                <div class="stat-label">Latest peak grip</div>
                <div class="stat-value num">${latest ? `${latest.peakGripN}<span class="stat-unit">N</span>` : '—'}</div>
              </div>
            </div>
          </section>

          <div class="grid-2">
            <section class="panel" aria-labelledby="tpd-flex-h">
              <div class="panel-header"><h2 class="panel-title" id="tpd-flex-h">Finger movement trend (%)</h2></div>
              <div class="panel-body"><div data-tpd-flex></div></div>
            </section>
            <section class="panel" aria-labelledby="tpd-grip-h">
              <div class="panel-header"><h2 class="panel-title" id="tpd-grip-h">Grip pressure trend (N)</h2></div>
              <div class="panel-body"><div data-tpd-grip></div></div>
            </section>
          </div>

          <div class="grid-2">
            <!-- Assigned Plan -->
            <section class="panel" aria-labelledby="tpd-plan-h">
              <div class="panel-header">
                <h2 class="panel-title" id="tpd-plan-h">Assigned rehabilitation plan</h2>
              </div>
              <ul class="list-rows">${planRows}</ul>
              <form class="panel-body no-print" id="assign-plan-form" style="border-top: 1px solid var(--color-border);">
                <div class="sensor-group-title">Add or update exercise target</div>
                <div class="field">
                  <label class="label" for="ap-ex">Exercise</label>
                  <select class="select" id="ap-ex" name="exerciseId">${exerciseOptions}</select>
                </div>
                <div class="form-grid" style="margin-top: var(--sp-1-5);">
                  <div class="field">
                    <label class="label" for="ap-reps">Target repetitions</label>
                    <input class="input" id="ap-reps" name="targetReps" type="number" min="1" max="50" value="10" required />
                  </div>
                  <div class="field">
                    <label class="label" for="ap-val">Target reading</label>
                    <input class="input" id="ap-val" name="targetValue" type="number" min="5" max="100" value="70" required />
                  </div>
                </div>
                <div class="field" style="margin-top: var(--sp-1-5);">
                  <label class="label" for="ap-note">Guidance note</label>
                  <input class="input" id="ap-note" name="note" type="text" placeholder="Optional instruction shown to the patient" />
                </div>
                <div class="form-actions">
                  <button type="submit" class="btn btn-primary btn-sm">Save to plan</button>
                </div>
              </form>
            </section>

            <!-- Therapist notes -->
            <section class="panel" aria-labelledby="tpd-notes-h">
              <div class="panel-header">
                <h2 class="panel-title" id="tpd-notes-h">Therapist notes</h2>
              </div>
              <ul class="list-rows">${notesHtml}</ul>
              <form class="panel-body no-print" id="add-note-form" style="border-top: 1px solid var(--color-border);">
                <div class="field">
                  <label class="label" for="tn-text">Add session review note</label>
                  <textarea class="textarea" id="tn-text" name="text" placeholder="Record observations or plan adjustments…"></textarea>
                </div>
                <div class="form-actions">
                  <button type="submit" class="btn btn-primary btn-sm">Add note</button>
                </div>
              </form>
            </section>
          </div>

          <!-- Sessions table -->
          <section class="panel" aria-labelledby="tpd-sess-h">
            <div class="panel-header">
              <h2 class="panel-title" id="tpd-sess-h">Recent sessions</h2>
            </div>
            ${
              sessions.length
                ? `
              <div class="table-wrap">
                <table class="table table-responsive">
                  <thead>
                    <tr>
                      <th>Exercise</th>
                      <th>Duration</th>
                      <th>Reps</th>
                      <th>Peak flexion</th>
                      <th>Peak grip</th>
                      <th>Wrist range</th>
                      <th>Source</th>
                    </tr>
                  </thead>
                  <tbody>${sessionRows}</tbody>
                </table>
              </div>
            `
                : `<div class="panel-body"><p class="hint">No sessions logged for this patient yet.</p></div>`
            }
          </section>
        </div>
      </div>
    `;

    const labels = sessions.map((x) => formatShortDate(x.completedAt || x.startedAt));
    renderChart(container.querySelector('[data-tpd-flex]'), {
      type: 'line',
      title: 'Finger movement trend',
      unit: '%',
      yMax: 100,
      labels,
      series: [{ name: 'Peak flexion', values: sessions.map((x) => x.peakFlexPct || 0), color: 'var(--chart-1)' }],
    });
    renderChart(container.querySelector('[data-tpd-grip]'), {
      type: 'bar',
      title: 'Grip pressure trend',
      unit: ' N',
      yMax: 50,
      labels,
      series: [{ name: 'Peak grip', values: sessions.map((x) => x.peakGripN || 0), color: 'var(--chart-2)' }],
    });

    container.querySelector('[data-tp-csv]')?.addEventListener('click', () => {
      exportSessionsCsv(patient, sessions);
      showToast('CSV exported.', { tone: 'success' });
    });
    container.querySelector('[data-tp-print]')?.addEventListener('click', () => window.print());

    const mutatePatient = (fn) => {
      store.update((st) => {
        if (patientId === 'self') {
          fn({ assignedPlan: st.assignedPlan, notes: st.therapistNotes });
        } else {
          const target = st.demoPatients.find((p) => p.id === patientId);
          if (target) fn(target);
        }
      }, 'therapist');
    };

    container.querySelectorAll('[data-rm-plan]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const exId = btn.dataset.rmPlan;
        mutatePatient((p) => {
          const idx = p.assignedPlan.findIndex((x) => x.exerciseId === exId);
          if (idx >= 0) p.assignedPlan.splice(idx, 1);
        });
        showToast('Exercise removed from plan.', { tone: 'info' });
        draw();
      });
    });

    container.querySelector('#assign-plan-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const exId = form.exerciseId.value;
      const reps = Math.max(1, Number(form.targetReps.value) || 8);
      const val = Math.max(5, Number(form.targetValue.value) || 60);
      const note = form.note.value.trim();

      mutatePatient((p) => {
        const existing = p.assignedPlan.find((x) => x.exerciseId === exId);
        if (existing) {
          existing.targetReps = reps;
          existing.targetValue = val;
          existing.note = note;
          existing.isDemoTarget = false;
        } else {
          p.assignedPlan.push({
            exerciseId: exId,
            targetReps: reps,
            targetValue: val,
            note,
            isDemoTarget: false,
          });
        }
      });
      showToast('Rehabilitation plan updated.', { tone: 'success' });
      draw();
    });

    container.querySelector('#add-note-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const text = form.text.value.trim();
      if (!text) {
        showToast('Enter a note before saving.', { tone: 'warning' });
        return;
      }
      mutatePatient((p) => {
        p.notes.unshift({
          id: `note-${Date.now()}`,
          author: store.get().profile.therapistName || 'Physiotherapist',
          createdAt: new Date().toISOString(),
          text,
          source: 'recorded',
        });
      });
      showToast('Therapist note saved.', { tone: 'success' });
      draw();
    });
  };

  draw();
  return () => {};
}

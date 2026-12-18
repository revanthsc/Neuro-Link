// Rehabilitation page — guided exercises, focused active session view and optional interactive training.

import { clamp, esc, formatDuration, formatMinutes } from '../../shared/dom.js';
import { icon } from '../../shared/icons.js';
import { EXERCISES, getExerciseById } from '../data/exercises.js';
import { store } from '../store.js';
import { sensors } from '../services/sensors.js';
import {
  endSession,
  getSessionState,
  logManualRep,
  pauseSession,
  resetSessionToIdle,
  resumeSession,
  startSession,
  subscribeSession,
} from '../services/session.js';
import { bindLiveMonitor, renderLiveMonitorPanel } from '../components/liveMonitor.js';
import { bindSimControls, renderSimControlsPanel } from '../components/simControls.js';
import { bindCoordinationGame, renderCoordinationGame } from '../components/game.js';
import { showToast, sourceBadge } from '../components/ui.js';

export function renderRehabilitation(container, { exerciseId = null } = {}) {
  if (exerciseId && getSessionState().status === 'idle') {
    startSession(exerciseId);
  }

  const sess = getSessionState();
  if (sess.status === 'running' || sess.status === 'paused' || sess.status === 'completed') {
    return renderActiveSessionView(container);
  }
  return renderExerciseCatalog(container);
}

function renderExerciseCatalog(container) {
  const s = store.get();
  const planMap = new Map(s.assignedPlan.map((p) => [p.exerciseId, p]));

  const rows = EXERCISES.map((ex) => {
    const planItem = planMap.get(ex.id);
    const targetReps = planItem?.targetReps ?? ex.defaultReps;
    const targetVal = planItem?.targetValue ?? ex.defaultTarget;
    const isDemoTarget = planItem ? Boolean(planItem.isDemoTarget) : true;

    return `
      <li class="exercise-row">
        <div>
          <div class="cluster">
            <h3>${esc(ex.name)}</h3>
            <span class="badge">${esc(ex.difficulty)}</span>
            ${planItem ? '<span class="badge badge-info">In your plan</span>' : ''}
          </div>
          <p class="exercise-summary">${esc(ex.summary)}</p>
          <div class="exercise-meta">
            <span>${icon('clock', { size: 14 })} Est. ${formatMinutes(ex.durationSec)}</span>
            <span>${icon('target', { size: 14 })} ${targetReps} repetitions</span>
            <span>${icon('gauge', { size: 14 })} ${esc(ex.metricLabel)} target: ${targetVal}${esc(ex.metricUnit)}${isDemoTarget ? ' (demo value)' : ''}</span>
          </div>
          ${planItem?.note ? `<p class="exercise-note">${esc(planItem.note)}</p>` : ''}
          <details class="disclosure">
            <summary>${icon('chevron-right', { size: 16 })} Step-by-step instructions</summary>
            <div class="disclosure-body">
              <ol>${ex.instructions.map((step) => `<li>${esc(step)}</li>`).join('')}</ol>
            </div>
          </details>
        </div>
        <div class="exercise-actions">
          <button type="button" class="btn btn-primary" data-start-ex="${esc(ex.id)}">
            ${icon('play', { size: 16 })} Start session
          </button>
        </div>
      </li>
    `;
  }).join('');

  container.innerHTML = `
    <div class="page">
      <header class="page-header">
        <div>
          <h1 class="page-title" tabindex="-1">Rehabilitation</h1>
          <p class="page-subtitle">Follow guided hand exercises with live glove feedback, or practice finger control with interactive training.</p>
        </div>
      </header>

      <div class="stack">
        <section class="panel" aria-labelledby="rehab-ex-heading">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="rehab-ex-heading">Rehabilitation exercises</h2>
              <p class="hint">Targets marked as demo values can be updated by your physiotherapist in the Therapist view.</p>
            </div>
          </div>
          <ul class="exercise-list">${rows}</ul>
        </section>

        <div>
          <div class="section-head">
            <div>
              <h2 class="section-title">Interactive training</h2>
              <p>Optional coordination activity separate from your structured exercises.</p>
            </div>
          </div>
          ${renderCoordinationGame()}
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-start-ex]').forEach((btn) => {
    btn.addEventListener('click', () => {
      startSession(btn.dataset.startEx);
      window.location.hash = `#rehabilitation/session/${encodeURIComponent(btn.dataset.startEx)}`;
    });
  });

  const cleanupGame = bindCoordinationGame(container);
  return () => {
    cleanupGame();
  };
}

function renderActiveSessionView(container) {
  const sess = getSessionState();
  const ex = sess.exercise || getExerciseById(null);
  const rt = store.getRuntime();

  if (sess.status === 'completed' && sess.completedSummary) {
    const rec = sess.completedSummary;
    container.innerHTML = `
      <div class="page">
        <a href="#rehabilitation" class="back-link" data-back-rehab>${icon('arrow-left', { size: 16 })} Back to Rehabilitation</a>
        <header class="page-header">
          <div>
            <h1 class="page-title" tabindex="-1">Session summary</h1>
            <p class="page-subtitle">${esc(rec.exerciseName)} · ${sourceBadge(rec.source)}</p>
          </div>
        </header>

        <section class="panel">
          <div class="panel-body stack-sm">
            <div class="alert alert-success">
              ${icon('check-circle', { size: 18 })}
              <div class="alert-body">
                <div class="alert-title">Session saved to your history</div>
                <div>Recorded values are now available in Progress &amp; Reports.</div>
              </div>
            </div>

            <div class="summary-list">
              <div class="stat">
                <div class="stat-label">Duration</div>
                <div class="stat-value num">${formatDuration(rec.durationSec)}</div>
              </div>
              <div class="stat">
                <div class="stat-label">Repetitions</div>
                <div class="stat-value num">${rec.repsCompleted} / ${rec.repsTarget}</div>
              </div>
              <div class="stat">
                <div class="stat-label">Peak finger flexion</div>
                <div class="stat-value num">${rec.peakFlexPct}%</div>
              </div>
              <div class="stat">
                <div class="stat-label">Peak grip pressure</div>
                <div class="stat-value num">${rec.peakGripN} N</div>
              </div>
              <div class="stat">
                <div class="stat-label">Wrist roll range</div>
                <div class="stat-value num">${rec.wristRangeDeg}°</div>
              </div>
            </div>

            <div class="cluster">
              <a href="#progress" class="btn btn-primary">View Progress &amp; Reports</a>
              <button type="button" class="btn btn-secondary" data-repeat-ex="${esc(rec.exerciseId)}">Start another session</button>
              <a href="#rehabilitation" class="btn btn-ghost" data-back-rehab>Return to exercises</a>
            </div>
          </div>
        </section>
      </div>
    `;

    container.querySelectorAll('[data-back-rehab]').forEach((el) => {
      el.addEventListener('click', () => resetSessionToIdle());
    });
    container.querySelector('[data-repeat-ex]')?.addEventListener('click', (e) => {
      const id = e.currentTarget.dataset.repeatEx;
      startSession(id);
      renderActiveSessionView(container);
    });
    return () => {};
  }

  const targetMarkerPct = clamp((sess.targetValue / ex.maxScale) * 100, 0, 100);

  container.innerHTML = `
    <div class="page">
      <a href="#rehabilitation" class="back-link" data-exit-session>${icon('arrow-left', { size: 16 })} Back to Rehabilitation</a>
      <header class="page-header">
        <div>
          <h1 class="page-title" tabindex="-1">${esc(ex.name)}</h1>
          <p class="page-subtitle">
            ${esc(ex.difficulty)} · Target: ${sess.repsTarget} repetitions at ${sess.targetValue}${esc(ex.metricUnit)}${sess.isDemoTarget ? ' (demo target)' : ''}
          </p>
        </div>
        <div class="page-actions">
          ${
            rt.dataSource !== 'live' && rt.dataSource !== 'sim'
              ? `<button type="button" class="btn btn-secondary btn-sm" data-sess-demo>${icon('flask', { size: 16 })} Enable demo mode</button>`
              : ''
          }
        </div>
      </header>

      <div class="grid-session">
        <div class="stack">
          <section class="panel" aria-label="Active session controls">
            <div class="panel-body">
              <div class="session-status" data-sess-status aria-live="polite">
                ${sess.status === 'paused' ? (sess.pauseReason || 'Session paused.') : 'Session in progress.'}
              </div>

              <div class="session-figures">
                <div>
                  <div class="session-figure-label">Elapsed time</div>
                  <div class="session-figure-value num" data-sess-timer>${formatDuration(sess.elapsedSec)}</div>
                </div>
                <div>
                  <div class="session-figure-label">Repetitions</div>
                  <div class="session-figure-value num" data-sess-reps>${sess.repsCompleted} <small>/ ${sess.repsTarget}</small></div>
                </div>
              </div>

              <div>
                <div class="target-readout-head">
                  <span>Session progress</span>
                  <span class="num" data-sess-pct>0%</span>
                </div>
                <div class="bar bar-lg" role="progressbar" aria-label="Session repetition progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-sess-prog>
                  <span class="bar-fill" style="width: 0%"></span>
                </div>
              </div>

              <div class="target-readout">
                <div class="target-readout-head">
                  <span>${esc(ex.metricLabel)} (target ${sess.targetValue}${esc(ex.metricUnit)})</span>
                  <span class="num" data-sess-metric>—</span>
                </div>
                <div class="target-track">
                  <div class="bar bar-lg" role="progressbar" aria-label="${esc(ex.metricLabel)}" aria-valuemin="0" aria-valuemax="${ex.maxScale}" aria-valuenow="0" data-sess-metric-bar>
                    <span class="bar-fill" style="width: 0%"></span>
                  </div>
                  <span class="target-marker" style="left: ${targetMarkerPct}%" title="Target threshold: ${sess.targetValue}${esc(ex.metricUnit)}"></span>
                </div>
                <p class="hint" data-sess-cue style="margin-top: 6px;">
                  Reach ${sess.targetValue}${esc(ex.metricUnit)}, then relax below ${ex.restThreshold}${esc(ex.metricUnit)} to count a repetition.
                </p>
              </div>

              <div class="session-controls">
                <button type="button" class="btn btn-secondary" data-sess-pause ${sess.status === 'paused' ? 'hidden' : ''}>
                  ${icon('pause', { size: 16 })} Pause
                </button>
                <button type="button" class="btn btn-primary" data-sess-resume ${sess.status !== 'paused' ? 'hidden' : ''}>
                  ${icon('play', { size: 16 })} Resume
                </button>
                <button type="button" class="btn btn-secondary" data-sess-manual-rep>
                  ${icon('plus', { size: 16 })} Log repetition
                </button>
                <button type="button" class="btn btn-danger-outline" data-sess-end>
                  ${icon('stop', { size: 16 })} End and save
                </button>
              </div>
            </div>
          </section>

          <section class="panel" aria-labelledby="sess-inst-heading">
            <div class="panel-header">
              <h2 class="panel-title" id="sess-inst-heading">Instructions</h2>
            </div>
            <div class="panel-body">
              <ol class="instructions">
                ${ex.instructions.map((step) => `<li>${esc(step)}</li>`).join('')}
              </ol>
              ${sess.planItem?.note ? `<p class="exercise-note">${esc(sess.planItem.note)}</p>` : ''}
            </div>
          </section>
        </div>

        <div class="stack">
          ${renderLiveMonitorPanel({ showHand: true, idPrefix: 'sess', title: 'Live sensor feedback' })}
          ${renderSimControlsPanel()}
        </div>
      </div>
    </div>
  `;

  const updateUI = (st) => {
    if (st.status === 'completed') {
      renderActiveSessionView(container);
      return;
    }
    const timerEl = container.querySelector('[data-sess-timer]');
    const repsEl = container.querySelector('[data-sess-reps]');
    const pctEl = container.querySelector('[data-sess-pct]');
    const progBar = container.querySelector('[data-sess-prog]');
    const metricEl = container.querySelector('[data-sess-metric]');
    const metricBar = container.querySelector('[data-sess-metric-bar]');
    const cueEl = container.querySelector('[data-sess-cue]');
    const statusEl = container.querySelector('[data-sess-status]');
    const pauseBtn = container.querySelector('[data-sess-pause]');
    const resumeBtn = container.querySelector('[data-sess-resume]');

    if (timerEl) timerEl.textContent = formatDuration(st.elapsedSec);
    if (repsEl) repsEl.innerHTML = `${st.repsCompleted} <small>/ ${st.repsTarget}</small>`;

    const repPct = Math.min(100, Math.round((st.repsCompleted / Math.max(1, st.repsTarget)) * 100));
    if (pctEl) pctEl.textContent = `${repPct}%`;
    if (progBar) {
      progBar.setAttribute('aria-valuenow', String(repPct));
      const fill = progBar.querySelector('.bar-fill');
      if (fill) fill.style.width = `${repPct}%`;
    }

    if (st.currentMetric != null) {
      const mPct = clamp((st.currentMetric / ex.maxScale) * 100, 0, 100);
      if (metricEl) metricEl.textContent = `${st.currentMetric}${ex.metricUnit}`;
      if (metricBar) {
        metricBar.setAttribute('aria-valuenow', String(st.currentMetric));
        const fill = metricBar.querySelector('.bar-fill');
        if (fill) fill.style.width = `${mPct}%`;
      }
      if (cueEl) {
        cueEl.textContent = st.inRepZone
          ? `Target reached — relax smoothly below ${ex.restThreshold}${ex.metricUnit} to complete the repetition.`
          : `Move smoothly toward ${st.targetValue}${ex.metricUnit}.`;
      }
    }

    if (statusEl) {
      statusEl.textContent =
        st.status === 'paused'
          ? st.pauseReason || 'Session paused.'
          : st.repsCompleted >= st.repsTarget
          ? 'Repetition target reached. Select End and save whenever you are ready.'
          : 'Session in progress.';
    }
    if (pauseBtn) pauseBtn.hidden = st.status === 'paused';
    if (resumeBtn) resumeBtn.hidden = st.status !== 'paused';
  };

  container.querySelector('[data-sess-pause]')?.addEventListener('click', () => pauseSession());
  container.querySelector('[data-sess-resume]')?.addEventListener('click', () => resumeSession());
  container.querySelector('[data-sess-manual-rep]')?.addEventListener('click', () => {
    logManualRep();
    showToast('Repetition logged', { tone: 'info', durationMs: 1600 });
  });
  container.querySelector('[data-sess-end]')?.addEventListener('click', () => {
    endSession(true);
  });
  container.querySelector('[data-exit-session]')?.addEventListener('click', (e) => {
    e.preventDefault();
    endSession(false);
    window.location.hash = '#rehabilitation';
  });
  container.querySelector('[data-sess-demo]')?.addEventListener('click', () => {
    sensors.enableDemoMode();
  });

  updateUI(sess);
  const unsubSession = subscribeSession(updateUI);
  const cleanupMonitor = bindLiveMonitor(container);
  bindSimControls(container);
  let innerCleanup = null;
  const unsubConn = store.subscribe((topic) => {
    if (topic === 'connection') {
      unsubConn();
      unsubSession();
      cleanupMonitor();
      innerCleanup = renderActiveSessionView(container);
    }
  });

  return () => {
    unsubConn();
    unsubSession();
    cleanupMonitor();
    if (innerCleanup) innerCleanup();
  };
}

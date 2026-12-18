// Patient Overview page — rehabilitation-first summary, today's plan, live monitoring and trends.

import { esc, formatDateTime, formatMinutes, formatShortDate, isSameDay } from '../../shared/dom.js';
import { icon } from '../../shared/icons.js';
import { getExerciseById } from '../data/exercises.js';
import { store } from '../store.js';
import { sensors } from '../services/sensors.js';
import { bindLiveMonitor, renderLiveMonitorPanel } from '../components/liveMonitor.js';
import { bindSimControls, renderSimControlsPanel } from '../components/simControls.js';
import { bindTremorPanel, renderTremorPanel } from '../components/tremorPanel.js';
import { renderChart } from '../components/charts.js';
import { sourceBadge } from '../components/ui.js';

function greetingForHour() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function renderOverview(container) {
  let cleanups = [];

  const draw = () => {
    cleanups.forEach((fn) => fn && fn());
    cleanups = [];

    const s = store.get();
    const rt = store.getRuntime();
    const sessions = [...s.sessions].sort(
      (a, b) => new Date(b.completedAt || b.startedAt) - new Date(a.completedAt || a.startedAt)
    );

    const todaySessions = sessions.filter((x) => isSameDay(x.completedAt || x.startedAt, Date.now()));
    const completedTodayIds = new Set(todaySessions.map((x) => x.exerciseId));

    const totalDurationSec = sessions.reduce((acc, x) => acc + (x.durationSec || 0), 0);
    const latestFlex = sessions[0]?.peakFlexPct ?? null;
    const latestGrip = sessions[0]?.peakGripN ?? null;
    const latestWrist = sessions[0]?.wristRangeDeg ?? null;
    const hasOnlyDemo = sessions.length > 0 && sessions.every((x) => x.source === 'demo');

    const planRows = s.assignedPlan.length
      ? s.assignedPlan
          .map((item) => {
            const ex = getExerciseById(item.exerciseId);
            const done = completedTodayIds.has(ex.id);
            return `
              <li class="plan-item">
                <span class="plan-status ${done ? 'done' : ''}" aria-hidden="true">
                  ${icon(done ? 'check-circle' : 'circle', { size: 18 })}
                </span>
                <div class="row-main">
                  <div class="row-title">${esc(ex.name)}</div>
                  <div class="row-meta">
                    <span>${item.targetReps} reps</span>
                    <span>Target: ${item.targetValue}${esc(ex.metricUnit)}${item.isDemoTarget ? ' (demo)' : ''}</span>
                    ${done ? '<span class="badge badge-success">Done today</span>' : ''}
                  </div>
                </div>
                <div class="row-actions">
                  <a href="#rehabilitation/session/${encodeURIComponent(ex.id)}" class="btn ${done ? 'btn-secondary' : 'btn-primary'} btn-sm">
                    ${done ? 'Repeat' : 'Start'}
                  </a>
                </div>
              </li>
            `;
          })
          .join('')
      : `<li class="list-row"><div class="row-main"><div class="row-title">No exercises assigned</div><div class="row-meta">Browse the Rehabilitation page to begin a session.</div></div></li>`;

    const recentRows = sessions.slice(0, 5).map(
      (sess) => `
        <li class="list-row">
          <div class="row-main">
            <div class="row-title">${esc(sess.exerciseName)}</div>
            <div class="row-meta">
              <span>${formatDateTime(sess.completedAt || sess.startedAt)}</span>
              <span class="num">${sess.repsCompleted}/${sess.repsTarget} reps</span>
              <span class="num">${formatMinutes(sess.durationSec)}</span>
              ${sourceBadge(sess.source)}
            </div>
          </div>
        </li>
      `
    ).join('');

    const deviceStatusText =
      rt.dataSource === 'live'
        ? `Connected to ${rt.deviceName || 'NEUROLINK Glove'}`
        : rt.dataSource === 'sim'
        ? 'Demo mode active (simulated glove)'
        : rt.dataSource === 'disconnected'
        ? 'Glove disconnected'
        : 'No glove connected';

    const deviceBadgeClass =
      rt.dataSource === 'live'
        ? 'badge-success'
        : rt.dataSource === 'sim'
        ? 'badge-warning'
        : rt.dataSource === 'disconnected'
        ? 'badge-error'
        : '';

    const showWellness = s.settings.showWellnessDemo && rt.dataSource === 'sim';

    container.innerHTML = `
      <div class="page">
        <header class="page-header">
          <div>
            <h1 class="page-title" tabindex="-1">${greetingForHour()}, ${esc(s.profile.name)}</h1>
            <p class="page-subtitle">
              ${esc(s.profile.affectedHand)} rehabilitation overview ·
              ${todaySessions.length} ${todaySessions.length === 1 ? 'session' : 'sessions'} logged today
            </p>
          </div>
          <div class="page-actions">
            <a href="#rehabilitation" class="btn btn-primary">${icon('play', { size: 16 })} Start exercise</a>
            <a href="#devices" class="btn btn-secondary">${icon('bluetooth', { size: 16 })} My Devices</a>
          </div>
        </header>

        <div class="stack">
          <!-- Rehabilitation summary strip -->
          <section class="panel" aria-label="Rehabilitation summary">
            <div class="stats">
              <div class="stat">
                <div class="stat-label">Completed sessions</div>
                <div class="stat-value num">${sessions.length}</div>
                <div class="stat-note">${hasOnlyDemo ? 'Demo dataset' : `${todaySessions.length} today`}</div>
              </div>
              <div class="stat">
                <div class="stat-label">Total exercise duration</div>
                <div class="stat-value num">${formatMinutes(totalDurationSec)}</div>
                <div class="stat-note">${hasOnlyDemo ? 'Demo dataset' : 'Recorded history'}</div>
              </div>
              <div class="stat">
                <div class="stat-label">Recent peak flexion</div>
                <div class="stat-value num">${latestFlex != null ? `${latestFlex}<span class="stat-unit">%</span>` : '—'}</div>
                <div class="stat-note">${latestFlex != null ? 'Last logged session' : 'No sessions yet'}</div>
              </div>
              <div class="stat">
                <div class="stat-label">Recent peak grip</div>
                <div class="stat-value num">${latestGrip != null ? `${latestGrip}<span class="stat-unit">N</span>` : '—'}</div>
                <div class="stat-note">${latestWrist != null ? `Wrist range ${latestWrist}°` : 'No sessions yet'}</div>
              </div>
            </div>
          </section>

          <div class="grid-main">
            <!-- Primary column -->
            <div class="stack">
              ${renderLiveMonitorPanel({ showHand: true, idPrefix: 'ov', title: 'Hand movement monitoring' })}
              ${renderSimControlsPanel()}

              <section class="panel" aria-labelledby="ov-trend-heading">
                <div class="panel-header">
                  <div>
                    <h2 class="panel-title" id="ov-trend-heading">Recent movement trend</h2>
                    <p class="hint">Peak finger flexion (%) and grip pressure (N) across your most recent sessions${hasOnlyDemo ? ' (demo data)' : ''}.</p>
                  </div>
                  <a href="#progress" class="btn btn-secondary btn-sm">Full report</a>
                </div>
                <div class="panel-body">
                  <div data-ov-chart></div>
                </div>
              </section>
            </div>

            <!-- Secondary column -->
            <div class="stack">
              <section class="panel" aria-labelledby="ov-plan-heading">
                <div class="panel-header">
                  <h2 class="panel-title" id="ov-plan-heading">Today’s rehabilitation plan</h2>
                  <a href="#rehabilitation" class="btn btn-ghost btn-sm">All exercises</a>
                </div>
                <ul class="plain">${planRows}</ul>
              </section>

              <section class="panel" aria-labelledby="ov-device-heading">
                <div class="panel-header">
                  <h2 class="panel-title" id="ov-device-heading">Device status</h2>
                  <span class="badge ${deviceBadgeClass}">${esc(rt.dataSource === 'live' ? 'Connected' : rt.dataSource === 'sim' ? 'Demo' : 'Offline')}</span>
                </div>
                <div class="panel-body stack-sm">
                  <p class="hint">${esc(deviceStatusText)}</p>
                  <dl class="plain">
                    <div class="kv">
                      <dt>Glove sensors</dt>
                      <dd>${rt.dataSource === 'live' || rt.dataSource === 'sim' ? 'Flex · Grip · IMU' : 'Unavailable'}</dd>
                    </div>
                    <div class="kv">
                      <dt>Battery</dt>
                      <dd>${rt.deviceBattery != null ? `${rt.deviceBattery}%` : 'Not reported'}</dd>
                    </div>
                    <div class="kv">
                      <dt>Wristband</dt>
                      <dd>Planned</dd>
                    </div>
                  </dl>
                  <div class="cluster">
                    <a href="#devices" class="btn btn-secondary btn-sm">Manage devices</a>
                    ${
                      rt.dataSource !== 'sim' && rt.dataSource !== 'live'
                        ? `<button type="button" class="btn btn-ghost btn-sm" data-ov-demo>Try demo mode</button>`
                        : ''
                    }
                  </div>
                </div>
              </section>

              ${renderTremorPanel()}

              <section class="panel" aria-labelledby="ov-recent-heading">
                <div class="panel-header">
                  <h2 class="panel-title" id="ov-recent-heading">Recent activity</h2>
                  <a href="#progress" class="btn btn-ghost btn-sm">History</a>
                </div>
                ${
                  sessions.length
                    ? `<ul class="list-rows">${recentRows}</ul>`
                    : `<div class="panel-body"><p class="hint">No sessions recorded yet. Start an exercise to record your first session.</p></div>`
                }
              </section>

              ${
                showWellness
                  ? `
                <section class="panel panel-demo" aria-labelledby="ov-wellness-heading">
                  <div class="panel-header">
                    <div>
                      <h2 class="panel-title" id="ov-wellness-heading">Optional wellness metrics</h2>
                      <p class="hint">Simulated wristband preview. Companion fitness band hardware is planned.</p>
                    </div>
                    <span class="badge badge-warning">Simulated</span>
                  </div>
                  <div class="panel-body">
                    <dl class="plain">
                      <div class="kv"><dt>Heart rate</dt><dd class="num" data-well-hr>—</dd></div>
                      <div class="kv"><dt>Skin temperature</dt><dd class="num" data-well-temp>—</dd></div>
                      <div class="kv"><dt>Daily steps</dt><dd class="num" data-well-steps>—</dd></div>
                      <div class="kv"><dt>Estimated energy</dt><dd class="num" data-well-cal>—</dd></div>
                    </dl>
                  </div>
                </section>
              `
                  : ''
              }
            </div>
          </div>
        </div>
      </div>
    `;

    const recentChrono = [...sessions].slice(0, 8).reverse();
    const chartHost = container.querySelector('[data-ov-chart]');
    renderChart(chartHost, {
      type: 'line',
      title: 'Recent peak finger flexion',
      unit: '%',
      yMax: 100,
      labels: recentChrono.map((x) => formatShortDate(x.completedAt || x.startedAt)),
      series: [
        { name: 'Peak flexion', values: recentChrono.map((x) => x.peakFlexPct || 0), color: 'var(--chart-1)' },
        { name: 'Average flexion', values: recentChrono.map((x) => x.avgFlexPct || 0), color: 'var(--chart-2)' },
      ],
      emptyMessage: 'Complete a rehabilitation session to plot movement trends.',
    });

    cleanups.push(bindLiveMonitor(container));
    bindSimControls(container);
    cleanups.push(bindTremorPanel(container));

    container.querySelector('[data-ov-demo]')?.addEventListener('click', () => {
      sensors.enableDemoMode();
    });

    if (showWellness) {
      const updateWellness = (r) => {
        if (!r?.wellness) return;
        const hr = container.querySelector('[data-well-hr]');
        const tmp = container.querySelector('[data-well-temp]');
        const st = container.querySelector('[data-well-steps]');
        const cal = container.querySelector('[data-well-cal]');
        if (hr) hr.textContent = `${r.wellness.heartRateBpm} bpm`;
        if (tmp) tmp.textContent = `${r.wellness.skinTempC} °C`;
        if (st) st.textContent = `${r.wellness.steps.toLocaleString()} steps`;
        if (cal) cal.textContent = `${r.wellness.caloriesKcal} kcal`;
      };
      updateWellness(sensors.getLatest());
      cleanups.push(sensors.subscribe(updateWellness));
    }
  };

  draw();
  const unsubConn = store.subscribe((topic) => {
    if (topic === 'connection') draw();
  });

  return () => {
    unsubConn();
    cleanups.forEach((fn) => fn && fn());
  };
}

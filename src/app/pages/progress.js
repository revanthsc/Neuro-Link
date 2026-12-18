// Progress & Reports page — session history, movement trend charts, therapist feedback and exports.

import { esc, formatDate, formatDateTime, formatMinutes, formatShortDate } from '../../shared/dom.js';
import { DISCLAIMER_TEXT } from '../../shared/constants.js';
import { icon } from '../../shared/icons.js';
import { store } from '../store.js';
import { exportProgressJson, exportSessionsCsv } from '../services/reports.js';
import { renderChart } from '../components/charts.js';
import { showToast, sourceBadge } from '../components/ui.js';

let currentRange = '30'; // '7' | '30' | 'all'
let currentSourceFilter = 'all'; // 'all' | 'recorded' | 'demo'

function filterSessions(sessions, range, sourceFilter) {
  const now = Date.now();
  const maxAgeMs =
    range === '7' ? 7 * 86400000 : range === '30' ? 30 * 86400000 : Infinity;

  return sessions
    .filter((x) => {
      const t = new Date(x.completedAt || x.startedAt).getTime();
      if (Number.isFinite(maxAgeMs) && now - t > maxAgeMs) return false;
      if (sourceFilter === 'recorded' && x.source === 'demo') return false;
      if (sourceFilter === 'demo' && x.source !== 'demo') return false;
      return true;
    })
    .sort((a, b) => new Date(a.completedAt || a.startedAt) - new Date(b.completedAt || b.startedAt));
}

export function renderProgress(container) {
  const s = store.get();
  const patient = store.getPatientById('self');

  const draw = () => {
    const filtered = filterSessions(s.sessions, currentRange, currentSourceFilter);
    const totalSec = filtered.reduce((acc, x) => acc + (x.durationSec || 0), 0);
    const totalReps = filtered.reduce((acc, x) => acc + (x.repsCompleted || 0), 0);
    const avgFlex = filtered.length
      ? Math.round(filtered.reduce((acc, x) => acc + (x.peakFlexPct || 0), 0) / filtered.length)
      : null;
    const avgGrip = filtered.length
      ? (filtered.reduce((acc, x) => acc + (x.peakGripN || 0), 0) / filtered.length).toFixed(1)
      : null;

    const hasDemo = filtered.some((x) => x.source === 'demo');

    const tableRows = [...filtered]
      .reverse()
      .map(
        (sess) => `
          <tr>
            <td class="td-primary">
              <div class="cell-title">${esc(sess.exerciseName)}</div>
              <div class="cell-sub">${formatDateTime(sess.completedAt || sess.startedAt)}</div>
            </td>
            <td data-label="Duration" class="num">${formatMinutes(sess.durationSec)}</td>
            <td data-label="Repetitions" class="num">${sess.repsCompleted} / ${sess.repsTarget}</td>
            <td data-label="Peak flexion" class="num">${sess.peakFlexPct}%</td>
            <td data-label="Peak grip" class="num">${sess.peakGripN} N</td>
            <td data-label="Wrist range" class="num">${sess.wristRangeDeg}°</td>
            <td data-label="Source">${sourceBadge(sess.source)}</td>
          </tr>
        `
      )
      .join('');

    const notesHtml = s.therapistNotes.length
      ? `<ul class="list-rows">${s.therapistNotes
          .map(
            (n) => `
              <li class="list-row">
                <div class="row-main">
                  <div class="row-title">${esc(n.author)} ${n.source === 'demo' ? '<span class="badge">Demo data</span>' : ''}</div>
                  <p style="margin-top: 4px; font-size: var(--text-sm);">${esc(n.text)}</p>
                  <div class="row-meta"><span>${formatDate(n.createdAt)}</span></div>
                </div>
              </li>
            `
          )
          .join('')}</ul>`
      : `<div class="panel-body"><p class="hint">No physiotherapist notes recorded yet.</p></div>`;

    container.innerHTML = `
      <div class="page">
        <div class="print-only" style="margin-bottom: 16px; border-bottom: 1px solid #ccc; padding-bottom: 12px;">
          <h1>NEUROLINK — Rehabilitation Progress Report</h1>
          <p>Patient: ${esc(patient.name)} (${esc(patient.code)}) · ${esc(patient.hand)} · Printed ${formatDate(Date.now())}</p>
          <p style="font-size: 12px; color: #555; margin-top: 4px;">${esc(DISCLAIMER_TEXT)}</p>
        </div>

        <header class="page-header no-print">
          <div>
            <h1 class="page-title" tabindex="-1">Progress &amp; Reports</h1>
            <p class="page-subtitle">Review recorded rehabilitation sessions, movement trends and exportable summaries.</p>
          </div>
          <div class="page-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-exp-csv ${filtered.length ? '' : 'disabled'}>
              ${icon('download', { size: 16 })} Export CSV
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-exp-json ${filtered.length ? '' : 'disabled'}>
              ${icon('file', { size: 16 })} Export JSON
            </button>
            <button type="button" class="btn btn-primary btn-sm" data-exp-print ${filtered.length ? '' : 'disabled'}>
              ${icon('printer', { size: 16 })} Print report
            </button>
          </div>
        </header>

        <div class="stack">
          <div class="toolbar no-print">
            <fieldset class="segmented" aria-label="Date range filter">
              <legend class="visually-hidden">Date range</legend>
              <label class="choice">
                <input type="radio" name="prog-range" value="7" ${currentRange === '7' ? 'checked' : ''} />
                <span>Last 7 days</span>
              </label>
              <label class="choice">
                <input type="radio" name="prog-range" value="30" ${currentRange === '30' ? 'checked' : ''} />
                <span>Last 30 days</span>
              </label>
              <label class="choice">
                <input type="radio" name="prog-range" value="all" ${currentRange === 'all' ? 'checked' : ''} />
                <span>All time</span>
              </label>
            </fieldset>

            <label class="field-inline">
              <span>Data source</span>
              <select class="select select-sm" data-source-filter aria-label="Filter by data source">
                <option value="all" ${currentSourceFilter === 'all' ? 'selected' : ''}>All sessions</option>
                <option value="recorded" ${currentSourceFilter === 'recorded' ? 'selected' : ''}>Recorded &amp; simulated only</option>
                <option value="demo" ${currentSourceFilter === 'demo' ? 'selected' : ''}>Demo dataset only</option>
              </select>
            </label>
          </div>

          ${
            hasDemo
              ? `
            <div class="alert alert-info no-print">
              ${icon('info', { size: 18 })}
              <div class="alert-body">
                <div>This view includes clearly labelled <strong>Demo data</strong> sessions for demonstration. You can filter them out above or remove demo data in <a href="#settings">Settings</a>.</div>
              </div>
            </div>
          `
              : ''
          }

          <!-- Summary stats -->
          <section class="panel" aria-label="Period summary">
            <div class="stats">
              <div class="stat">
                <div class="stat-label">Sessions</div>
                <div class="stat-value num">${filtered.length}</div>
                <div class="stat-note">${totalReps} total reps</div>
              </div>
              <div class="stat">
                <div class="stat-label">Rehabilitation duration</div>
                <div class="stat-value num">${formatMinutes(totalSec)}</div>
                <div class="stat-note">In selected period</div>
              </div>
              <div class="stat">
                <div class="stat-label">Average peak flexion</div>
                <div class="stat-value num">${avgFlex != null ? `${avgFlex}<span class="stat-unit">%</span>` : '—'}</div>
                <div class="stat-note">Across listed sessions</div>
              </div>
              <div class="stat">
                <div class="stat-label">Average peak grip</div>
                <div class="stat-value num">${avgGrip != null ? `${avgGrip}<span class="stat-unit">N</span>` : '—'}</div>
                <div class="stat-note">Calibrated force units</div>
              </div>
            </div>
          </section>

          <!-- Charts -->
          <div class="grid-2">
            <section class="panel" aria-labelledby="ch-flex-h">
              <div class="panel-header">
                <h2 class="panel-title" id="ch-flex-h">Finger movement trends</h2>
                <span class="hint">Unit: % flexion</span>
              </div>
              <div class="panel-body"><div data-ch-flex></div></div>
            </section>

            <section class="panel" aria-labelledby="ch-grip-h">
              <div class="panel-header">
                <h2 class="panel-title" id="ch-grip-h">Grip pressure trends</h2>
                <span class="hint">Unit: Newtons (N)</span>
              </div>
              <div class="panel-body"><div data-ch-grip></div></div>
            </section>

            <section class="panel" aria-labelledby="ch-wrist-h">
              <div class="panel-header">
                <h2 class="panel-title" id="ch-wrist-h">Wrist movement range</h2>
                <span class="hint">Unit: degrees (°)</span>
              </div>
              <div class="panel-body"><div data-ch-wrist></div></div>
            </section>

            <section class="panel" aria-labelledby="ch-dur-h">
              <div class="panel-header">
                <h2 class="panel-title" id="ch-dur-h">Session duration</h2>
                <span class="hint">Unit: minutes</span>
              </div>
              <div class="panel-body"><div data-ch-dur></div></div>
            </section>
          </div>

          <!-- Session history -->
          <section class="panel" aria-labelledby="hist-h">
            <div class="panel-header">
              <h2 class="panel-title" id="hist-h">Session history</h2>
              <span class="hint">${filtered.length} ${filtered.length === 1 ? 'record' : 'records'}</span>
            </div>
            ${
              filtered.length
                ? `
              <div class="table-wrap">
                <table class="table table-responsive">
                  <thead>
                    <tr>
                      <th>Exercise</th>
                      <th>Duration</th>
                      <th>Repetitions</th>
                      <th>Peak flexion</th>
                      <th>Peak grip</th>
                      <th>Wrist range</th>
                      <th>Source</th>
                    </tr>
                  </thead>
                  <tbody>${tableRows}</tbody>
                </table>
              </div>
            `
                : `
              <div class="empty-state">
                ${icon('chart', { size: 28 })}
                <h3>No sessions match these filters</h3>
                <p>Complete a guided exercise on the Rehabilitation page or adjust your date and source filters.</p>
                <div class="empty-actions">
                  <a href="#rehabilitation" class="btn btn-primary btn-sm">Go to Rehabilitation</a>
                </div>
              </div>
            `
            }
          </section>

          <!-- Therapist notes -->
          <section class="panel" aria-labelledby="prog-notes-h">
            <div class="panel-header">
              <h2 class="panel-title" id="prog-notes-h">Physiotherapist feedback</h2>
            </div>
            ${notesHtml}
          </section>
        </div>
      </div>
    `;

    const labels = filtered.map((x) => formatShortDate(x.completedAt || x.startedAt));
    renderChart(container.querySelector('[data-ch-flex]'), {
      type: 'line',
      title: 'Finger movement trends',
      unit: '%',
      yMax: 100,
      labels,
      series: [
        { name: 'Peak flexion', values: filtered.map((x) => x.peakFlexPct || 0), color: 'var(--chart-1)' },
        { name: 'Average flexion', values: filtered.map((x) => x.avgFlexPct || 0), color: 'var(--chart-2)' },
      ],
    });
    renderChart(container.querySelector('[data-ch-grip]'), {
      type: 'bar',
      title: 'Grip pressure trends',
      unit: ' N',
      yMax: 50,
      labels,
      series: [{ name: 'Peak grip', values: filtered.map((x) => x.peakGripN || 0), color: 'var(--chart-1)' }],
    });
    renderChart(container.querySelector('[data-ch-wrist]'), {
      type: 'line',
      title: 'Wrist movement range',
      unit: '°',
      yMax: 90,
      labels,
      series: [{ name: 'Wrist roll range', values: filtered.map((x) => x.wristRangeDeg || 0), color: 'var(--chart-3)' }],
    });
    renderChart(container.querySelector('[data-ch-dur]'), {
      type: 'bar',
      title: 'Session duration',
      unit: ' min',
      labels,
      series: [
        {
          name: 'Duration',
          values: filtered.map((x) => Number(((x.durationSec || 0) / 60).toFixed(1))),
          color: 'var(--chart-2)',
        },
      ],
    });

    container.querySelectorAll('input[name="prog-range"]').forEach((r) => {
      r.addEventListener('change', (e) => {
        currentRange = e.target.value;
        draw();
      });
    });
    container.querySelector('[data-source-filter]')?.addEventListener('change', (e) => {
      currentSourceFilter = e.target.value;
      draw();
    });
    container.querySelector('[data-exp-csv]')?.addEventListener('click', () => {
      exportSessionsCsv(patient, filtered);
      showToast('CSV report downloaded.', { tone: 'success' });
    });
    container.querySelector('[data-exp-json]')?.addEventListener('click', () => {
      exportProgressJson(patient, filtered);
      showToast('JSON report downloaded.', { tone: 'success' });
    });
    container.querySelector('[data-exp-print]')?.addEventListener('click', () => {
      window.print();
    });
  };

  draw();
  return () => {};
}

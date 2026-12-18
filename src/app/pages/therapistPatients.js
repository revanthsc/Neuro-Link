// Therapist Patients Directory — clinical management list with search and status filters.

import { esc, formatDate } from '../../shared/dom.js';
import { icon } from '../../shared/icons.js';
import { store } from '../store.js';

let searchTerm = '';
let statusFilter = 'all';

export function renderTherapistPatients(container) {
  const draw = () => {
    const patients = store.getAllPatients();
    const filtered = patients.filter((p) => {
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        if (!p.name.toLowerCase().includes(q) && !p.code.toLowerCase().includes(q)) return false;
      }
      if (statusFilter !== 'all' && p.status.toLowerCase() !== statusFilter) return false;
      return true;
    });

    const totalSessions = patients.reduce((acc, p) => acc + p.sessions.length, 0);
    const reviewCount = patients.filter((p) => p.status === 'Review needed').length;

    const rows = filtered
      .map((p) => {
        const sorted = [...p.sessions].sort(
          (a, b) => new Date(b.completedAt || b.startedAt) - new Date(a.completedAt || a.startedAt)
        );
        const last = sorted[0];
        const statusClass =
          p.status === 'Review needed'
            ? 'badge-warning'
            : p.status === 'Connected'
            ? 'badge-success'
            : 'badge-info';

        return `
          <tr>
            <td class="td-primary">
              <a href="#therapist/patient/${encodeURIComponent(p.id)}" class="cell-title">${esc(p.name)}</a>
              <div class="cell-sub">${esc(p.code)} ${p.source === 'demo' ? '· Demo patient' : '· Current local profile'}</div>
            </td>
            <td data-label="Hand">${esc(p.hand)}</td>
            <td data-label="Assigned exercises" class="num">${p.assignedPlan.length}</td>
            <td data-label="Logged sessions" class="num">${p.sessions.length}</td>
            <td data-label="Last session">${last ? formatDate(last.completedAt || last.startedAt) : 'None yet'}</td>
            <td data-label="Status"><span class="badge ${statusClass}">${esc(p.status)}</span></td>
            <td class="td-actions">
              <a href="#therapist/patient/${encodeURIComponent(p.id)}" class="btn btn-secondary btn-sm">Review</a>
            </td>
          </tr>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="page">
        <header class="page-header">
          <div>
            <h1 class="page-title" tabindex="-1">Patients</h1>
            <p class="page-subtitle">Monitor home rehabilitation progress, review movement trends and update assigned exercise plans.</p>
          </div>
        </header>

        <div class="stack">
          <div class="alert alert-info" role="note">
            ${icon('shield', { size: 18 })}
            <div class="alert-body">
              <div class="alert-title">Demonstration therapist view</div>
              <div>Role switching between Patient and Therapist views is provided for project demonstration and does not represent authenticated clinical access control.</div>
            </div>
          </div>

          <section class="panel" aria-label="Caseload summary">
            <div class="stats">
              <div class="stat">
                <div class="stat-label">Tracked patients</div>
                <div class="stat-value num">${patients.length}</div>
                <div class="stat-note">Local + demo profiles</div>
              </div>
              <div class="stat">
                <div class="stat-label">Total logged sessions</div>
                <div class="stat-value num">${totalSessions}</div>
                <div class="stat-note">Across listed patients</div>
              </div>
              <div class="stat">
                <div class="stat-label">Flagged for review</div>
                <div class="stat-value num">${reviewCount}</div>
                <div class="stat-note">Follow-up recommended</div>
              </div>
            </div>
          </section>

          <section class="panel" aria-labelledby="tp-list-h">
            <div class="panel-header">
              <h2 class="panel-title" id="tp-list-h">Patient directory</h2>
              <div class="toolbar">
                <label class="visually-hidden" for="tp-search">Search patients</label>
                <input class="input" id="tp-search" type="search" value="${esc(searchTerm)}" placeholder="Search name or ID…" style="min-height: 36px; width: 210px; font-size: var(--text-sm);" />
                <label class="visually-hidden" for="tp-filter">Filter by status</label>
                <select class="select select-sm" id="tp-filter">
                  <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>All statuses</option>
                  <option value="active" ${statusFilter === 'active' ? 'selected' : ''}>Active</option>
                  <option value="connected" ${statusFilter === 'connected' ? 'selected' : ''}>Connected</option>
                  <option value="review needed" ${statusFilter === 'review needed' ? 'selected' : ''}>Review needed</option>
                </select>
              </div>
            </div>

            ${
              filtered.length
                ? `
              <div class="table-wrap">
                <table class="table table-responsive">
                  <thead>
                    <tr>
                      <th>Patient</th>
                      <th>Hand</th>
                      <th>Assigned exercises</th>
                      <th>Logged sessions</th>
                      <th>Last session</th>
                      <th>Status</th>
                      <th class="td-actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>${rows}</tbody>
                </table>
              </div>
            `
                : `
              <div class="empty-state">
                ${icon('users', { size: 28 })}
                <h3>No matching patients</h3>
                <p>Clear your search query or status filter to view all patients.</p>
              </div>
            `
            }
          </section>
        </div>
      </div>
    `;

    const searchInput = container.querySelector('#tp-search');
    searchInput?.addEventListener('input', (e) => {
      searchTerm = e.target.value;
      draw();
      const refreshed = container.querySelector('#tp-search');
      if (refreshed) {
        refreshed.focus();
        refreshed.setSelectionRange(searchTerm.length, searchTerm.length);
      }
    });

    container.querySelector('#tp-filter')?.addEventListener('change', (e) => {
      statusFilter = e.target.value;
      draw();
    });
  };

  draw();
  return () => {};
}

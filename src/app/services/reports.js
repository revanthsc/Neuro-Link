// Report export helpers (CSV & JSON) built strictly from recorded or clearly labelled demo sessions.

import { downloadFile } from '../../shared/dom.js';
import { DISCLAIMER_TEXT } from '../../shared/constants.js';

function csvCell(v) {
  const s = String(v ?? '');
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function exportSessionsCsv(patient, sessions) {
  const headers = [
    'Session ID',
    'Date',
    'Exercise',
    'Duration (s)',
    'Reps Completed',
    'Reps Target',
    'Peak Flexion (%)',
    'Avg Flexion (%)',
    'Peak Grip (N)',
    'Wrist Range (deg)',
    'Data Source',
  ];

  const rows = sessions.map((s) => [
    s.id,
    s.completedAt || s.startedAt,
    s.exerciseName,
    s.durationSec,
    s.repsCompleted,
    s.repsTarget,
    s.peakFlexPct,
    s.avgFlexPct,
    s.peakGripN,
    s.wristRangeDeg,
    s.source,
  ]);

  const lines = [
    `# NEUROLINK Session Export — ${patient.name} (${patient.code})`,
    `# ${DISCLAIMER_TEXT}`,
    headers.map(csvCell).join(','),
    ...rows.map((r) => r.map(csvCell).join(',')),
  ];

  const safeCode = String(patient.code || 'patient').replace(/[^a-zA-Z0-9_-]/g, '');
  downloadFile(`neurolink-sessions-${safeCode}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
}

export function exportProgressJson(patient, sessions) {
  const payload = {
    exportedAt: new Date().toISOString(),
    disclaimer: DISCLAIMER_TEXT,
    patient: {
      name: patient.name,
      code: patient.code,
      hand: patient.hand,
    },
    assignedPlan: patient.assignedPlan || [],
    therapistNotes: patient.notes || [],
    sessions,
  };
  const safeCode = String(patient.code || 'patient').replace(/[^a-zA-Z0-9_-]/g, '');
  downloadFile(
    `neurolink-report-${safeCode}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
}

/**
 * Accessible, restrained SVG line and bar charts built strictly from real data points.
 *
 * Includes:
 * - Axis tick marks with units
 * - Legend
 * - Interactive pointer + keyboard focus tooltip
 * - Collapsible accessible HTML data table fallback
 */

import { esc } from '../../shared/dom.js';
import { icon } from '../../shared/icons.js';

const CHART_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)'];

/**
 * Renders a line or bar chart into a container element.
 *
 * @param {HTMLElement} container
 * @param {object} config
 *   - type: 'line' | 'bar'
 *   - title: string
 *   - unit: string (e.g. '%', 'N', '°', 'min')
 *   - labels: string[]
 *   - series: Array<{ name: string, values: number[], color?: string }>
 *   - yMax?: number
 *   - emptyMessage?: string
 */
export function renderChart(container, config) {
  if (!container) return;
  const {
    type = 'line',
    title = 'Chart',
    unit = '',
    labels = [],
    series = [],
    yMax: customMax,
    emptyMessage = 'No recorded sessions in this date range.',
  } = config;

  if (!labels.length || !series.length || series.every((s) => s.values.length === 0)) {
    container.innerHTML = `<div class="chart-empty">${esc(emptyMessage)}</div>`;
    return;
  }

  const W = 520;
  const H = 200;
  const pad = { top: 14, right: 16, bottom: 32, left: 46 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const allValues = series.flatMap((s) => s.values.filter((v) => Number.isFinite(v)));
  const rawMax = allValues.length ? Math.max(...allValues) : 10;
  const yMax = customMax || Math.max(10, Math.ceil((rawMax * 1.15) / 5) * 5);

  const yTicks = 4;
  const yGridLines = [];
  for (let i = 0; i <= yTicks; i++) {
    const val = (yMax / yTicks) * i;
    const y = pad.top + plotH - (val / yMax) * plotH;
    yGridLines.push(`
      <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(1)}" class="${i === 0 ? 'axis-line' : 'grid-line'}" />
      <text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end">${Math.round(val)}${esc(unit)}</text>
    `);
  }

  const n = labels.length;
  const xStep = n > 1 ? plotW / (n - 1) : plotW;
  const xFor = (i) => (n === 1 ? pad.left + plotW / 2 : pad.left + i * xStep);
  const yFor = (v) => pad.top + plotH - (Math.max(0, Math.min(yMax, v)) / yMax) * plotH;

  // Decide label stride so x-axis labels don't overlap
  const maxXLabels = 6;
  const stride = Math.max(1, Math.ceil(n / maxXLabels));
  const xLabelsSvg = labels
    .map((lbl, i) => {
      if (i % stride !== 0 && i !== n - 1) return '';
      const x = type === 'bar' ? pad.left + ((i + 0.5) * plotW) / n : xFor(i);
      return `<text x="${x.toFixed(1)}" y="${H - 10}" text-anchor="middle">${esc(lbl)}</text>`;
    })
    .join('');

  let dataSvg = '';

  if (type === 'bar') {
    const groupW = plotW / n;
    const barGap = 4;
    const seriesCount = series.length;
    const barW = Math.max(8, Math.min(32, (groupW - 12 - barGap * (seriesCount - 1)) / seriesCount));
    const totalGroupBarW = barW * seriesCount + barGap * (seriesCount - 1);

    dataSvg = series
      .map((s, si) => {
        const color = s.color || CHART_COLORS[si % CHART_COLORS.length];
        return s.values
          .map((v, i) => {
            const x = pad.left + i * groupW + (groupW - totalGroupBarW) / 2 + si * (barW + barGap);
            const y = yFor(v);
            const h = Math.max(1, pad.top + plotH - y);
            return `
              <rect
                x="${x.toFixed(1)}"
                y="${y.toFixed(1)}"
                width="${barW.toFixed(1)}"
                height="${h.toFixed(1)}"
                rx="3"
                fill="${color}"
                tabindex="0"
                data-chart-idx="${i}"
                aria-label="${esc(labels[i])}: ${esc(s.name)} ${v}${esc(unit)}"
              />
            `;
          })
          .join('');
      })
      .join('');
  } else {
    dataSvg = series
      .map((s, si) => {
        const color = s.color || CHART_COLORS[si % CHART_COLORS.length];
        const pts = s.values.map((v, i) => `${xFor(i).toFixed(1)},${yFor(v).toFixed(1)}`);
        const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p}`).join(' ');
        const dots = s.values
          .map((v, i) => {
            const cx = xFor(i).toFixed(1);
            const cy = yFor(v).toFixed(1);
            return `
              <circle
                cx="${cx}"
                cy="${cy}"
                r="4"
                fill="var(--color-surface)"
                stroke="${color}"
                stroke-width="2"
                tabindex="0"
                data-chart-idx="${i}"
                aria-label="${esc(labels[i])}: ${esc(s.name)} ${v}${esc(unit)}"
              />
            `;
          })
          .join('');
        return `
          ${s.values.length > 1 ? `<path d="${pathD}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />` : ''}
          ${dots}
        `;
      })
      .join('');
  }

  const unitTrim = unit.trim();
  const legendHtml = `
    <ul class="chart-legend" aria-label="Chart legend">
      ${series
        .map((s, si) => {
          const color = s.color || CHART_COLORS[si % CHART_COLORS.length];
          return `<li><span class="swatch" style="background: ${color}"></span>${esc(s.name)}${unitTrim ? ` (${esc(unitTrim)})` : ''}</li>`;
        })
        .join('')}
    </ul>
  `;

  const tableRows = labels
    .map((lbl, i) => {
      const cells = series.map((s) => `<td class="num">${s.values[i] ?? '—'}${esc(unit)}</td>`).join('');
      return `<tr><td>${esc(lbl)}</td>${cells}</tr>`;
    })
    .join('');

  const tableHtml = `
    <details class="disclosure chart-table">
      <summary>${icon('chevron-right', { size: 14 })} View data table</summary>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Session</th>
              ${series.map((s) => `<th>${esc(s.name)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>
    </details>
  `;

  container.innerHTML = `
    <div class="chart" data-chart-root>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
        ${yGridLines.join('')}
        ${xLabelsSvg}
        ${dataSvg}
      </svg>
      <div class="chart-tooltip" data-chart-tip hidden></div>
    </div>
    ${legendHtml}
    ${tableHtml}
  `;

  const root = container.querySelector('[data-chart-root]');
  const tip = container.querySelector('[data-chart-tip]');

  const showTip = (idx, targetEl) => {
    if (!tip || idx == null) return;
    const rows = series
      .map((s, si) => {
        const color = s.color || CHART_COLORS[si % CHART_COLORS.length];
        return `<div><span class="swatch" style="background:${color}"></span>${esc(s.name)}: <strong>${s.values[idx]}${esc(unit)}</strong></div>`;
      })
      .join('');
    tip.innerHTML = `<strong>${esc(labels[idx])}</strong>${rows}`;
    tip.hidden = false;

    const rRoot = root.getBoundingClientRect();
    const rTarget = targetEl.getBoundingClientRect();
    const left = Math.min(Math.max(8, rTarget.left - rRoot.left - 40), Math.max(8, rRoot.width - 160));
    const top = Math.max(4, rTarget.top - rRoot.top - 56);
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  };

  const hideTip = () => {
    if (tip) tip.hidden = true;
  };

  root?.querySelectorAll('[data-chart-idx]').forEach((el) => {
    const idx = Number(el.dataset.chartIdx);
    el.addEventListener('mouseenter', () => showTip(idx, el));
    el.addEventListener('focus', () => showTip(idx, el));
    el.addEventListener('mouseleave', hideTip);
    el.addEventListener('blur', hideTip);
  });
}

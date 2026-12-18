/**
 * Clean, anatomically understandable SVG hand visualization.
 *
 * Displays:
 * - Five fingers whose active flexion overlay fills proportionally to flex % (0–100%)
 *   and subtly foreshortens to indicate curling toward the palm.
 * - Palm grip indicator whose radius and opacity reflect grip pressure (0–50 N).
 * - Wrist roll angle indicator at the base.
 *
 * No neon, no sci-fi wireframe, no decorative idle animations.
 */

import { clamp } from '../../shared/dom.js';

const FINGER_GEOM = {
  thumb:  { x: 46, y: 120, w: 22, h: 66, rot: -34, cx: 57, cy: 184 },
  index:  { x: 58, y: 34,  w: 22, h: 86, rot: -4,  cx: 69, cy: 120 },
  middle: { x: 89, y: 20,  w: 22, h: 96, rot: 0,   cx: 100, cy: 116 },
  ring:   { x: 120, y: 32, w: 22, h: 86, rot: 4,   cx: 131, cy: 118 },
  little: { x: 149, y: 56, w: 20, h: 68, rot: 9,   cx: 159, cy: 124 },
};

export function renderHandMarkup({ idPrefix = 'hand' } = {}) {
  const fingerGroups = Object.entries(FINGER_GEOM)
    .map(([key, g]) => {
      return `
        <g transform="rotate(${g.rot} ${g.cx} ${g.cy})">
          <rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="${g.w / 2}" class="hand-base" />
          <rect
            data-hand-finger="${key}"
            x="${g.x + 2}"
            y="${g.y + g.h - 2}"
            width="${g.w - 4}"
            height="0"
            rx="${(g.w - 4) / 2}"
            class="hand-active"
            opacity="0.2"
          />
          <line x1="${g.x + 4}" y1="${g.y + Math.round(g.h * 0.36)}" x2="${g.x + g.w - 4}" y2="${g.y + Math.round(g.h * 0.36)}" stroke="var(--hand-stroke)" stroke-width="1" opacity="0.6" />
          <line x1="${g.x + 4}" y1="${g.y + Math.round(g.h * 0.68)}" x2="${g.x + g.w - 4}" y2="${g.y + Math.round(g.h * 0.68)}" stroke="var(--hand-stroke)" stroke-width="1" opacity="0.6" />
        </g>
      `;
    })
    .join('');

  return `
    <figure class="hand-figure">
      <svg
        id="${idPrefix}-svg"
        class="hand-svg"
        viewBox="0 0 200 250"
        role="img"
        aria-label="Anatomical hand model reflecting finger flexion, grip pressure and wrist rotation"
      >
        <!-- Wrist & IMU indicator -->
        <g data-hand-wrist-group style="transform-origin: 108px 228px;">
          <rect x="68" y="198" width="80" height="40" rx="10" class="hand-base" />
          <line x1="82" y1="218" x2="134" y2="218" stroke="var(--hand-stroke)" stroke-width="1.5" />
          <circle data-hand-wrist-dot cx="108" cy="218" r="4" fill="var(--color-primary)" />
        </g>

        <!-- Palm -->
        <path
          d="M 52 120 Q 52 104 68 104 L 154 104 Q 170 104 170 124 L 166 176 Q 164 204 134 204 L 80 204 Q 52 204 50 174 Z"
          class="hand-base"
        />

        <!-- Fingers -->
        ${fingerGroups}

        <!-- Palm grip pressure sensor indicator -->
        <circle cx="110" cy="156" r="24" class="hand-grip-ring" />
        <circle data-hand-grip cx="110" cy="156" r="4" class="hand-grip" opacity="0.15" />
      </svg>
      <figcaption data-hand-caption>Connect a glove or enable demo mode to view movement.</figcaption>
    </figure>
  `;
}

export function updateHandSvg(container, reading) {
  if (!container) return;
  const caption = container.querySelector('[data-hand-caption]');

  if (!reading) {
    for (const [key, g] of Object.entries(FINGER_GEOM)) {
      const rect = container.querySelector(`[data-hand-finger="${key}"]`);
      if (rect) {
        rect.setAttribute('y', String(g.y + g.h - 2));
        rect.setAttribute('height', '0');
        rect.setAttribute('opacity', '0.2');
      }
    }
    const gripCircle = container.querySelector('[data-hand-grip]');
    if (gripCircle) {
      gripCircle.setAttribute('r', '4');
      gripCircle.setAttribute('opacity', '0.15');
    }
    const wristDot = container.querySelector('[data-hand-wrist-dot]');
    if (wristDot) wristDot.setAttribute('cx', '108');
    if (caption) caption.textContent = 'No active sensor stream.';
    return;
  }

  for (const [key, g] of Object.entries(FINGER_GEOM)) {
    const rect = container.querySelector(`[data-hand-finger="${key}"]`);
    if (!rect) continue;
    const pct = clamp(reading.fingers?.[key] ?? 0, 0, 100);
    const maxH = g.h - 4;
    const fillH = Math.round((pct / 100) * maxH);
    rect.setAttribute('y', String(g.y + g.h - 2 - fillH));
    rect.setAttribute('height', String(fillH));
    rect.setAttribute('opacity', String((0.25 + (pct / 100) * 0.65).toFixed(2)));
  }

  const gripCircle = container.querySelector('[data-hand-grip]');
  if (gripCircle) {
    const gripRatio = clamp((reading.grip ?? 0) / 50, 0, 1);
    const r = 4 + gripRatio * 20;
    gripCircle.setAttribute('r', r.toFixed(1));
    gripCircle.setAttribute('opacity', (0.15 + gripRatio * 0.65).toFixed(2));
  }

  const wristDot = container.querySelector('[data-hand-wrist-dot]');
  if (wristDot) {
    const rollNorm = clamp((reading.wrist?.roll ?? 0) / 90, -1, 1);
    wristDot.setAttribute('cx', String((108 + rollNorm * 22).toFixed(1)));
  }

  if (caption) {
    caption.textContent = `Grip ${reading.grip.toFixed(1)} N · Wrist roll ${reading.wrist.roll}°`;
  }
}

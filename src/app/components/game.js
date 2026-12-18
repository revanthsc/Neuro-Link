/**
 * Hand coordination game (retained from prototype, redesigned cleanly).
 *
 * Organized as an optional interactive training activity rather than dominating
 * the main rehabilitation workflow.
 *
 * Accessible control options:
 * - Index finger flexion from live glove or demo simulator
 * - Keyboard Up / Down arrow keys
 * - On-screen Move Up / Move Down buttons (no drag required)
 */

import { clamp } from '../../shared/dom.js';
import { icon } from '../../shared/icons.js';
import { store } from '../store.js';
import { sensors } from '../services/sensors.js';

export function renderCoordinationGame() {
  const high = store.get().settings.gameHighScore || 0;
  return `
    <section class="panel" data-coord-game aria-labelledby="coord-game-heading">
      <div class="panel-header">
        <div>
          <h2 class="panel-title" id="coord-game-heading">Hand coordination game</h2>
          <p class="hint">Practice smooth finger control by keeping the paddle aligned with the ball. Controlled by index finger flexion, arrow keys, or the buttons below.</p>
        </div>
        <span class="badge">Interactive training</span>
      </div>
      <div class="panel-body">
        <div class="game-controls">
          <button type="button" class="btn btn-primary btn-sm" data-game-start>${icon('play', { size: 16 })} Start game</button>
          <button type="button" class="btn btn-secondary btn-sm" data-game-stop hidden>${icon('stop', { size: 16 })} Stop</button>
          <button type="button" class="btn btn-secondary btn-sm" data-game-move="-12" aria-label="Move paddle up">${icon('chevron-up', { size: 16 })} Paddle up</button>
          <button type="button" class="btn btn-secondary btn-sm" data-game-move="12" aria-label="Move paddle down">${icon('chevron-down', { size: 16 })} Paddle down</button>
          <label class="field-inline">
            <span>Speed</span>
            <select class="select select-sm" data-game-speed aria-label="Game speed">
              <option value="slow">Gentle</option>
              <option value="medium" selected>Moderate</option>
              <option value="fast">Brisk</option>
            </select>
          </label>
        </div>

        <div class="game-stage">
          <canvas width="560" height="240" data-game-canvas aria-label="Hand coordination game canvas"></canvas>
          <div class="game-message" data-game-msg>Press Start game to begin. Use your index finger or the Up and Down keys to move the paddle.</div>
        </div>

        <dl class="game-score">
          <div>
            <dt>Current score</dt>
            <dd class="num" data-game-score>0</dd>
          </div>
          <div>
            <dt>Best score</dt>
            <dd class="num" data-game-high>${high}</dd>
          </div>
          <div>
            <dt>Input source</dt>
            <dd data-game-input>Keyboard / buttons</dd>
          </div>
        </dl>
      </div>
    </section>
  `;
}

export function bindCoordinationGame(rootEl) {
  const host = rootEl?.querySelector('[data-coord-game]');
  if (!host) return () => {};

  const canvas = host.querySelector('[data-game-canvas]');
  const ctx = canvas.getContext('2d');
  const startBtn = host.querySelector('[data-game-start]');
  const stopBtn = host.querySelector('[data-game-stop]');
  const speedSel = host.querySelector('[data-game-speed]');
  const msgEl = host.querySelector('[data-game-msg]');
  const scoreEl = host.querySelector('[data-game-score]');
  const highEl = host.querySelector('[data-game-high]');
  const inputEl = host.querySelector('[data-game-input]');

  const W = canvas.width;
  const H = canvas.height;
  const paddleH = 56;
  const paddleW = 10;

  let rafId = null;
  let running = false;
  let score = 0;
  let paddleY = (H - paddleH) / 2;
  let manualPaddlePct = 50;
  let ball = { x: W * 0.6, y: H / 2, dx: -2.4, dy: 1.8, r: 7 };

  const SPEED_MAP = { slow: 2.0, medium: 2.8, fast: 3.8 };

  const getColors = () => {
    const cs = getComputedStyle(document.documentElement);
    return {
      bg: cs.getPropertyValue('--color-surface-2').trim() || '#F8FAFC',
      border: cs.getPropertyValue('--color-border').trim() || '#E2E8F0',
      primary: cs.getPropertyValue('--color-primary').trim() || '#147D78',
      navy: cs.getPropertyValue('--color-navy').trim() || '#172C39',
    };
  };

  const draw = () => {
    const c = getColors();
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle center divider
    ctx.strokeStyle = c.border;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(W / 2, 0);
    ctx.lineTo(W / 2, H);
    ctx.stroke();
    ctx.setLineDash([]);

    // Paddle
    ctx.fillStyle = c.primary;
    ctx.beginPath();
    ctx.roundRect(14, paddleY, paddleW, paddleH, 5);
    ctx.fill();

    // Ball
    ctx.fillStyle = c.navy;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
  };

  const updateInputLabel = () => {
    const src = store.getRuntime().dataSource;
    if (inputEl) {
      inputEl.textContent =
        src === 'live'
          ? 'Live index finger + keys'
          : src === 'sim'
          ? 'Simulated index finger + keys'
          : 'Keyboard / buttons';
    }
  };

  const stop = (message = '') => {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    startBtn.hidden = false;
    stopBtn.hidden = true;
    msgEl.textContent = message;
  };

  const step = () => {
    if (!running) return;

    // Use index finger flex if sensor stream is active, otherwise keyboard/button position
    const reading = sensors.getLatest();
    if (reading) {
      const pct = clamp(reading.fingers.index, 0, 100);
      paddleY = (pct / 100) * (H - paddleH);
    } else {
      paddleY = (manualPaddlePct / 100) * (H - paddleH);
    }

    ball.x += ball.dx;
    ball.y += ball.dy;

    if (ball.y - ball.r <= 0 || ball.y + ball.r >= H) {
      ball.dy = -ball.dy;
      ball.y = clamp(ball.y, ball.r, H - ball.r);
    }
    if (ball.x + ball.r >= W) {
      ball.dx = -ball.dx;
      ball.x = W - ball.r;
    }

    // Paddle collision
    if (ball.x - ball.r <= 14 + paddleW && ball.dx < 0) {
      if (ball.y >= paddleY - ball.r && ball.y <= paddleY + paddleH + ball.r) {
        ball.dx = -ball.dx * 1.03;
        ball.x = 14 + paddleW + ball.r;
        score += 1;
        scoreEl.textContent = String(score);
        if (score > (store.get().settings.gameHighScore || 0)) {
          store.update((s) => {
            s.settings.gameHighScore = score;
          }, 'settings');
          highEl.textContent = String(score);
        }
      } else if (ball.x < 0) {
        stop(`Round finished — score: ${score}. Press Start game to try again.`);
        draw();
        return;
      }
    }

    draw();
    rafId = requestAnimationFrame(step);
  };

  const start = () => {
    const base = SPEED_MAP[speedSel.value] || 2.8;
    score = 0;
    scoreEl.textContent = '0';
    ball = { x: W * 0.65, y: H * 0.5, dx: -base, dy: base * 0.65, r: 7 };
    running = true;
    startBtn.hidden = true;
    stopBtn.hidden = false;
    msgEl.textContent = '';
    updateInputLabel();
    rafId = requestAnimationFrame(step);
  };

  startBtn.addEventListener('click', start);
  stopBtn.addEventListener('click', () => stop('Game stopped. Press Start game to play again.'));

  host.querySelectorAll('[data-game-move]').forEach((btn) => {
    btn.addEventListener('click', () => {
      manualPaddlePct = clamp(manualPaddlePct + Number(btn.dataset.gameMove), 0, 100);
      if (!running) {
        paddleY = (manualPaddlePct / 100) * (H - paddleH);
        draw();
      }
    });
  });

  const onKeyDown = (e) => {
    if (!running) return;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      manualPaddlePct = clamp(manualPaddlePct - 8, 0, 100);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      manualPaddlePct = clamp(manualPaddlePct + 8, 0, 100);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  updateInputLabel();
  draw();

  const unsubStore = store.subscribe((topic) => {
    if (topic === 'connection') updateInputLabel();
  });

  return () => {
    stop('');
    window.removeEventListener('keydown', onKeyDown);
    unsubStore();
  };
}

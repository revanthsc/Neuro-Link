// Shared UI primitives: toasts, accessible <dialog> modals and status badges.

import { esc } from '../../shared/dom.js';
import { icon } from '../../shared/icons.js';

let toastContainer = null;

function ensureToastRegion() {
  if (!toastContainer || !document.body.contains(toastContainer)) {
    toastContainer = document.getElementById('toast-region');
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.id = 'toast-region';
      toastContainer.className = 'toast-region';
      toastContainer.setAttribute('aria-live', 'polite');
      toastContainer.setAttribute('aria-atomic', 'false');
      document.body.appendChild(toastContainer);
    }
  }
  return toastContainer;
}

export function showToast(message, { tone = 'info', durationMs = 3600 } = {}) {
  const region = ensureToastRegion();
  const iconName =
    tone === 'success' ? 'check-circle' : tone === 'error' || tone === 'warning' ? 'alert' : 'info';

  const el = document.createElement('div');
  el.className = `toast toast-${tone}`;
  el.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  el.innerHTML = `${icon(iconName, { size: 18 })}<span>${esc(message)}</span>`;
  region.appendChild(el);

  setTimeout(() => {
    el.remove();
  }, durationMs);
}

/**
 * Opens an accessible native <dialog> element and cleans it up when closed.
 * Returns { dialog, bodyEl, footerEl, close }.
 */
export function openDialog({ title, wide = false, bodyHtml = '', footerHtml = '', onClose = null }) {
  const dialog = document.createElement('dialog');
  dialog.className = wide ? 'dialog dialog-wide' : 'dialog';
  const titleId = `dlg-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  dialog.setAttribute('aria-labelledby', titleId);

  dialog.innerHTML = `
    <div class="dialog-header">
      <h2 class="dialog-title" id="${titleId}">${esc(title)}</h2>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" data-dialog-close aria-label="Close dialog">
        ${icon('x', { size: 18 })}
      </button>
    </div>
    <div class="dialog-body">${bodyHtml}</div>
    ${footerHtml ? `<div class="dialog-footer">${footerHtml}</div>` : ''}
  `;

  document.body.appendChild(dialog);

  const cleanup = () => {
    if (onClose) onClose();
    dialog.remove();
  };

  dialog.addEventListener('close', cleanup);
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.querySelector('[data-dialog-close]')?.addEventListener('click', () => dialog.close());

  dialog.showModal();
  return {
    dialog,
    bodyEl: dialog.querySelector('.dialog-body'),
    footerEl: dialog.querySelector('.dialog-footer'),
    close: () => dialog.close(),
  };
}

export function sourceBadge(source) {
  if (source === 'recorded' || source === 'live') {
    return `<span class="badge badge-success">${icon('check-circle', { size: 12 })} Recorded</span>`;
  }
  if (source === 'simulated' || source === 'sim') {
    return `<span class="badge badge-warning">${icon('flask', { size: 12 })} Simulated</span>`;
  }
  if (source === 'demo') {
    return `<span class="badge">${icon('info', { size: 12 })} Demo data</span>`;
  }
  if (source === 'manual') {
    return `<span class="badge">${icon('user', { size: 12 })} Manual log</span>`;
  }
  return `<span class="badge">${esc(source || 'Unknown')}</span>`;
}

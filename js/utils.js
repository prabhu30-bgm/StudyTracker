(function (global) {
  'use strict';

  const StudyTrack = (global.StudyTrack = global.StudyTrack || {});

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatDateStr(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function getTodayStr() {
    return formatDateStr(new Date());
  }

  function parseLocalDate(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d, 0, 0, 0, 0);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  function addDays(dateStr, delta) {
    const dt = parseLocalDate(dateStr);
    if (!dt) return dateStr;
    dt.setDate(dt.getDate() + delta);
    return formatDateStr(dt);
  }

  function diffDays(startStr, endStr) {
    const s = parseLocalDate(startStr);
    const e = parseLocalDate(endStr);
    if (!s || !e) return 0;
    const utcS = Date.UTC(s.getFullYear(), s.getMonth(), s.getDate());
    const utcE = Date.UTC(e.getFullYear(), e.getMonth(), e.getDate());
    return Math.round((utcE - utcS) / 86400000);
  }

  function getDateRange(startStr, endStr) {
    const start = parseLocalDate(startStr);
    const end = parseLocalDate(endStr);
    if (!start || !end || start > end) return [];
    const list = [];
    const cur = new Date(start);
    while (cur <= end) {
      list.push(formatDateStr(cur));
      cur.setDate(cur.getDate() + 1);
    }
    return list;
  }

  function isFutureDate(dateStr) {
    return dateStr > getTodayStr();
  }

  function formatDisplayDate(dateStr) {
    const dt = parseLocalDate(dateStr);
    if (!dt) return dateStr || '—';
    return dt.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  function formatShortMonthDay(dateStr) {
    const dt = parseLocalDate(dateStr);
    if (!dt) return dateStr || '';
    return dt.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric'
    });
  }

  function formatLongToday() {
    return new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  }

  function getWeekBounds(refDateStr) {
    const dt = parseLocalDate(refDateStr || getTodayStr());
    const day = dt.getDay();
    const diffToMon = day === 0 ? -6 : 1 - day;
    const start = new Date(dt);
    start.setDate(dt.getDate() + diffToMon);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return {
      start: formatDateStr(start),
      end: formatDateStr(end)
    };
  }

  function getMonthBounds(year, monthIndex) {
    const start = new Date(year, monthIndex, 1);
    const end = new Date(year, monthIndex + 1, 0);
    return {
      start: formatDateStr(start),
      end: formatDateStr(end),
      daysInMonth: end.getDate()
    };
  }

  function formatPct(num) {
    const val = Number(num) || 0;
    return `${Number(val.toFixed(2))}%`;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(url) {
    if (!url) return '';
    const trimmed = String(url).trim();
    if (!trimmed) return '';
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.href;
      }
      return '';
    } catch (_) {
      return '';
    }
  }

  function generateId(prefix) {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function showToast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type || 'success'}`;
    const span = document.createElement('span');
    span.textContent = message;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn btn-ghost btn-xs';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => toast.remove());
    toast.append(span, closeBtn);
    container.appendChild(toast);
    setTimeout(() => {
      if (toast.isConnected) toast.remove();
    }, 3200);
  }

  function initDialogs() {
    const dialogs = document.querySelectorAll('dialog.modal');
    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;

    dialogs.forEach((dialog) => {
      dialog.addEventListener('close', () => {
        dialog.returnValue = '';
      });

      if (!supportsClosedBy && dialog.getAttribute('closedby') === 'any') {
        let pressedOutside = false;
        const isOutside = (e) => {
          const r = dialog.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        dialog.addEventListener('pointerdown', (e) => {
          pressedOutside = isOutside(e);
        });
        dialog.addEventListener('pointerup', (e) => {
          if (pressedOutside && isOutside(e)) {
            dialog.close('');
          }
          pressedOutside = false;
        });
      }
    });

    document.querySelectorAll('.js-close-dialog').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-dialog');
        const dlg = document.getElementById(id);
        if (dlg && dlg.open) dlg.close('');
      });
    });
  }

  function openModal(id) {
    const dlg = document.getElementById(id);
    if (dlg && !dlg.open) dlg.showModal();
  }

  function closeModal(id) {
    const dlg = document.getElementById(id);
    if (dlg && dlg.open) dlg.close('');
  }

  function confirmDialog(options) {
    const opts = options || {};
    const dlg = document.getElementById('confirm-modal');
    const titleEl = document.getElementById('confirm-modal-title');
    const msgEl = document.getElementById('confirm-modal-message');
    const okBtn = document.getElementById('confirm-modal-ok');
    if (!dlg) return Promise.resolve(false);

    titleEl.textContent = opts.title || 'Confirm Action';
    msgEl.textContent = opts.message || 'Are you sure you want to continue?';
    okBtn.textContent = opts.confirmText || 'Confirm';
    okBtn.className = opts.danger === false ? 'btn btn-primary' : 'btn btn-danger';

    return new Promise((resolve) => {
      const onClose = () => {
        const confirmed = dlg.returnValue === 'confirm';
        dlg.returnValue = '';
        dlg.removeEventListener('close', onClose);
        resolve(confirmed);
      };
      dlg.addEventListener('close', onClose);
      dlg.showModal();
    });
  }

  function toCsvCell(val) {
    const str = val === null || val === undefined ? '' : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function getCategoryIconSvg(iconName) {
    const icons = {
      code: '<svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
      server: '<svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="8" rx="2"/><rect x="2" y="13" width="20" height="8" rx="2"/><line x1="6" y1="7" x2="6.01" y2="7"/><line x1="6" y1="17" x2="6.01" y2="17"/></svg>',
      layers: '<svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
      cpu: '<svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>',
      database: '<svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>',
      terminal: '<svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>'
    };
    return icons[iconName] || icons.code;
  }

  StudyTrack.Utils = {
    formatDateStr,
    getTodayStr,
    parseLocalDate,
    addDays,
    diffDays,
    getDateRange,
    isFutureDate,
    formatDisplayDate,
    formatShortMonthDay,
    formatLongToday,
    getWeekBounds,
    getMonthBounds,
    formatPct,
    escapeHtml,
    sanitizeUrl,
    generateId,
    showToast,
    initDialogs,
    openModal,
    closeModal,
    confirmDialog,
    toCsvCell,
    downloadFile,
    getCategoryIconSvg
  };
})(window);

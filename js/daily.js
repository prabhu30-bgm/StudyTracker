(function (global) {
  'use strict';

  const StudyTrack = (global.StudyTrack = global.StudyTrack || {});
  const Utils = StudyTrack.Utils;
  const Storage = StudyTrack.Storage;
  const Metrics = StudyTrack.Metrics;

  let activeDate = Utils.getTodayStr();
  let dayModalReady = false;
  let modalDraftMap = {};

  function openDate(dateStr) {
    const today = Utils.getTodayStr();
    activeDate = !dateStr || dateStr > today ? today : dateStr;
    StudyTrack.App.navigate('daily');
  }

  function renderDayModalToggles() {
    const container = document.getElementById('day-modal-toggles');
    if (!container) return;
    const cats = Storage.getCategories();

    container.innerHTML = cats
      .map((cat) => {
        const studied = Boolean(modalDraftMap[cat.name]);
        return `
          <button type="button" class="day-modal-pill ${studied ? 'studied' : ''}" data-modal-cat="${Utils.escapeHtml(cat.name)}" aria-pressed="${studied ? 'true' : 'false'}">
            <span style="display:flex;align-items:center;gap:8px;min-width:0;">
              <span class="cat-dot" style="background:${cat.color}"></span>
              <span style="font-weight:600;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${Utils.escapeHtml(cat.name)}</span>
            </span>
            <span class="dot-preview ${studied ? 'studied' : 'unstudied'}"></span>
          </button>
        `;
      })
      .join('');

    container.querySelectorAll('[data-modal-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cName = btn.getAttribute('data-modal-cat');
        modalDraftMap[cName] = !modalDraftMap[cName];
        renderDayModalToggles();
      });
    });
  }

  function loadDateIntoDayModal(dateStr) {
    const state = Storage.getState();
    modalDraftMap = Storage.getDayLog(dateStr);
    document.getElementById('day-modal-note').value = (state.dailyNotes && state.dailyNotes[dateStr]) || '';
    document.getElementById('err-day-modal-date').textContent = '';
    renderDayModalToggles();
  }

  function initDayModal() {
    if (dayModalReady) return;
    dayModalReady = true;

    const form = document.getElementById('day-modal-form');
    const dateInput = document.getElementById('day-modal-date');

    dateInput.addEventListener('change', () => {
      const val = dateInput.value;
      if (!val || Utils.isFutureDate(val)) {
        document.getElementById('err-day-modal-date').textContent = 'Future dates cannot be marked.';
        return;
      }
      loadDateIntoDayModal(val);
    });

    document.getElementById('day-modal-select-all').addEventListener('click', () => {
      Storage.getCategoryNames().forEach((n) => {
        modalDraftMap[n] = true;
      });
      renderDayModalToggles();
    });

    document.getElementById('day-modal-clear-all').addEventListener('click', () => {
      Storage.getCategoryNames().forEach((n) => {
        modalDraftMap[n] = false;
      });
      renderDayModalToggles();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const dateStr = dateInput.value;
      const errEl = document.getElementById('err-day-modal-date');
      errEl.textContent = '';

      if (!dateStr || !Utils.parseLocalDate(dateStr)) {
        errEl.textContent = 'Please select a valid date.';
        return;
      }
      if (Utils.isFutureDate(dateStr)) {
        errEl.textContent = 'Future dates cannot be marked.';
        return;
      }

      const extendStart = document.getElementById('day-modal-extend-start').checked;
      const noteText = document.getElementById('day-modal-note').value;
      Storage.saveDayEntry(dateStr, modalDraftMap, noteText, extendStart);
      Utils.closeModal('day-modal');
      Utils.showToast(`Saved study marks for ${Utils.formatDisplayDate(dateStr)}.`);
    });
  }

  function openDayModal(dateStr) {
    initDayModal();
    const today = Utils.getTodayStr();
    const target = !dateStr || dateStr > today ? today : dateStr;
    const dateInput = document.getElementById('day-modal-date');
    dateInput.max = today;
    dateInput.value = target;
    document.getElementById('day-modal-extend-start').checked = true;
    loadDateIntoDayModal(target);
    Utils.openModal('day-modal');
  }

  function render(container) {
    const state = Storage.getState();
    const today = Utils.getTodayStr();
    if (activeDate > today) activeDate = today;

    const cats = Storage.getCategories(state);
    const dayLog = Storage.getDayLog(activeDate);
    const dayNum = Metrics.getDayNumber(state, activeDate);
    const studiedCount = cats.filter((c) => dayLog[c.name]).length;
    const prevDate = Utils.addDays(activeDate, -1);
    const nextDate = Utils.addDays(activeDate, 1);
    const canGoNext = nextDate <= today;
    const isBeforeStart = activeDate < state.trackingStartDate;
    const noteText = (state.dailyNotes && state.dailyNotes[activeDate]) || '';

    const togglesHtml = cats
      .map((cat) => {
        const studied = Boolean(dayLog[cat.name]);
        return `
          <button type="button" class="daily-toggle-card ${studied ? 'studied' : ''}" data-cat="${Utils.escapeHtml(cat.name)}" aria-pressed="${studied ? 'true' : 'false'}">
            <div style="display:flex;align-items:center;gap:12px;min-width:0;">
              <div class="category-icon-box" style="width:40px;height:40px;color:${cat.color};border-color:${cat.color}44;background:${cat.color}1A;">
                ${Utils.getCategoryIconSvg(cat.icon)}
              </div>
              <div style="min-width:0;">
                <div style="font-size:15px;font-weight:600;color:var(--text-primary);">${Utils.escapeHtml(cat.name)}</div>
                <div class="text-sm text-muted" style="margin-top:2px;">${Utils.escapeHtml(cat.description || '')}</div>
              </div>
            </div>
            <div class="daily-toggle-status">
              <span>${studied ? 'Studied' : 'Not studied'}</span>
              <span class="dot-preview ${studied ? 'studied' : 'unstudied'}"></span>
            </div>
          </button>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Daily Tracking View</h1>
          <p class="page-subtitle">
            ${dayNum >= 1 ? `<strong>Day ${dayNum}</strong> · ` : ''}${Utils.escapeHtml(Utils.formatDisplayDate(activeDate))}
            ${activeDate === today ? '<span class="badge badge-gold" style="margin-left:6px;">Today</span>' : ''}
          </p>
        </div>
        <div class="page-header-actions">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-daily-prev">← Previous Day</button>
          <input type="date" id="daily-date-picker" value="${activeDate}" max="${today}" style="width:auto;" aria-label="Select date">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-daily-next" ${canGoNext ? '' : 'disabled'}>Next Day →</button>
          <button type="button" class="btn btn-primary btn-sm" id="btn-daily-today">Today</button>
        </div>
      </div>

      ${
        isBeforeStart
          ? `<div class="demo-banner" style="margin-bottom:18px;">
              <div class="demo-banner-text">
                <span class="badge badge-gold">Before Start Date</span>
                <span>This date is earlier than your current Tracking Start Date (${Utils.escapeHtml(Utils.formatDisplayDate(state.trackingStartDate))}). Extend Start Date to include it in your consistency percentages.</span>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-daily-move-start">Set Start Date to ${Utils.escapeHtml(Utils.formatDisplayDate(activeDate))}</button>
            </div>`
          : ''
      }

      <section class="card" style="margin-bottom:20px;">
        <div class="card-header">
          <div>
            <h2 class="card-title">Categories Studied on ${Utils.escapeHtml(Utils.formatDisplayDate(activeDate))}</h2>
            <p class="card-subtitle">${studiedCount} of ${cats.length} categories marked as studied. Click any card to toggle immediately.</p>
          </div>
          <div class="row-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-daily-mark-all">Mark All</button>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-daily-clear-all">Clear Day</button>
          </div>
        </div>

        <div class="daily-toggle-grid">
          ${togglesHtml}
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Daily Reflection Note (Optional)</h2>
            <p class="card-subtitle">Jot down quick highlights for ${Utils.escapeHtml(Utils.formatDisplayDate(activeDate))}</p>
          </div>
        </div>
        <form id="daily-note-form" class="stack">
          <textarea id="daily-note-text" rows="3" placeholder="What did you focus on today?">${Utils.escapeHtml(noteText)}</textarea>
          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="btn btn-primary btn-sm">Save Daily Note</button>
          </div>
        </form>
      </section>
    `;

    container.querySelectorAll('.daily-toggle-card').forEach((card) => {
      card.addEventListener('click', () => {
        Storage.toggleDayCategory(activeDate, card.getAttribute('data-cat'));
      });
    });

    document.getElementById('btn-daily-prev').addEventListener('click', () => {
      activeDate = prevDate;
      render(container);
    });

    const nextBtn = document.getElementById('btn-daily-next');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (nextDate <= today) {
          activeDate = nextDate;
          render(container);
        }
      });
    }

    document.getElementById('btn-daily-today').addEventListener('click', () => {
      activeDate = today;
      render(container);
    });

    document.getElementById('daily-date-picker').addEventListener('change', (e) => {
      const val = e.target.value;
      if (val && val <= today) {
        activeDate = val;
        render(container);
      }
    });

    const moveStartBtn = document.getElementById('btn-daily-move-start');
    if (moveStartBtn) {
      moveStartBtn.addEventListener('click', () => {
        Storage.setTrackingStartDate(activeDate);
        Utils.showToast(`Tracking start date updated to ${Utils.formatDisplayDate(activeDate)}.`);
      });
    }

    document.getElementById('btn-daily-mark-all').addEventListener('click', () => {
      cats.forEach((c) => Storage.setDayCategory(activeDate, c.name, true));
      Utils.showToast('Marked all categories as studied.');
    });

    document.getElementById('btn-daily-clear-all').addEventListener('click', () => {
      cats.forEach((c) => Storage.setDayCategory(activeDate, c.name, false));
      Utils.showToast('Cleared marks for this day.');
    });

    document.getElementById('daily-note-form').addEventListener('submit', (e) => {
      e.preventDefault();
      Storage.setDailyNote(activeDate, document.getElementById('daily-note-text').value);
      Utils.showToast('Daily note saved.');
    });
  }

  StudyTrack.Daily = {
    openDate,
    openDayModal,
    render
  };
})(window);

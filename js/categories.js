(function (global) {
  'use strict';

  const StudyTrack = (global.StudyTrack = global.StudyTrack || {});
  const Utils = StudyTrack.Utils;
  const Storage = StudyTrack.Storage;
  const Metrics = StudyTrack.Metrics;

  let catModalReady = false;

  function initCategoryModal() {
    if (catModalReady) return;
    catModalReady = true;

    const form = document.getElementById('category-form');
    if (!form) return;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const orig = document.getElementById('cat-original-name').value;
      const nameEl = document.getElementById('cat-name');
      const name = nameEl.value.trim();
      const icon = document.getElementById('cat-icon').value;
      const color = document.getElementById('cat-color').value;
      const description = document.getElementById('cat-description').value;
      const errEl = document.getElementById('err-cat-name');
      errEl.textContent = '';

      if (!name) {
        errEl.textContent = 'Category name is required.';
        nameEl.focus();
        return;
      }

      const res = orig
        ? Storage.updateCategory(orig, { name, icon, color, description })
        : Storage.addCategory({ name, icon, color, description });

      if (!res.ok) {
        errEl.textContent = res.error;
        nameEl.focus();
        return;
      }

      Utils.closeModal('category-modal');
      Utils.showToast(orig ? 'Category updated!' : 'Category added!');
    });
  }

  function openCategoryModal(existingName) {
    initCategoryModal();
    document.getElementById('err-cat-name').textContent = '';

    if (existingName) {
      const meta = Storage.getCategoryMeta(existingName);
      document.getElementById('category-modal-title').textContent = 'Edit Study Category';
      document.getElementById('cat-submit-btn').textContent = 'Update Category';
      document.getElementById('cat-original-name').value = meta.name;
      document.getElementById('cat-name').value = meta.name;
      document.getElementById('cat-icon').value = meta.icon || 'code';
      document.getElementById('cat-color').value = meta.color || '#D65A79';
      document.getElementById('cat-description').value = meta.description || '';
    } else {
      document.getElementById('category-modal-title').textContent = 'Add Study Category';
      document.getElementById('cat-submit-btn').textContent = 'Add Category';
      document.getElementById('cat-original-name').value = '';
      document.getElementById('cat-name').value = '';
      document.getElementById('cat-icon').value = 'code';
      document.getElementById('cat-color').value = '#D65A79';
      document.getElementById('cat-description').value = '';
    }

    Utils.openModal('category-modal');
  }

  async function confirmDeleteCategory(name) {
    const cats = Storage.getCategories();
    if (cats.length <= 1) {
      Utils.showToast('At least one category must remain.', 'error');
      return;
    }
    const ok = await Utils.confirmDialog({
      title: 'Delete Category',
      message: `Remove "${name}" from your study categories and daily tracking grid?`,
      confirmText: 'Delete Category'
    });
    if (ok) {
      const res = Storage.deleteCategory(name);
      if (res.ok) {
        Utils.showToast(`Deleted "${name}".`);
      } else {
        Utils.showToast(res.error, 'error');
      }
    }
  }

  function render(container) {
    const state = Storage.getState();
    const overall = Metrics.getOverallStats(state);
    const today = Utils.getTodayStr();
    const recentDates = overall.elapsedDates.slice(-21);
    const catsCount = overall.categoryStats.length;

    const cardsHtml = overall.categoryStats
      .map((stat) => {
        const meta = Storage.getCategoryMeta(stat.categoryName, state);
        const todayStudied = Metrics.isStudiedOn(state, today, stat.categoryName);

        const stripHtml = recentDates
          .map((dStr) => {
            const studied = Metrics.isStudiedOn(state, dStr, stat.categoryName);
            const dayNum = Metrics.getDayNumber(state, dStr);
            const label = `Day ${dayNum} (${Utils.formatDisplayDate(dStr)}): ${studied ? 'Studied' : 'Not studied'}`;
            return `<button type="button" class="dot-btn ${studied ? 'studied' : ''}" data-date="${dStr}" data-cat="${Utils.escapeHtml(stat.categoryName)}" title="${Utils.escapeHtml(label)}" aria-label="${Utils.escapeHtml(label)}"></button>`;
          })
          .join('');

        return `
          <article class="card consistency-card">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;">
              <div style="display:flex;align-items:center;gap:12px;">
                <div class="category-icon-box" style="color:${meta.color};border-color:${meta.color}44;background:${meta.color}1A;">
                  ${Utils.getCategoryIconSvg(meta.icon)}
                </div>
                <div>
                  <h2 class="category-card-title">${Utils.escapeHtml(stat.categoryName)}</h2>
                  <p class="card-subtitle">${Utils.escapeHtml(meta.description || 'Long-term daily consistency category')}</p>
                </div>
              </div>
              <button type="button" class="btn btn-sm ${todayStudied ? 'btn-secondary' : 'btn-primary'} js-toggle-cat-today" data-cat="${Utils.escapeHtml(stat.categoryName)}">
                ${todayStudied ? 'Studied Today ✓' : 'Mark Today'}
              </button>
            </div>

            <div class="consistency-card-stats">
              <div>
                <div class="metric-mini-label">Total days</div>
                <div class="metric-mini-val">${stat.totalDays}</div>
              </div>
              <div>
                <div class="metric-mini-label">Studied</div>
                <div class="metric-mini-val" style="color:var(--success);">${stat.studiedDays}</div>
              </div>
              <div>
                <div class="metric-mini-label">Not studied</div>
                <div class="metric-mini-val">${stat.notStudiedDays}</div>
              </div>
            </div>

            <div>
              <div class="progress-item-head" style="margin-bottom:5px;">
                <span class="text-sm text-muted">Consistency Progress</span>
                <span class="progress-item-value">${Utils.formatPct(stat.progressPct)}</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${Math.min(100, stat.progressPct)}%;background:linear-gradient(90deg, ${meta.color}AA, ${meta.color})"></div>
              </div>
            </div>

            <div class="consistency-streaks">
              <span>Current streak: <strong>${stat.currentStreak} day${stat.currentStreak === 1 ? '' : 's'}</strong></span>
              <span>Longest streak: <strong>${stat.longestStreak} day${stat.longestStreak === 1 ? '' : 's'}</strong></span>
            </div>

            <div>
              <div class="text-sm text-muted" style="margin-bottom:8px;">Elapsed days (click any dot to toggle)</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${stripHtml}
              </div>
            </div>

            <div style="display:flex;justify-content:flex-end;gap:8px;padding-top:10px;border-top:1px solid var(--border-subtle);">
              <button type="button" class="btn btn-ghost btn-xs js-edit-cat" data-cat="${Utils.escapeHtml(stat.categoryName)}">Edit</button>
              <button type="button" class="btn btn-ghost btn-xs js-del-cat" data-cat="${Utils.escapeHtml(stat.categoryName)}" style="color:var(--danger);" ${catsCount <= 1 ? 'disabled' : ''}>Delete</button>
            </div>
          </article>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">My Study Categories</h1>
          <p class="page-subtitle">Manage your ${catsCount} long-term learning categories and track daily consistency (${overall.totalDays} elapsed day${overall.totalDays === 1 ? '' : 's'}).</p>
        </div>
        <div class="page-header-actions">
          <button type="button" class="btn btn-secondary" id="btn-add-category">+ Add Category</button>
          <button type="button" class="btn btn-primary js-open-day-modal">+ Log / Mark Day</button>
        </div>
      </div>

      <section class="consistency-cards-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));">
        ${cardsHtml}
      </section>
    `;

    document.getElementById('btn-add-category').addEventListener('click', () => openCategoryModal(null));

    container.querySelectorAll('.js-toggle-cat-today').forEach((btn) => {
      btn.addEventListener('click', () => {
        Storage.toggleDayCategory(today, btn.getAttribute('data-cat'));
      });
    });

    container.querySelectorAll('.dot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        Storage.toggleDayCategory(btn.getAttribute('data-date'), btn.getAttribute('data-cat'));
      });
    });

    container.querySelectorAll('.js-edit-cat').forEach((btn) => {
      btn.addEventListener('click', () => openCategoryModal(btn.getAttribute('data-cat')));
    });

    container.querySelectorAll('.js-del-cat').forEach((btn) => {
      btn.addEventListener('click', () => confirmDeleteCategory(btn.getAttribute('data-cat')));
    });
  }

  StudyTrack.Categories = {
    openCategoryModal,
    confirmDeleteCategory,
    render
  };
})(window);

(function (global) {
  'use strict';

  const StudyTrack = (global.StudyTrack = global.StudyTrack || {});
  const Utils = StudyTrack.Utils;
  const Storage = StudyTrack.Storage;
  const Metrics = StudyTrack.Metrics;

  let gridWindow = 'all'; // 'all' | '30' | '14'
  let savedScrollLeft = null;
  let extraFutureDays = 20;

  function renderCategoryCard(catStat, state, totalCats, today) {
    const meta = Storage.getCategoryMeta(catStat.categoryName, state);
    const studiedToday = Metrics.isStudiedOn(state, today, catStat.categoryName);

    return `
      <article class="card consistency-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div style="display:flex;align-items:center;gap:11px;min-width:0;">
            <div class="category-icon-box" style="width:36px;height:36px;color:${meta.color};border-color:${meta.color}44;background:${meta.color}1A;">
              ${Utils.getCategoryIconSvg(meta.icon)}
            </div>
            <div style="min-width:0;">
              <h3 class="category-card-title" style="font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${Utils.escapeHtml(catStat.categoryName)}">${Utils.escapeHtml(catStat.categoryName)}</h3>
              <span class="text-sm text-muted mono">${Utils.formatPct(catStat.progressPct)} consistency</span>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
            <button type="button" class="icon-btn card-action-icon js-dash-edit-cat" data-cat="${Utils.escapeHtml(catStat.categoryName)}" title="Edit category" aria-label="Edit ${Utils.escapeHtml(catStat.categoryName)}" style="width:28px;height:28px;">
              <svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" style="width:13px;height:13px;"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
            ${
              totalCats > 1
                ? `<button type="button" class="icon-btn card-action-icon js-dash-del-cat" data-cat="${Utils.escapeHtml(catStat.categoryName)}" title="Delete category" aria-label="Delete ${Utils.escapeHtml(catStat.categoryName)}" style="width:28px;height:28px;color:var(--danger);">
                    <svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" style="width:13px;height:13px;"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
                  </button>`
                : ''
            }
          </div>
        </div>

        <div class="progress-track">
          <div class="progress-fill" style="width:${Math.min(100, catStat.progressPct)}%;background:linear-gradient(90deg, ${meta.color}AA, ${meta.color})"></div>
        </div>

        <div class="consistency-card-stats">
          <div>
            <div class="metric-mini-label">Total days</div>
            <div class="metric-mini-val">${catStat.totalDays}</div>
          </div>
          <div>
            <div class="metric-mini-label">Studied</div>
            <div class="metric-mini-val" style="color:var(--success);">${catStat.studiedDays}</div>
          </div>
          <div>
            <div class="metric-mini-label">Not studied</div>
            <div class="metric-mini-val">${catStat.notStudiedDays}</div>
          </div>
        </div>

        <div class="consistency-streaks">
          <span>Streak: <strong>${catStat.currentStreak}d</strong> · Best: <strong>${catStat.longestStreak}d</strong></span>
          <button
            type="button"
            class="card-today-btn ${studiedToday ? 'studied' : ''} js-card-toggle-today"
            data-cat="${Utils.escapeHtml(catStat.categoryName)}"
            aria-pressed="${studiedToday ? 'true' : 'false'}"
          >
            <span class="dot-preview ${studiedToday ? 'studied' : 'unstudied'}" style="width:10px;height:10px;"></span>
            <span>${studiedToday ? 'Studied Today' : 'Mark Today'}</span>
          </button>
        </div>
      </article>
    `;
  }

  function renderMiniHeatmapHtml(state) {
    const today = Utils.getTodayStr();
    const todayDate = Utils.parseLocalDate(today);
    const endSat = new Date(todayDate);
    endSat.setDate(todayDate.getDate() + (6 - todayDate.getDay()));
    const startSun = new Date(endSat);
    startSun.setDate(endSat.getDate() - 16 * 7 + 1);

    let html = '';
    const cursor = new Date(startSun);
    while (cursor <= endSat) {
      const dStr = Utils.formatDateStr(cursor);
      const isFuture = dStr > today;
      const count = isFuture ? 0 : Metrics.getStudiedCategoriesForDate(state, dStr).length;
      const lvl = isFuture ? 0 : StudyTrack.Heatmap.getHeatmapLevel(count);
      const cls = isFuture ? 'heat-cell future' : 'heat-cell';
      const label = `${Utils.formatDisplayDate(dStr)}: ${count} studied`;
      html += `<button type="button" class="${cls}" data-level="${lvl}" data-mini-date="${dStr}" title="${Utils.escapeHtml(label)}" aria-label="${Utils.escapeHtml(label)}"></button>`;
      cursor.setDate(cursor.getDate() + 1);
    }
    return html;
  }

  function render(container) {
    const state = Storage.getState();
    const cats = Storage.getCategories(state);
    const overall = Metrics.getOverallStats(state);
    const today = Utils.getTodayStr();
    const allDates = overall.elapsedDates;

    const statByCat = {};
    overall.categoryStats.forEach((s) => {
      statByCat[s.categoryName] = s;
    });

    let visibleDates = allDates;
    if (gridWindow === '14' && allDates.length > 14) {
      visibleDates = allDates.slice(-14);
    } else if (gridWindow === '30' && allDates.length > 30) {
      visibleDates = allDates.slice(-30);
    }

    // Build upcoming placeholder boxes extending to the right (infinite scroll)
    const minTotalCols = Math.max(22, visibleDates.length + extraFutureDays);
    const futureCount = Math.max(8, minTotalCols - visibleDates.length);
    const futureCols = [];
    for (let i = 1; i <= futureCount; i++) {
      futureCols.push({
        dateStr: Utils.addDays(today, i),
        dayNum: overall.totalDays + i
      });
    }

    const headerColsHtml =
      visibleDates
        .map((dStr) => {
          const dayNum = Metrics.getDayNumber(state, dStr);
          const isToday = dStr === today;
          return `
            <th class="tracking-day-col ${isToday ? 'is-today' : ''}" title="Click to edit ${Utils.escapeHtml(Utils.formatDisplayDate(dStr))}">
              <button type="button" class="btn btn-ghost btn-xs js-open-day-col" data-date="${dStr}" style="padding:2px 2px;width:100%;flex-direction:column;gap:1px;">
                <span class="tracking-day-title">Day ${dayNum}</span>
                <span class="tracking-day-date" style="${isToday ? 'color:var(--accent);font-weight:700;' : ''}">${isToday ? 'Today' : Utils.escapeHtml(Utils.formatShortMonthDay(dStr))}</span>
              </button>
            </th>
          `;
        })
        .join('') +
      futureCols
        .map(
          (f) => `
          <th class="tracking-day-col is-future" title="Upcoming: ${Utils.escapeHtml(Utils.formatDisplayDate(f.dateStr))}">
            <span class="tracking-day-title">Day ${f.dayNum}</span>
            <span class="tracking-day-date">${Utils.escapeHtml(Utils.formatShortMonthDay(f.dateStr))}</span>
          </th>
        `
        )
        .join('');

    const gridRowsHtml = cats
      .map((cat) => {
        const rowStat = statByCat[cat.name];
        const elapsedCells = visibleDates
          .map((dStr) => {
            const studied = Metrics.isStudiedOn(state, dStr, cat.name);
            const dayNum = Metrics.getDayNumber(state, dStr);
            const isToday = dStr === today;
            const label = `${cat.name}, Day ${dayNum} (${Utils.formatDisplayDate(dStr)}): ${studied ? 'Studied' : 'Not studied'}`;
            return `
              <td class="${isToday ? 'is-today' : ''}">
                <button
                  type="button"
                  class="dot-btn ${studied ? 'studied' : ''}"
                  data-date="${dStr}"
                  data-cat="${Utils.escapeHtml(cat.name)}"
                  aria-pressed="${studied ? 'true' : 'false'}"
                  aria-label="${Utils.escapeHtml(label)}"
                  title="${Utils.escapeHtml(label)}"
                ></button>
              </td>
            `;
          })
          .join('');

        const futureCells = futureCols
          .map(
            (f) => `
            <td>
              <button
                type="button"
                class="dot-btn future-box"
                disabled
                aria-disabled="true"
                title="Future day (${Utils.escapeHtml(Utils.formatDisplayDate(f.dateStr))}) — unlocks automatically"
              ></button>
            </td>
          `
          )
          .join('');

        return `
          <tr>
            <td class="col-sticky">
              <div class="cat-sticky-inner">
                <span style="display:flex;align-items:center;gap:9px;min-width:0;">
                  <span class="category-icon-box" style="width:26px;height:26px;border-radius:7px;color:${cat.color};border-color:${cat.color}33;background:${cat.color}18;">
                    ${Utils.getCategoryIconSvg(cat.icon)}
                  </span>
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${Utils.escapeHtml(cat.name)}</span>
                </span>
                <span class="cat-row-pct">${rowStat ? Utils.formatPct(rowStat.progressPct) : '0%'}</span>
              </div>
            </td>
            ${elapsedCells}
            ${futureCells}
          </tr>
        `;
      })
      .join('');

    const categoryCardsHtml = overall.categoryStats
      .map((s) => renderCategoryCard(s, state, cats.length, today))
      .join('');

    const todayNote = (state.dailyNotes && state.dailyNotes[today]) || '';

    const isDarkNow = document.documentElement.dataset.theme === 'dark';

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Good to see you! Keep learning and keep growing.</h1>
          <p class="page-subtitle">
            <strong>Day ${overall.totalDays}</strong> · ${Utils.escapeHtml(Utils.formatLongToday())}
            <span class="text-muted"> · Tracking since ${Utils.escapeHtml(Utils.formatDisplayDate(state.trackingStartDate))}</span>
          </p>
        </div>
        <div class="page-header-actions">
          <button type="button" class="theme-toggle-pill js-theme-toggle" title="Switch theme" aria-label="Switch color theme">
            <span>${isDarkNow ? '☀️ Light' : '🌙 Dark'}</span>
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-dash-add-cat">+ Add Category</button>
          <button type="button" class="btn btn-primary js-open-day-modal">+ Log / Mark Day</button>
        </div>
      </div>

      <!-- 4 Pastel KPI Tiles -->
      <section class="kpi-strip" aria-label="Consistency Summary">
        <div class="kpi-tile kpi-blue">
          <div class="stat-medallion blue">
            <svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
          </div>
          <div>
            <div class="stat-label">Tracked Days</div>
            <div class="kpi-num">${overall.totalDays}</div>
            <div class="kpi-sub">Since ${Utils.escapeHtml(Utils.formatShortMonthDay(state.trackingStartDate))}</div>
          </div>
        </div>

        <div class="kpi-tile kpi-peach">
          <div class="stat-medallion peach">
            <svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 2c.5 4-3 6-3 10a5 5 0 0 0 10 0c0-3-2-5-3-7-1 2-2 3-4 3 0-2 1-4 0-6z"/></svg>
          </div>
          <div>
            <div class="stat-label">Current Streak</div>
            <div class="kpi-num">${overall.overallCurrentStreak}d</div>
            <div class="kpi-sub">Best: ${overall.overallLongestStreak} days</div>
          </div>
        </div>

        <div class="kpi-tile kpi-purple">
          <div class="stat-medallion purple">
            <svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </div>
          <div>
            <div class="stat-label">Today's Progress</div>
            <div class="kpi-num">${overall.todayStudiedCount} / ${cats.length}</div>
            <div class="kpi-sub">${overall.activeDays} active day${overall.activeDays === 1 ? '' : 's'}</div>
          </div>
        </div>

        <div class="kpi-tile kpi-mint">
          <div class="stat-medallion success">
            <svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M18 9l-5 5-4-4-3 3"/></svg>
          </div>
          <div>
            <div class="stat-label">Overall Consistency</div>
            <div class="kpi-num">${Utils.formatPct(overall.overallConsistencyPct)}</div>
            <div class="kpi-sub">${overall.totalStudiedMarks} / ${overall.totalPossibleMarks} marks</div>
          </div>
        </div>
      </section>

      <!-- Daily Consistency Grid (Centerpiece) -->
      <section class="card" style="margin-bottom:24px;">
        <div class="card-header">
          <div>
            <h2 class="card-title">Daily Consistency Grid</h2>
            <p class="card-subtitle">Click any box to mark studied (green) or unmark. Click a Day header to add notes or backfill past dates.</p>
          </div>
          <div class="page-header-actions">
            ${
              overall.totalDays > 14
                ? `<div class="segmented" role="tablist" aria-label="Grid day window">
                    <button type="button" class="segmented-btn ${gridWindow === '14' ? 'active' : ''}" data-grid-win="14">14d</button>
                    <button type="button" class="segmented-btn ${gridWindow === '30' ? 'active' : ''}" data-grid-win="30">30d</button>
                    <button type="button" class="segmented-btn ${gridWindow === 'all' ? 'active' : ''}" data-grid-win="all">All (${overall.totalDays}d)</button>
                  </div>
                  <button type="button" class="btn btn-secondary btn-sm" id="btn-scroll-today">Today →</button>`
                : `<button type="button" class="btn btn-secondary btn-sm js-open-backfill">+ Backfill Past Date</button>`
            }
          </div>
        </div>

        <div class="tracking-grid-wrap" id="tracking-grid-wrap">
          <table class="tracking-table">
            <thead>
              <tr>
                <th class="col-sticky">Study Category</th>
                ${headerColsHtml}
              </tr>
            </thead>
            <tbody>
              ${gridRowsHtml}
            </tbody>
          </table>
        </div>

        <div class="heatmap-legend">
          <div class="grid-legend">
            <span class="grid-legend-item"><span class="dot-preview studied"></span> Studied</span>
            <span class="grid-legend-item"><span class="dot-preview unstudied"></span> Not studied</span>
            <span class="grid-legend-item"><span class="dot-preview future"></span> Upcoming (scroll right for more)</span>
          </div>
          <span>Changes save immediately to LocalStorage</span>
        </div>
      </section>

      <!-- Category Progress Cards (3x2 Grid) -->
      <section>
        <div class="card-header" style="margin-bottom:14px;">
          <div>
            <h2 class="card-title" style="font-size:17px;">Category Consistency</h2>
            <p class="card-subtitle">Progress = (Studied Days / ${overall.totalDays} Elapsed Day${overall.totalDays === 1 ? '' : 's'}) × 100</p>
          </div>
        </div>
        <div class="consistency-cards-grid">
          ${categoryCardsHtml}
        </div>
      </section>

      <!-- Bottom Quick Insights Row -->
      <section class="dash-footer-grid">
        <div class="card">
          <div class="card-header" style="margin-bottom:10px;">
            <div>
              <h2 class="card-title">Recent Activity Heatmap</h2>
              <p class="card-subtitle">Last 16 weeks across all categories</p>
            </div>
            <button type="button" class="btn btn-ghost btn-xs" id="btn-dash-open-heatmap" style="color:var(--accent);">Full Heatmap →</button>
          </div>
          <div class="mini-heatmap-grid">
            ${renderMiniHeatmapHtml(state)}
          </div>
        </div>

        <div class="card">
          <div class="card-header" style="margin-bottom:10px;">
            <div>
              <h2 class="card-title">Today's Reflection</h2>
              <p class="card-subtitle">${Utils.escapeHtml(Utils.formatDisplayDate(today))}</p>
            </div>
          </div>
          <form id="dash-today-note-form" class="stack" style="gap:10px;">
            <textarea id="dash-today-note-input" rows="2" placeholder="Jot down a quick takeaway from today's study...">${Utils.escapeHtml(todayNote)}</textarea>
            <div style="display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-secondary btn-sm">Save Note</button>
            </div>
          </form>
        </div>
      </section>
    `;

    const wrap = document.getElementById('tracking-grid-wrap');
    if (wrap) {
      if (savedScrollLeft !== null) {
        wrap.scrollLeft = savedScrollLeft;
      } else {
        // Focus Today cleanly near the left when few days exist, or scrolled to Today when many exist
        const todayCol = wrap.querySelector('.tracking-day-col.is-today');
        if (todayCol && visibleDates.length > 12) {
          wrap.scrollLeft = Math.max(0, todayCol.offsetLeft - 320);
        } else {
          wrap.scrollLeft = 0;
        }
      }
      wrap.addEventListener('scroll', () => {
        savedScrollLeft = wrap.scrollLeft;
        // Infinite horizontal right expansion as user scrolls near the right edge
        if (wrap.scrollLeft + wrap.clientWidth >= wrap.scrollWidth - 40 && extraFutureDays < 1825) {
          extraFutureDays += 15;
          savedScrollLeft = wrap.scrollLeft;
          render(container);
        }
      });
    }

    const preserveToggle = (dateStr, catName, selectorAttr) => {
      if (wrap) savedScrollLeft = wrap.scrollLeft;
      const y = window.scrollY;
      Storage.toggleDayCategory(dateStr, catName);
      window.scrollTo({ top: y, behavior: 'auto' });
      const refocused = container.querySelector(selectorAttr);
      if (refocused) refocused.focus({ preventScroll: true });
    };

    container.querySelectorAll('.dot-btn:not(:disabled)').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = btn.getAttribute('data-date');
        const c = btn.getAttribute('data-cat');
        preserveToggle(d, c, `.dot-btn[data-date="${CSS.escape(d)}"][data-cat="${CSS.escape(c)}"]`);
      });
    });

    container.querySelectorAll('.js-card-toggle-today').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = btn.getAttribute('data-cat');
        preserveToggle(today, c, `.js-card-toggle-today[data-cat="${CSS.escape(c)}"]`);
      });
    });

    container.querySelectorAll('.js-open-day-col').forEach((btn) => {
      btn.addEventListener('click', () => {
        StudyTrack.Daily.openDayModal(btn.getAttribute('data-date'));
      });
    });

    container.querySelectorAll('[data-grid-win]').forEach((btn) => {
      btn.addEventListener('click', () => {
        gridWindow = btn.getAttribute('data-grid-win');
        savedScrollLeft = null;
        render(container);
      });
    });

    const scrollTodayBtn = document.getElementById('btn-scroll-today');
    if (scrollTodayBtn && wrap) {
      scrollTodayBtn.addEventListener('click', () => {
        const todayCol = wrap.querySelector('.tracking-day-col.is-today');
        const targetLeft = todayCol ? Math.max(0, todayCol.offsetLeft - 300) : 0;
        wrap.scrollTo({ left: targetLeft, behavior: 'smooth' });
      });
    }

    const backfillBtn = container.querySelector('.js-open-backfill');
    if (backfillBtn) {
      backfillBtn.addEventListener('click', () => {
        StudyTrack.Daily.openDayModal(Utils.addDays(today, -1));
      });
    }

    document.getElementById('btn-dash-add-cat').addEventListener('click', () => {
      StudyTrack.Categories.openCategoryModal(null);
    });

    document.getElementById('btn-dash-open-heatmap').addEventListener('click', () => {
      StudyTrack.App.navigate('heatmap');
    });

    container.querySelectorAll('[data-mini-date]').forEach((cell) => {
      cell.addEventListener('click', () => {
        if (cell.classList.contains('future')) return;
        StudyTrack.Daily.openDate(cell.getAttribute('data-mini-date'));
      });
    });

    document.getElementById('dash-today-note-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const y = window.scrollY;
      Storage.setDailyNote(today, document.getElementById('dash-today-note-input').value);
      window.scrollTo({ top: y, behavior: 'auto' });
      Utils.showToast("Today's reflection saved.");
    });

    container.querySelectorAll('.js-dash-edit-cat').forEach((btn) => {
      btn.addEventListener('click', () => {
        StudyTrack.Categories.openCategoryModal(btn.getAttribute('data-cat'));
      });
    });

    container.querySelectorAll('.js-dash-del-cat').forEach((btn) => {
      btn.addEventListener('click', () => {
        StudyTrack.Categories.confirmDeleteCategory(btn.getAttribute('data-cat'));
      });
    });
  }

  StudyTrack.Dashboard = {
    render
  };
})(window);

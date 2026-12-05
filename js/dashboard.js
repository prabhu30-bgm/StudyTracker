(function (global) {
  'use strict';

  const StudyTrack = (global.StudyTrack = global.StudyTrack || {});
  const Utils = StudyTrack.Utils;
  const Storage = StudyTrack.Storage;
  const Metrics = StudyTrack.Metrics;

  let gridWindow = 'all'; // 'all' | '30' | '14'
  let savedScrollLeft = null;

  function renderCategoryCard(catStat, state, totalCats) {
    const meta = Storage.getCategoryMeta(catStat.categoryName, state);
    return `
      <article class="card consistency-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div style="display:flex;align-items:center;gap:11px;min-width:0;">
            <div class="category-icon-box" style="width:36px;height:36px;color:${meta.color};border-color:${meta.color}44;background:${meta.color}1A;">
              ${Utils.getCategoryIconSvg(meta.icon)}
            </div>
            <h3 class="category-card-title" style="font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${Utils.escapeHtml(catStat.categoryName)}">${Utils.escapeHtml(catStat.categoryName)}</h3>
          </div>
          <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
            <span class="badge ${catStat.progressPct >= 75 ? 'badge-success' : 'badge-gold'} mono">${Utils.formatPct(catStat.progressPct)}</span>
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
          <span>Current streak: <strong>${catStat.currentStreak} day${catStat.currentStreak === 1 ? '' : 's'}</strong></span>
          <span>Longest: <strong>${catStat.longestStreak} day${catStat.longestStreak === 1 ? '' : 's'}</strong></span>
        </div>
      </article>
    `;
  }

  function render(container) {
    const state = Storage.getState();
    const cats = Storage.getCategories(state);
    const overall = Metrics.getOverallStats(state);
    const today = Utils.getTodayStr();
    const allDates = overall.elapsedDates;

    let visibleDates = allDates;
    if (gridWindow === '14' && allDates.length > 14) {
      visibleDates = allDates.slice(-14);
    } else if (gridWindow === '30' && allDates.length > 30) {
      visibleDates = allDates.slice(-30);
    }

    const headerColsHtml = visibleDates
      .map((dStr) => {
        const dayNum = Metrics.getDayNumber(state, dStr);
        const isToday = dStr === today;
        return `
          <th class="tracking-day-col ${isToday ? 'is-today' : ''}" title="Click to edit ${Utils.escapeHtml(Utils.formatDisplayDate(dStr))}">
            <button type="button" class="btn btn-ghost btn-xs js-open-day-col" data-date="${dStr}" style="padding:2px 4px;width:100%;flex-direction:column;gap:0;">
              <span class="tracking-day-title">${isToday ? `Day ${dayNum} · Today` : `Day ${dayNum}`}</span>
              <span class="tracking-day-date">${Utils.escapeHtml(Utils.formatShortMonthDay(dStr))}</span>
            </button>
          </th>
        `;
      })
      .join('');

    const gridRowsHtml = cats
      .map((cat) => {
        const cells = visibleDates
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

        return `
          <tr>
            <td class="col-sticky">
              <span style="display:flex;align-items:center;gap:9px;">
                <span class="cat-dot" style="background:${cat.color}"></span>
                <span>${Utils.escapeHtml(cat.name)}</span>
              </span>
            </td>
            ${cells}
          </tr>
        `;
      })
      .join('');

    const categoryCardsHtml = overall.categoryStats
      .map((s) => renderCategoryCard(s, state, cats.length))
      .join('');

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
          <button type="button" class="btn btn-secondary btn-sm" id="btn-dash-add-cat">+ Add Category</button>
          <button type="button" class="btn btn-primary js-open-day-modal">+ Log / Mark Day</button>
        </div>
      </div>

      <!-- 4 High-Signal KPI Tiles -->
      <section class="kpi-strip" aria-label="Consistency Summary">
        <div class="kpi-tile">
          <div class="stat-medallion">
            <svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
          </div>
          <div>
            <div class="stat-label">Tracked Days</div>
            <div class="kpi-num">${overall.totalDays}</div>
            <div class="kpi-sub">Today: ${overall.todayStudiedCount}/${cats.length} studied</div>
          </div>
        </div>

        <div class="kpi-tile">
          <div class="stat-medallion success">
            <svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </div>
          <div>
            <div class="stat-label">Active Days</div>
            <div class="kpi-num">${overall.activeDays}</div>
            <div class="kpi-sub">${Utils.formatPct(overall.activeDayRatePct)} of elapsed days</div>
          </div>
        </div>

        <div class="kpi-tile">
          <div class="stat-medallion">
            <svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>
          </div>
          <div>
            <div class="stat-label">Overall Consistency</div>
            <div class="kpi-num">${Utils.formatPct(overall.overallConsistencyPct)}</div>
            <div class="kpi-sub">${overall.totalStudiedMarks} / ${overall.totalPossibleMarks} marks</div>
          </div>
        </div>

        <div class="kpi-tile">
          <div class="stat-medallion">
            <svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 2c.5 4-3 6-3 10a5 5 0 0 0 10 0c0-3-2-5-3-7-1 2-2 3-4 3 0-2 1-4 0-6z"/></svg>
          </div>
          <div>
            <div class="stat-label">Current Streak</div>
            <div class="kpi-num">${overall.overallCurrentStreak}d</div>
            <div class="kpi-sub">Longest: ${overall.overallLongestStreak}d</div>
          </div>
        </div>
      </section>

      <!-- Daily Consistency Grid (Centerpiece) -->
      <section class="card" style="margin-bottom:24px;">
        <div class="card-header">
          <div>
            <h2 class="card-title">Daily Consistency Grid</h2>
            <p class="card-subtitle">Click any dot to toggle studied status. Click any Day column header to log notes or edit that date.</p>
          </div>
          <div class="page-header-actions">
            <div class="segmented" role="tablist" aria-label="Grid day window">
              <button type="button" class="segmented-btn ${gridWindow === '14' ? 'active' : ''}" data-grid-win="14">14d</button>
              <button type="button" class="segmented-btn ${gridWindow === '30' ? 'active' : ''}" data-grid-win="30">30d</button>
              <button type="button" class="segmented-btn ${gridWindow === 'all' ? 'active' : ''}" data-grid-win="all">All (${overall.totalDays}d)</button>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-scroll-today">Today →</button>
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
          </div>
          <span>Saved automatically to LocalStorage</span>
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
    `;

    const wrap = document.getElementById('tracking-grid-wrap');
    if (wrap) {
      if (savedScrollLeft !== null) {
        wrap.scrollLeft = savedScrollLeft;
      } else {
        wrap.scrollLeft = wrap.scrollWidth;
      }
      wrap.addEventListener('scroll', () => {
        savedScrollLeft = wrap.scrollLeft;
      });
    }

    container.querySelectorAll('.dot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (wrap) savedScrollLeft = wrap.scrollLeft;
        const y = window.scrollY;
        Storage.toggleDayCategory(btn.getAttribute('data-date'), btn.getAttribute('data-cat'));
        window.scrollTo({ top: y, behavior: 'auto' });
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
        wrap.scrollTo({ left: wrap.scrollWidth, behavior: 'smooth' });
      });
    }

    document.getElementById('btn-dash-add-cat').addEventListener('click', () => {
      StudyTrack.Categories.openCategoryModal(null);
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

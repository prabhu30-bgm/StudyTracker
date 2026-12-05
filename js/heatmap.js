(function (global) {
  'use strict';

  const StudyTrack = (global.StudyTrack = global.StudyTrack || {});
  const Utils = StudyTrack.Utils;
  const Storage = StudyTrack.Storage;
  const Metrics = StudyTrack.Metrics;

  let selectedYear = new Date().getFullYear();
  let inspectedDate = Utils.getTodayStr();

  function getHeatmapLevel(studiedCount) {
    if (studiedCount <= 0) return 0; // Dark square
    if (studiedCount <= 2) return 1; // 1-2 categories: Light green
    if (studiedCount <= 4) return 2; // 3-4 categories: Medium green
    return 3;                        // 5+ categories: Strong green
  }

  function getAvailableYears(state) {
    const currentYear = new Date().getFullYear();
    const years = new Set([currentYear]);
    if (state.trackingStartDate && /^\d{4}/.test(state.trackingStartDate)) {
      const startY = Number(state.trackingStartDate.slice(0, 4));
      for (let y = startY; y <= currentYear; y++) years.add(y);
    }
    Object.keys(state.dailyLogs || {}).forEach((dStr) => {
      if (/^\d{4}/.test(dStr)) years.add(Number(dStr.slice(0, 4)));
    });
    return Array.from(years).sort((a, b) => b - a);
  }

  function showTooltip(cell, dateStr, studiedCategories, totalCats) {
    const tip = document.getElementById('heatmap-tooltip');
    if (!tip) return;

    const count = studiedCategories.length;
    const names = count > 0 ? studiedCategories.join(', ') : 'None';

    tip.innerHTML = `
      <div class="tooltip-date">${Utils.escapeHtml(Utils.formatDisplayDate(dateStr))}</div>
      <div class="tooltip-row"><span>Categories Studied</span><strong>${count} / ${totalCats}</strong></div>
      <div style="margin-top:6px;font-size:11.5px;color:var(--text-secondary);line-height:1.4;">
        <strong style="color:var(--text-primary);">Studied:</strong> ${Utils.escapeHtml(names)}
      </div>
    `;
    tip.hidden = false;

    const rect = cell.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    let left = rect.left + rect.width / 2 - tipRect.width / 2;
    let top = rect.top - tipRect.height - 10;

    if (left < 10) left = 10;
    if (left + tipRect.width > window.innerWidth - 10) {
      left = window.innerWidth - tipRect.width - 10;
    }
    if (top < 10) {
      top = rect.bottom + 10;
    }

    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  }

  function hideTooltip() {
    const tip = document.getElementById('heatmap-tooltip');
    if (tip) tip.hidden = true;
  }

  function render(container) {
    const state = Storage.getState();
    const cats = Storage.getCategories(state);
    const totalCats = cats.length;
    const overall = Metrics.getOverallStats(state);
    const years = getAvailableYears(state);
    if (!years.includes(selectedYear)) selectedYear = years[0];

    const today = Utils.getTodayStr();
    if (inspectedDate > today) inspectedDate = today;
    const yearPrefix = `${selectedYear}-`;

    let activeDaysYear = 0;
    let totalMarksYear = 0;

    Object.keys(state.dailyLogs || {}).forEach((dStr) => {
      if (!dStr.startsWith(yearPrefix) || dStr > today) return;
      const studied = Metrics.getStudiedCategoriesForDate(state, dStr);
      if (studied.length > 0) {
        activeDaysYear += 1;
        totalMarksYear += studied.length;
      }
    });

    const jan1 = new Date(selectedYear, 0, 1);
    const dec31 = new Date(selectedYear, 11, 31);
    const gridStart = new Date(jan1);
    gridStart.setDate(jan1.getDate() - jan1.getDay());
    const gridEnd = new Date(dec31);
    gridEnd.setDate(dec31.getDate() + (6 - dec31.getDay()));

    const weeks = [];
    const monthLabels = [];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    let lastMonth = -1;

    const cursor = new Date(gridStart);
    let weekIdx = 0;
    while (cursor <= gridEnd) {
      const weekCells = [];
      let monthForWeek = '';
      for (let dow = 0; dow < 7; dow++) {
        const dateStr = Utils.formatDateStr(cursor);
        const inYear = cursor.getFullYear() === selectedYear;
        if (inYear && cursor.getMonth() !== lastMonth && cursor.getDate() <= 7) {
          lastMonth = cursor.getMonth();
          monthForWeek = monthNames[lastMonth];
        }
        const isFuture = dateStr > today;
        const studied = inYear && !isFuture ? Metrics.getStudiedCategoriesForDate(state, dateStr) : [];
        weekCells.push({
          dateStr,
          inYear,
          isFuture,
          cats: studied
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      weeks.push(weekCells);
      monthLabels.push(monthForWeek);
      weekIdx += 1;
    }

    const cellsHtml = weeks
      .map((week) =>
        week
          .map((cell) => {
            if (!cell.inYear) {
              return '<span class="heat-cell outside" aria-hidden="true"></span>';
            }
            const level = cell.isFuture ? 0 : getHeatmapLevel(cell.cats.length);
            const isSelected = cell.dateStr === inspectedDate;
            const cls = `${cell.isFuture ? 'heat-cell future' : 'heat-cell'}`;
            const style = isSelected ? 'outline:2px solid var(--accent);outline-offset:1px;' : '';
            const label = `${Utils.formatDisplayDate(cell.dateStr)}: ${cell.cats.length} of ${totalCats} categories studied`;
            return `<button type="button" class="${cls}" style="${style}" data-level="${level}" data-date="${cell.dateStr}" aria-label="${Utils.escapeHtml(label)}"></button>`;
          })
          .join('')
      )
      .join('');

    const monthsHtml = monthLabels
      .map((m) => `<span class="heatmap-month-label">${m}</span>`)
      .join('');

    // Inline Selected Day Inspector
    const dayLog = Storage.getDayLog(inspectedDate);
    const dayNum = Metrics.getDayNumber(state, inspectedDate);
    const dayStudiedCount = cats.filter((c) => dayLog[c.name]).length;
    const dayNote = (state.dailyNotes && state.dailyNotes[inspectedDate]) || '';

    const inspectorPillsHtml = cats
      .map((cat) => {
        const studied = Boolean(dayLog[cat.name]);
        return `
          <button type="button" class="day-modal-pill ${studied ? 'studied' : ''} js-heat-toggle-cat" data-cat="${Utils.escapeHtml(cat.name)}" aria-pressed="${studied ? 'true' : 'false'}">
            <span style="display:flex;align-items:center;gap:8px;min-width:0;">
              <span class="cat-dot" style="background:${cat.color}"></span>
              <span style="font-weight:600;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${Utils.escapeHtml(cat.name)}</span>
            </span>
            <span class="dot-preview ${studied ? 'studied' : 'unstudied'}"></span>
          </button>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Activity Heatmap</h1>
          <p class="page-subtitle">Yearly overview of your daily study consistency across all categories.</p>
        </div>
        <div class="page-header-actions">
          <label for="heatmap-year-select" class="text-sm text-muted">Year:</label>
          <select id="heatmap-year-select" style="width:auto;min-width:110px;">
            ${years.map((y) => `<option value="${y}" ${y === selectedYear ? 'selected' : ''}>${y}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="kpi-strip" style="margin-bottom:20px;">
        <div class="kpi-tile">
          <div>
            <div class="stat-label">Active Days (${selectedYear})</div>
            <div class="kpi-num">${activeDaysYear}</div>
            <div class="kpi-sub">Days with ≥1 category</div>
          </div>
        </div>
        <div class="kpi-tile">
          <div>
            <div class="stat-label">Current Streak</div>
            <div class="kpi-num">${overall.overallCurrentStreak}d</div>
            <div class="kpi-sub">Consecutive active days</div>
          </div>
        </div>
        <div class="kpi-tile">
          <div>
            <div class="stat-label">Longest Streak</div>
            <div class="kpi-num">${overall.overallLongestStreak}d</div>
            <div class="kpi-sub">Personal record</div>
          </div>
        </div>
        <div class="kpi-tile">
          <div>
            <div class="stat-label">Total Marks (${selectedYear})</div>
            <div class="kpi-num">${totalMarksYear}</div>
            <div class="kpi-sub">Category check-ins</div>
          </div>
        </div>
      </div>

      <section class="card" style="margin-bottom:20px;">
        <div class="card-header">
          <div>
            <h2 class="card-title">${selectedYear} Activity Calendar</h2>
            <p class="card-subtitle">Hover a square to inspect categories. Click any square to edit that day below.</p>
          </div>
        </div>

        <div class="heatmap-scroll">
          <div class="heatmap-board">
            <div class="heatmap-months">
              <span></span>
              <div class="heatmap-months-track" style="grid-template-columns: repeat(${weekIdx}, 13px);">
                ${monthsHtml}
              </div>
            </div>
            <div class="heatmap-body">
              <div class="heatmap-weekdays" aria-hidden="true">
                <span></span>
                <span>Mon</span>
                <span></span>
                <span>Wed</span>
                <span></span>
                <span>Fri</span>
                <span></span>
              </div>
              <div class="heatmap-grid" id="heatmap-grid">
                ${cellsHtml}
              </div>
            </div>
          </div>
        </div>

        <div class="heatmap-legend">
          <span>Selected: <strong>${Utils.escapeHtml(Utils.formatDisplayDate(inspectedDate))}</strong></span>
          <div class="legend-scale">
            <span class="legend-box" style="background:var(--heat-0)"></span><span>0</span>
            <span class="legend-box" style="background:var(--heat-1);margin-left:6px;"></span><span>1–2</span>
            <span class="legend-box" style="background:var(--heat-2);margin-left:6px;"></span><span>3–4</span>
            <span class="legend-box" style="background:var(--heat-3);margin-left:6px;"></span><span>5–6 categories</span>
          </div>
        </div>
      </section>

      <!-- Inline Selected Day Panel -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">
              ${Utils.escapeHtml(Utils.formatDisplayDate(inspectedDate))}
              ${dayNum >= 1 ? `<span class="badge badge-gold" style="margin-left:6px;">Day ${dayNum}</span>` : ''}
            </h2>
            <p class="card-subtitle">${dayStudiedCount} of ${totalCats} categories studied — click any category below to toggle.</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-heat-open-full-day">Open Full Daily View →</button>
        </div>

        <div class="day-modal-toggles" style="margin-bottom:14px;">
          ${inspectorPillsHtml}
        </div>

        ${dayNote ? `<p class="text-sm text-muted"><strong>Note:</strong> ${Utils.escapeHtml(dayNote)}</p>` : ''}
      </section>
    `;

    document.getElementById('heatmap-year-select').addEventListener('change', (e) => {
      selectedYear = Number(e.target.value);
      render(container);
    });

    const grid = document.getElementById('heatmap-grid');
    if (grid) {
      grid.addEventListener('mouseover', (e) => {
        const cell = e.target.closest('.heat-cell[data-date]');
        if (!cell) return;
        const dStr = cell.getAttribute('data-date');
        const studied = cell.classList.contains('future') ? [] : Metrics.getStudiedCategoriesForDate(state, dStr);
        showTooltip(cell, dStr, studied, totalCats);
      });
      grid.addEventListener('focusin', (e) => {
        const cell = e.target.closest('.heat-cell[data-date]');
        if (!cell) return;
        const dStr = cell.getAttribute('data-date');
        const studied = cell.classList.contains('future') ? [] : Metrics.getStudiedCategoriesForDate(state, dStr);
        showTooltip(cell, dStr, studied, totalCats);
      });
      grid.addEventListener('mouseout', (e) => {
        if (!e.relatedTarget || !grid.contains(e.relatedTarget)) hideTooltip();
      });
      grid.addEventListener('focusout', hideTooltip);
      grid.addEventListener('click', (e) => {
        const cell = e.target.closest('.heat-cell[data-date]');
        if (!cell || cell.classList.contains('future')) return;
        hideTooltip();
        inspectedDate = cell.getAttribute('data-date');
        render(container);
      });
    }

    container.querySelectorAll('.js-heat-toggle-cat').forEach((btn) => {
      btn.addEventListener('click', () => {
        const y = window.scrollY;
        Storage.toggleDayCategory(inspectedDate, btn.getAttribute('data-cat'));
        window.scrollTo({ top: y, behavior: 'auto' });
      });
    });

    document.getElementById('btn-heat-open-full-day').addEventListener('click', () => {
      StudyTrack.Daily.openDate(inspectedDate);
    });
  }

  StudyTrack.Heatmap = {
    getHeatmapLevel,
    render
  };
})(window);

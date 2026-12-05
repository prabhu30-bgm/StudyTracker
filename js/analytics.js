(function (global) {
  'use strict';

  const StudyTrack = (global.StudyTrack = global.StudyTrack || {});
  const Utils = StudyTrack.Utils;
  const Storage = StudyTrack.Storage;
  const Metrics = StudyTrack.Metrics;

  let selectedMonthYM = Utils.getTodayStr().slice(0, 7);

  function render(container) {
    const state = Storage.getState();
    const overall = Metrics.getOverallStats(state);
    const today = Utils.getTodayStr();
    const week = Utils.getWeekBounds(today);

    const monthsSet = new Set([today.slice(0, 7)]);
    overall.elapsedDates.forEach((d) => monthsSet.add(d.slice(0, 7)));
    const months = Array.from(monthsSet).sort().reverse();
    if (!months.includes(selectedMonthYM)) selectedMonthYM = months[0];

    const weekly = Metrics.getRangeConsistency(state, week.start, today);
    const [mYear, mNum] = selectedMonthYM.split('-').map(Number);
    const mBounds = Utils.getMonthBounds(mYear, mNum - 1);
    const monthly = Metrics.getRangeConsistency(state, mBounds.start, mBounds.end);

    const monthLabel = new Date(mYear, mNum - 1, 1).toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric'
    });

    const tableRows = overall.categoryStats
      .map((stat) => {
        const meta = Storage.getCategoryMeta(stat.categoryName, state);
        return `
          <tr>
            <td data-label="Category">
              <span style="display:flex;align-items:center;gap:8px;">
                <span class="cat-dot" style="background:${meta.color}"></span>
                <strong>${Utils.escapeHtml(stat.categoryName)}</strong>
              </span>
            </td>
            <td data-label="Studied" class="mono" style="color:var(--success);">${stat.studiedDays}</td>
            <td data-label="Not Studied" class="mono">${stat.notStudiedDays}</td>
            <td data-label="Total Days" class="mono">${stat.totalDays}</td>
            <td data-label="Consistency" class="mono"><strong>${Utils.formatPct(stat.progressPct)}</strong></td>
            <td data-label="Current Streak" class="mono">${stat.currentStreak} day${stat.currentStreak === 1 ? '' : 's'}</td>
            <td data-label="Longest Streak" class="mono">${stat.longestStreak} day${stat.longestStreak === 1 ? '' : 's'}</td>
          </tr>
        `;
      })
      .join('');

    const catLabels = overall.categoryStats.map((c) => Storage.getCategoryMeta(c.categoryName, state).shortName);
    const catColors = overall.categoryStats.map((c) => Storage.getCategoryMeta(c.categoryName, state).color);
    const catPcts = overall.categoryStats.map((c) => c.progressPct);

    const weeklyLabels = weekly.byCategory.map((c) => Storage.getCategoryMeta(c.name, state).shortName);
    const weeklyPcts = weekly.byCategory.map((c) => c.pct);

    const monthlyLabels = monthly.byCategory.map((c) => Storage.getCategoryMeta(c.name, state).shortName);
    const monthlyPcts = monthly.byCategory.map((c) => c.pct);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Consistency Analytics</h1>
          <p class="page-subtitle">All consistency rates and streaks are calculated strictly from your daily green-dot tracking history.</p>
        </div>
        <div class="page-header-actions">
          <label for="analytics-month-select" class="text-sm text-muted">Month:</label>
          <select id="analytics-month-select" style="width:auto;min-width:155px;">
            ${months
              .map((ym) => {
                const [yy, mm] = ym.split('-').map(Number);
                const lbl = new Date(yy, mm - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
                return `<option value="${ym}" ${ym === selectedMonthYM ? 'selected' : ''}>${lbl}</option>`;
              })
              .join('')}
          </select>
        </div>
      </div>

      <div class="stats-grid" style="margin-bottom:20px;">
        <div class="stat-card">
          <div class="stat-label">Overall Consistency</div>
          <div class="stat-value">${Utils.formatPct(overall.overallConsistencyPct)}</div>
          <div class="stat-meta">${overall.totalStudiedMarks} / ${overall.totalPossibleMarks} category-days</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Total Active Days</div>
          <div class="stat-value">${overall.activeDays}<span style="font-size:14px;color:var(--text-secondary);">/${overall.totalDays}</span></div>
          <div class="stat-meta">${Utils.formatPct(overall.activeDayRatePct)} of elapsed days</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Weekly Consistency</div>
          <div class="stat-value">${Utils.formatPct(weekly.consistencyPct)}</div>
          <div class="stat-meta">${weekly.activeDays}/${weekly.totalDays} active days this week</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Monthly Consistency</div>
          <div class="stat-value">${Utils.formatPct(monthly.consistencyPct)}</div>
          <div class="stat-meta">${monthly.activeDays}/${monthly.totalDays} active days in month</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Most Consistent</div>
          <div class="stat-value" style="font-size:18px;color:var(--success);">${overall.mostConsistent ? Utils.formatPct(overall.mostConsistent.progressPct) : '0%'}</div>
          <div class="stat-meta">${overall.mostConsistent && overall.mostConsistent.studiedDays > 0 ? Utils.escapeHtml(overall.mostConsistent.categoryName) : 'No marks yet'}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Least Consistent</div>
          <div class="stat-value" style="font-size:18px;color:var(--accent);">${overall.leastConsistent ? Utils.formatPct(overall.leastConsistent.progressPct) : '0%'}</div>
          <div class="stat-meta">${overall.leastConsistent ? Utils.escapeHtml(overall.leastConsistent.categoryName) : '—'}</div>
        </div>
      </div>

      <section class="card" style="margin-bottom:20px;">
        <div class="card-header">
          <div>
            <h2 class="card-title">Category-wise Consistency &amp; Streaks</h2>
            <p class="card-subtitle">Elapsed days from ${Utils.escapeHtml(Utils.formatDisplayDate(state.trackingStartDate))} to ${Utils.escapeHtml(Utils.formatDisplayDate(today))}</p>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Studied</th>
                <th>Not Studied</th>
                <th>Total Days</th>
                <th>Consistency %</th>
                <th>Current Streak</th>
                <th>Longest Streak</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>
        </div>
      </section>

      <section class="dashboard-charts-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:0;">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Overall Category Consistency</h2>
              <p class="card-subtitle">All elapsed days (%)</p>
            </div>
          </div>
          <div class="chart-wrap chart-wrap-sm">
            <canvas id="an-overall-bar"></canvas>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Weekly Consistency</h2>
              <p class="card-subtitle">${Utils.escapeHtml(Utils.formatShortMonthDay(week.start))} – ${Utils.escapeHtml(Utils.formatShortMonthDay(today))}</p>
            </div>
          </div>
          <div class="chart-wrap chart-wrap-sm">
            <canvas id="an-weekly-bar"></canvas>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Monthly Consistency</h2>
              <p class="card-subtitle">${Utils.escapeHtml(monthLabel)}</p>
            </div>
          </div>
          <div class="chart-wrap chart-wrap-sm">
            <canvas id="an-monthly-bar"></canvas>
          </div>
        </div>
      </section>
    `;

    document.getElementById('analytics-month-select').addEventListener('change', (e) => {
      selectedMonthYM = e.target.value;
      render(container);
    });

    StudyTrack.Charts.renderBarChart('an-overall-bar', catLabels, catPcts, catColors, '%', 100);
    StudyTrack.Charts.renderBarChart('an-weekly-bar', weeklyLabels, weeklyPcts, catColors, '%', 100);
    StudyTrack.Charts.renderBarChart('an-monthly-bar', monthlyLabels, monthlyPcts, catColors, '%', 100);
  }

  StudyTrack.Analytics = {
    render
  };
})(window);

(function (global) {
  'use strict';

  const StudyTrack = (global.StudyTrack = global.StudyTrack || {});
  const Utils = StudyTrack.Utils;
  const Storage = StudyTrack.Storage;
  const Metrics = StudyTrack.Metrics;

  function exportJsonBackup() {
    const state = Storage.getState();
    const today = Utils.getTodayStr();
    const payload = {
      version: state.version,
      trackingStartDate: state.trackingStartDate,
      categories: state.categories,
      dailyLogs: state.dailyLogs,
      dailyNotes: state.dailyNotes,
      personalNotes: state.personalNotes,
      userSettings: state.userSettings
    };
    Utils.downloadFile(`studytrack-backup-${today}.json`, JSON.stringify(payload, null, 2), 'application/json');
    Utils.showToast('JSON backup exported!');
  }

  function exportDailyMatrixCsv() {
    const state = Storage.getState();
    const today = Utils.getTodayStr();
    const catNames = Storage.getCategoryNames(state);
    const elapsedDates = Metrics.getElapsedDates(state);
    const headers = ['Date', 'Day', ...catNames, 'Categories Studied', 'Daily Note'];

    const rows = elapsedDates.map((dStr, idx) => {
      const log = Storage.getDayLog(dStr);
      const count = catNames.filter((n) => log[n]).length;
      const cells = [
        dStr,
        `Day ${idx + 1}`,
        ...catNames.map((n) => (log[n] ? 'Studied' : 'Not Studied')),
        count,
        (state.dailyNotes && state.dailyNotes[dStr]) || ''
      ];
      return cells.map(Utils.toCsvCell).join(',');
    });

    const csv = [headers.map(Utils.toCsvCell).join(','), ...rows].join('\r\n');
    Utils.downloadFile(`studytrack-consistency-${today}.csv`, csv, 'text/csv;charset=utf-8');
    Utils.showToast('Daily consistency CSV exported!');
  }

  function renderBackupPage(container) {
    const state = Storage.getState();
    const overall = Metrics.getOverallStats(state);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Backup &amp; Export</h1>
          <p class="page-subtitle">Back up your date-indexed daily consistency logs or restore from a previous JSON export.</p>
        </div>
      </div>

      <div class="stats-grid stats-grid-4" style="margin-bottom:20px;">
        <div class="stat-card">
          <div class="stat-label">Tracking Start Date</div>
          <div class="stat-value" style="font-size:18px;">${Utils.escapeHtml(Utils.formatDisplayDate(state.trackingStartDate))}</div>
          <div class="stat-meta">${overall.totalDays} elapsed day${overall.totalDays === 1 ? '' : 's'}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Active Days Logged</div>
          <div class="stat-value">${overall.activeDays}</div>
          <div class="stat-meta">${overall.totalStudiedMarks} total green marks</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Daily Notes</div>
          <div class="stat-value">${Object.keys(state.dailyNotes || {}).length}</div>
          <div class="stat-meta">Saved date reflections</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Personal Notes</div>
          <div class="stat-value">${state.personalNotes.length}</div>
          <div class="stat-meta">Notes &amp; resources</div>
        </div>
      </div>

      <div class="settings-grid">
        <section class="card stack">
          <div>
            <h2 class="card-title">Export Data</h2>
            <p class="card-subtitle">Download your complete date-based JSON backup or a CSV spreadsheet of your daily consistency grid.</p>
          </div>

          <div class="topic-row">
            <div class="topic-main">
              <div class="topic-title">Full JSON Backup</div>
              <p class="topic-desc">Includes trackingStartDate, categories, date-indexed dailyLogs, dailyNotes, personalNotes, and settings.</p>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="btn-export-json">Export JSON</button>
          </div>

          <div class="topic-row">
            <div class="topic-main">
              <div class="topic-title">Daily Consistency Matrix (CSV)</div>
              <p class="topic-desc">Every elapsed day (Day 1..Day ${overall.totalDays}) with Studied / Not Studied status for all categories.</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-export-csv">Export CSV</button>
          </div>
        </section>

        <section class="card stack">
          <div>
            <h2 class="card-title">Restore from JSON Backup</h2>
            <p class="card-subtitle">Supports full StudyTrack JSON backups as well as raw date-keyed dailyLogs JSON files.</p>
          </div>

          <div class="form-field">
            <label for="import-json-file">Select Backup File (.json)</label>
            <input type="file" id="import-json-file" accept=".json,application/json">
          </div>

          <div id="import-status-box" class="text-sm text-muted">
            Importing validates the JSON structure and asks for confirmation before replacing current records.
          </div>
        </section>
      </div>
    `;

    document.getElementById('btn-export-json').addEventListener('click', exportJsonBackup);
    document.getElementById('btn-export-csv').addEventListener('click', exportDailyMatrixCsv);

    const fileInput = document.getElementById('import-json-file');
    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const statusBox = document.getElementById('import-status-box');

      try {
        const parsed = JSON.parse(await file.text());
        const check = Storage.validateBackupPayload(parsed);
        if (!check.valid) {
          statusBox.innerHTML = `<span style="color:var(--danger);font-weight:600;">Invalid backup: ${Utils.escapeHtml(check.error)}</span>`;
          Utils.showToast(check.error, 'error');
          fileInput.value = '';
          return;
        }

        const ok = await Utils.confirmDialog({
          title: 'Confirm JSON Restore',
          message: `Replace current tracking history with backup containing ${check.summary.loggedDays} logged day(s) starting ${Utils.formatDisplayDate(check.summary.startDate)}?`,
          confirmText: 'Restore Backup'
        });
        if (ok) {
          Storage.importBackup(parsed);
          Utils.showToast('Backup restored successfully!');
        }
      } catch (err) {
        statusBox.innerHTML = `<span style="color:var(--danger);font-weight:600;">Could not read file: please select a valid JSON file.</span>`;
        Utils.showToast('Invalid JSON file.', 'error');
      } finally {
        fileInput.value = '';
      }
    });
  }

  function renderSettingsPage(container) {
    const state = Storage.getState();
    const s = state.userSettings;
    const today = Utils.getTodayStr();
    const systemThemeNow = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Settings</h1>
          <p class="page-subtitle">Configure your tracking start date, display profile, theme, and data lifecycle.</p>
        </div>
      </div>

      <div class="settings-grid">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Tracking &amp; Preferences</h2>
              <p class="card-subtitle">Saved immediately to browser LocalStorage</p>
            </div>
          </div>

          <form id="settings-form" class="stack">
            <div class="form-field">
              <label for="set-display-name">Display Name</label>
              <input type="text" id="set-display-name" value="${Utils.escapeHtml(s.displayName)}" maxlength="40" required>
            </div>

            <div class="form-field">
              <label for="set-start-date">Tracking Start Date (Day 1)</label>
              <input type="date" id="set-start-date" value="${Utils.escapeHtml(state.trackingStartDate)}" max="${today}" required>
              <span class="text-sm text-muted">Day 1 starts on this date. Elapsed days up to today are used as the progress denominator.</span>
            </div>

            <div class="form-field">
              <label for="set-theme">Preferred Theme</label>
              <select id="set-theme">
                <option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>Dark (StudyTrack Default)</option>
                <option value="light" ${s.theme === 'light' ? 'selected' : ''}>Light</option>
                <option value="system" ${s.theme === 'system' ? 'selected' : ''}>System (Currently ${systemThemeNow})</option>
              </select>
            </div>

            <div class="form-field">
              <label for="set-default-view">Default Landing Page</label>
              <select id="set-default-view">
                <option value="dashboard" ${s.defaultView === 'dashboard' ? 'selected' : ''}>Dashboard</option>
                <option value="daily" ${s.defaultView === 'daily' ? 'selected' : ''}>Daily Check-In</option>
                <option value="heatmap" ${s.defaultView === 'heatmap' ? 'selected' : ''}>Activity Heatmap</option>
                <option value="analytics" ${s.defaultView === 'analytics' ? 'selected' : ''}>Analytics</option>
                <option value="notes" ${s.defaultView === 'notes' ? 'selected' : ''}>Notes</option>
              </select>
            </div>

            <div style="display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">Save Settings</button>
            </div>
          </form>
        </section>

        <section class="card stack">
          <div>
            <h2 class="card-title">Data Management</h2>
            <p class="card-subtitle">Manage JSON/CSV backups or reset your tracker cleanly.</p>
          </div>

          <div class="topic-row">
            <div class="topic-main">
              <div class="topic-title">Backup &amp; Export</div>
              <p class="topic-desc">Download JSON backup or CSV export, or restore from file.</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="set-goto-backup">Open Backup</button>
          </div>

          <div class="topic-row">
            <div class="topic-main">
              <div class="topic-title">Add Study Category</div>
              <p class="topic-desc">Create a new long-term study category or edit existing ones from the Dashboard.</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="set-add-cat">+ Add Category</button>
          </div>

          <div class="topic-row" style="border-color:rgba(224,93,93,0.35);">
            <div class="topic-main">
              <div class="topic-title" style="color:var(--danger);">Reset All Data</div>
              <p class="topic-desc">Permanently deletes all daily tracking logs, reflections, and personal notes, and resets Day 1 to today.</p>
            </div>
            <button type="button" class="btn btn-danger-outline btn-sm" id="set-reset-all">Reset Data</button>
          </div>
        </section>
      </div>
    `;

    document.getElementById('settings-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const displayName = document.getElementById('set-display-name').value.trim() || 'Learner';
      const startDate = document.getElementById('set-start-date').value;
      const theme = document.getElementById('set-theme').value;
      const defaultView = document.getElementById('set-default-view').value;

      if (!startDate || Utils.isFutureDate(startDate)) {
        Utils.showToast('Tracking Start Date cannot be in the future.', 'error');
        return;
      }

      Storage.setTrackingStartDate(startDate);
      Storage.updateSettings({ displayName, theme, defaultView });
      StudyTrack.App.applyTheme(theme);
      Utils.showToast('Settings saved!');
    });

    document.getElementById('set-goto-backup').addEventListener('click', () => {
      StudyTrack.App.navigate('backup');
    });

    document.getElementById('set-add-cat').addEventListener('click', () => {
      StudyTrack.Categories.openCategoryModal(null);
    });

    document.getElementById('set-reset-all').addEventListener('click', async () => {
      const ok = await Utils.confirmDialog({
        title: 'Reset All Data',
        message: 'This will permanently delete ALL daily logs, notes, and history from LocalStorage and reset Day 1 to today.',
        confirmText: 'Delete Everything'
      });
      if (ok) {
        Storage.resetAllData();
        Utils.showToast('All data reset.');
      }
    });
  }

  StudyTrack.Backup = {
    exportJsonBackup,
    exportDailyMatrixCsv,
    renderBackupPage,
    renderSettingsPage
  };
})(window);

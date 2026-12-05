(function (global) {
  'use strict';

  const StudyTrack = (global.StudyTrack = global.StudyTrack || {});
  const Utils = StudyTrack.Utils;
  const Storage = StudyTrack.Storage;
  const Metrics = StudyTrack.Metrics;

  let currentPage = 'dashboard';

  function applyTheme(themePref) {
    const meta = document.querySelector('meta[name="color-scheme"]');
    let resolved = themePref;
    if (themePref === 'system') {
      if (meta) meta.content = 'light dark';
      resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } else if (themePref === 'light' || themePref === 'dark') {
      if (meta) meta.content = themePref;
    } else {
      if (meta) meta.content = 'light';
      resolved = 'light';
    }
    document.documentElement.dataset.theme = resolved;
    try {
      localStorage.setItem(Storage.THEME_KEY, themePref);
    } catch (_) {
      // Ignore storage errors
    }
  }

  function updateChrome(state) {
    const nameEl = document.getElementById('sidebar-username');
    const avatarEl = document.getElementById('sidebar-avatar');
    const streakEl = document.getElementById('sidebar-streak');

    const name = state.userSettings.displayName || 'Learner';
    if (nameEl) nameEl.textContent = name;
    if (avatarEl) avatarEl.textContent = name.charAt(0).toUpperCase();

    const overall = Metrics.getOverallStats(state);
    if (streakEl) {
      streakEl.textContent = `Day ${overall.totalDays} · ${overall.overallCurrentStreak}d streak`;
    }
  }

  function renderCurrentPage() {
    const container = document.getElementById('page-container');
    if (!container) return;

    StudyTrack.Charts.destroyAll();
    const state = Storage.getState();
    updateChrome(state);

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-page') === currentPage);
    });

    switch (currentPage) {
      case 'dashboard':
        StudyTrack.Dashboard.render(container);
        break;
      case 'daily':
        StudyTrack.Daily.render(container);
        break;
      case 'heatmap':
        StudyTrack.Heatmap.render(container);
        break;
      case 'analytics':
        StudyTrack.Analytics.render(container);
        break;
      case 'notes':
        StudyTrack.Notes.render(container);
        break;
      case 'backup':
        StudyTrack.Backup.renderBackupPage(container);
        break;
      case 'settings':
        StudyTrack.Backup.renderSettingsPage(container);
        break;
      default:
        currentPage = 'dashboard';
        StudyTrack.Dashboard.render(container);
    }
  }

  function navigate(page) {
    currentPage = page || 'dashboard';
    closeMobileDrawer();
    renderCurrentPage();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openMobileDrawer() {
    const drawer = document.getElementById('sidebar-drawer');
    const openBtn = document.getElementById('drawer-open');
    const closeBtn = document.getElementById('drawer-close');
    const main = document.getElementById('main-content');
    if (!drawer) return;
    drawer.classList.add('open');
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    if (main) main.inert = true;
    if (openBtn) openBtn.setAttribute('aria-expanded', 'true');
    if (closeBtn) closeBtn.focus();
  }

  function closeMobileDrawer() {
    const drawer = document.getElementById('sidebar-drawer');
    const openBtn = document.getElementById('drawer-open');
    const main = document.getElementById('main-content');
    if (!drawer || !drawer.classList.contains('open')) return;
    drawer.classList.remove('open');
    drawer.removeAttribute('role');
    drawer.removeAttribute('aria-modal');
    if (main) main.inert = false;
    if (openBtn) {
      openBtn.setAttribute('aria-expanded', 'false');
      if (window.innerWidth <= 1024) openBtn.focus();
    }
  }

  function init() {
    const state = Storage.load();
    Utils.initDialogs();
    applyTheme(state.userSettings.theme || 'light');

    const userBtn = document.getElementById('sidebar-user-btn');
    if (userBtn) {
      userBtn.addEventListener('click', () => navigate('settings'));
    }

    const darkMq = window.matchMedia('(prefers-color-scheme: dark)');
    darkMq.addEventListener('change', () => {
      const s = Storage.getState();
      if (s.userSettings.theme === 'system') {
        applyTheme('system');
        renderCurrentPage();
      }
    });

    window.addEventListener('storage', (e) => {
      if (e.key === Storage.STORAGE_KEY || e.key === Storage.THEME_KEY) {
        const s = Storage.load();
        applyTheme(s.userSettings.theme);
        renderCurrentPage();
      }
    });

    document.querySelectorAll('.nav-item[data-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigate(btn.getAttribute('data-page'));
      });
    });

    document.addEventListener('click', (e) => {
      if (e.target.closest('.js-open-day-modal')) {
        closeMobileDrawer();
        StudyTrack.Daily.openDayModal(Utils.getTodayStr());
      } else if (e.target.closest('.js-theme-toggle')) {
        const currentResolved = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
        const nextTheme = currentResolved === 'dark' ? 'light' : 'dark';
        applyTheme(nextTheme);
        Storage.updateSettings({ theme: nextTheme });
      }
    });

    const openBtn = document.getElementById('drawer-open');
    const closeBtn = document.getElementById('drawer-close');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (openBtn) openBtn.addEventListener('click', openMobileDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeMobileDrawer);
    if (backdrop) backdrop.addEventListener('click', closeMobileDrawer);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMobileDrawer();
    });

    Storage.subscribe(() => {
      renderCurrentPage();
    });

    const validViews = ['dashboard', 'daily', 'heatmap', 'analytics', 'notes', 'backup', 'settings'];
    currentPage = validViews.includes(state.userSettings.defaultView) ? state.userSettings.defaultView : 'dashboard';
    renderCurrentPage();
  }

  StudyTrack.App = {
    init,
    navigate,
    applyTheme,
    renderCurrentPage
  };

  document.addEventListener('DOMContentLoaded', init);
})(window);

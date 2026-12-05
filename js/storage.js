(function (global) {
  'use strict';

  const StudyTrack = (global.StudyTrack = global.StudyTrack || {});
  const Utils = StudyTrack.Utils;

  const STORAGE_KEY = 'studytrack_consistency_v2';
  const THEME_KEY = 'studytrack_color_scheme';
  const STORAGE_VERSION = 3;

  const DEFAULT_CATEGORIES = [
    {
      name: 'Java with DSA',
      shortName: 'Java with DSA',
      icon: 'code',
      color: '#D65A79',
      description: 'Data structures, algorithms, and Java problem-solving fluency.'
    },
    {
      name: 'Java with Backend Development',
      shortName: 'Java Backend',
      icon: 'server',
      color: '#22A861',
      description: 'Spring Boot, APIs, persistence, security, and backend architecture.'
    },
    {
      name: 'System Design',
      shortName: 'System Design',
      icon: 'layers',
      color: '#E07A96',
      description: 'Distributed systems, scalability, caching, and architecture patterns.'
    },
    {
      name: 'Core Subjects',
      shortName: 'Core Subjects',
      icon: 'cpu',
      color: '#C76D8A',
      description: 'Operating Systems, Computer Networks, OOPs, and Concurrency.'
    },
    {
      name: 'Database',
      shortName: 'Database',
      icon: 'database',
      color: '#34A874',
      description: 'SQL, indexing, query tuning, ACID transactions, and data modeling.'
    },
    {
      name: 'Daily Coding Practice',
      shortName: 'Daily Coding',
      icon: 'terminal',
      color: '#B84B6B',
      description: 'Daily hands-on coding problems and pattern drills.'
    }
  ];

  function createEmptyState(startDate, keepSettings, keepCategories) {
    const today = Utils.getTodayStr();
    const validStart = startDate && startDate <= today ? startDate : today;
    const cats = Array.isArray(keepCategories) && keepCategories.length > 0
      ? keepCategories.map((c) => ({ ...c }))
      : DEFAULT_CATEGORIES.map((c) => ({ ...c }));

    return {
      version: STORAGE_VERSION,
      trackingStartDate: validStart,
      categories: cats,
      dailyLogs: {},
      dailyNotes: {},
      personalNotes: [],
      userSettings: keepSettings || {
        displayName: 'Learner',
        theme: 'light',
        defaultView: 'dashboard'
      }
    };
  }

  let state = null;
  const listeners = new Set();

  function notify() {
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch (err) {
        console.error('Subscriber error:', err);
      }
    });
  }

  function getCategories(targetState) {
    const s = targetState || getState();
    return Array.isArray(s.categories) && s.categories.length > 0 ? s.categories : DEFAULT_CATEGORIES;
  }

  function getCategoryNames(targetState) {
    return getCategories(targetState).map((c) => c.name);
  }

  function getCategoryMeta(name, targetState) {
    const cats = getCategories(targetState);
    return cats.find((c) => c.name === name) || {
      name,
      shortName: name,
      icon: 'code',
      color: '#E5B83F',
      description: ''
    };
  }

  function emptyDayEntry(targetState) {
    const obj = {};
    getCategoryNames(targetState).forEach((name) => {
      obj[name] = false;
    });
    return obj;
  }

  function normalizeDayEntry(rawEntry, categoryNames) {
    const clean = {};
    categoryNames.forEach((catName) => {
      clean[catName] = Boolean(rawEntry && typeof rawEntry === 'object' && rawEntry[catName] === true);
    });
    return clean;
  }

  function normalizeState(raw) {
    const today = Utils.getTodayStr();
    const empty = createEmptyState(today);
    if (!raw || typeof raw !== 'object') return empty;

    // Support bare date-map JSON import: { "2026-12-05": { "Java with DSA": true, ... } }
    if (!raw.dailyLogs && Object.keys(raw).some((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))) {
      const catNamesSet = new Set(DEFAULT_CATEGORIES.map((c) => c.name));
      Object.keys(raw).forEach((d) => {
        if (raw[d] && typeof raw[d] === 'object') {
          Object.keys(raw[d]).forEach((k) => catNamesSet.add(k));
        }
      });
      const cats = Array.from(catNamesSet).map((name) => {
        const def = DEFAULT_CATEGORIES.find((c) => c.name === name);
        return def ? { ...def } : { name, shortName: name, icon: 'code', color: '#E5B83F', description: '' };
      });
      const catNames = cats.map((c) => c.name);
      const normalizedLogs = {};
      const validDates = Object.keys(raw)
        .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && Utils.parseLocalDate(k) && k <= today)
        .sort();
      validDates.forEach((d) => {
        normalizedLogs[d] = normalizeDayEntry(raw[d], catNames);
      });
      return {
        ...empty,
        categories: cats,
        trackingStartDate: validDates[0] || today,
        dailyLogs: normalizedLogs
      };
    }

    const cats = Array.isArray(raw.categories) && raw.categories.length > 0
      ? raw.categories
          .filter((c) => c && typeof c.name === 'string' && c.name.trim())
          .map((c) => ({
            name: c.name.trim(),
            shortName: (c.shortName || c.name).trim(),
            icon: c.icon || 'code',
            color: c.color || '#E5B83F',
            description: (c.description || '').trim()
          }))
      : DEFAULT_CATEGORIES.map((c) => ({ ...c }));

    const catNames = cats.map((c) => c.name);

    const mergedSettings = {
      ...empty.userSettings,
      ...(raw.userSettings && typeof raw.userSettings === 'object' ? raw.userSettings : {})
    };
    if (!['dark', 'light', 'system'].includes(mergedSettings.theme)) {
      mergedSettings.theme = 'dark';
    }

    let startDate = typeof raw.trackingStartDate === 'string' && Utils.parseLocalDate(raw.trackingStartDate)
      ? raw.trackingStartDate
      : today;
    if (startDate > today) startDate = today;

    const cleanLogs = {};
    if (raw.dailyLogs && typeof raw.dailyLogs === 'object') {
      Object.keys(raw.dailyLogs).forEach((dStr) => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(dStr) && Utils.parseLocalDate(dStr) && dStr <= today) {
          cleanLogs[dStr] = normalizeDayEntry(raw.dailyLogs[dStr], catNames);
        }
      });
    }

    const cleanDailyNotes = {};
    if (raw.dailyNotes && typeof raw.dailyNotes === 'object') {
      Object.keys(raw.dailyNotes).forEach((dStr) => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(dStr) && typeof raw.dailyNotes[dStr] === 'string') {
          const txt = raw.dailyNotes[dStr].trim();
          if (txt) cleanDailyNotes[dStr] = txt;
        }
      });
    }

    return {
      version: STORAGE_VERSION,
      trackingStartDate: startDate,
      categories: cats,
      dailyLogs: cleanLogs,
      dailyNotes: cleanDailyNotes,
      personalNotes: Array.isArray(raw.personalNotes) ? raw.personalNotes : [],
      userSettings: mergedSettings
    };
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      localStorage.setItem(THEME_KEY, state.userSettings.theme);
    } catch (err) {
      console.error('LocalStorage write failed:', err);
      Utils.showToast('Unable to save changes to browser storage.', 'error');
    }
    notify();
  }

  function load() {
    try {
      const rawStr = localStorage.getItem(STORAGE_KEY);
      if (!rawStr) {
        state = createEmptyState(Utils.getTodayStr());
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        localStorage.setItem(THEME_KEY, state.userSettings.theme);
      } else {
        const parsed = JSON.parse(rawStr);
        // If leftover sample-mode data from an earlier build exists, reset cleanly to zero dummy data
        if (parsed && parsed.isDemoMode === true) {
          state = createEmptyState(Utils.getTodayStr(), parsed.userSettings);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } else {
          state = normalizeState(parsed);
        }
      }
    } catch (err) {
      console.warn('Corrupted StudyTrack storage recovered:', err);
      state = createEmptyState(Utils.getTodayStr());
    }
    return state;
  }

  function getState() {
    if (!state) load();
    return state;
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getDayLog(dateStr) {
    const s = getState();
    return normalizeDayEntry(s.dailyLogs[dateStr], getCategoryNames(s));
  }

  function toggleDayCategory(dateStr, categoryName) {
    if (!dateStr || Utils.isFutureDate(dateStr)) return false;
    const s = getState();
    const names = getCategoryNames(s);
    if (!names.includes(categoryName)) return false;

    const current = normalizeDayEntry(s.dailyLogs[dateStr], names);
    const nextVal = !current[categoryName];
    current[categoryName] = nextVal;
    s.dailyLogs[dateStr] = current;
    persist();
    return nextVal;
  }

  function setDayCategory(dateStr, categoryName, studied) {
    if (!dateStr || Utils.isFutureDate(dateStr)) return;
    const s = getState();
    const names = getCategoryNames(s);
    if (!names.includes(categoryName)) return;

    const current = normalizeDayEntry(s.dailyLogs[dateStr], names);
    current[categoryName] = Boolean(studied);
    s.dailyLogs[dateStr] = current;
    persist();
  }

  function saveDayEntry(dateStr, boolMap, noteText, extendStartDate) {
    const today = Utils.getTodayStr();
    if (!dateStr || !Utils.parseLocalDate(dateStr) || dateStr > today) return false;

    const s = getState();
    const names = getCategoryNames(s);
    s.dailyLogs[dateStr] = normalizeDayEntry(boolMap, names);

    if (extendStartDate && dateStr < s.trackingStartDate) {
      s.trackingStartDate = dateStr;
    }

    const cleanNote = (noteText || '').trim();
    if (cleanNote) {
      s.dailyNotes[dateStr] = cleanNote;
    } else {
      delete s.dailyNotes[dateStr];
    }

    persist();
    return true;
  }

  function setDailyNote(dateStr, text) {
    const s = getState();
    const clean = (text || '').trim();
    if (clean) {
      s.dailyNotes[dateStr] = clean;
    } else {
      delete s.dailyNotes[dateStr];
    }
    persist();
  }

  function setTrackingStartDate(dateStr) {
    const today = Utils.getTodayStr();
    if (!Utils.parseLocalDate(dateStr) || dateStr > today) return false;
    const s = getState();
    s.trackingStartDate = dateStr;
    persist();
    return true;
  }

  // Dynamic Categories CRUD
  function addCategory(payload) {
    const s = getState();
    const name = payload.name.trim();
    if (!name) return { ok: false, error: 'Category name is required.' };
    if (s.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, error: 'A category with this name already exists.' };
    }
    const cat = {
      name,
      shortName: name,
      icon: payload.icon || 'code',
      color: payload.color || '#E5B83F',
      description: (payload.description || '').trim()
    };
    s.categories.push(cat);
    Object.keys(s.dailyLogs).forEach((dStr) => {
      if (s.dailyLogs[dStr]) s.dailyLogs[dStr][name] = false;
    });
    persist();
    return { ok: true, category: cat };
  }

  function updateCategory(originalName, payload) {
    const s = getState();
    const idx = s.categories.findIndex((c) => c.name === originalName);
    if (idx === -1) return { ok: false, error: 'Category not found.' };

    const nextName = payload.name.trim();
    if (!nextName) return { ok: false, error: 'Category name is required.' };
    if (
      nextName.toLowerCase() !== originalName.toLowerCase() &&
      s.categories.some((c) => c.name.toLowerCase() === nextName.toLowerCase())
    ) {
      return { ok: false, error: 'Another category already uses that name.' };
    }

    s.categories[idx] = {
      name: nextName,
      shortName: nextName,
      icon: payload.icon || s.categories[idx].icon,
      color: payload.color || s.categories[idx].color,
      description: (payload.description || '').trim()
    };

    if (nextName !== originalName) {
      Object.keys(s.dailyLogs).forEach((dStr) => {
        const entry = s.dailyLogs[dStr];
        if (entry && Object.prototype.hasOwnProperty.call(entry, originalName)) {
          entry[nextName] = Boolean(entry[originalName]);
          delete entry[originalName];
        }
      });
      s.personalNotes.forEach((n) => {
        if (n.categoryName === originalName) n.categoryName = nextName;
      });
    }

    persist();
    return { ok: true, category: s.categories[idx] };
  }

  function deleteCategory(name) {
    const s = getState();
    if (s.categories.length <= 1) {
      return { ok: false, error: 'At least one study category must remain.' };
    }
    s.categories = s.categories.filter((c) => c.name !== name);
    Object.keys(s.dailyLogs).forEach((dStr) => {
      if (s.dailyLogs[dStr]) delete s.dailyLogs[dStr][name];
    });
    persist();
    return { ok: true };
  }

  // Personal Notes CRUD
  function addNote(payload) {
    const s = getState();
    const today = Utils.getTodayStr();
    const note = {
      id: Utils.generateId('not'),
      title: payload.title.trim(),
      categoryName: payload.categoryName || 'General',
      url: Utils.sanitizeUrl(payload.url),
      content: payload.content.trim(),
      updatedAt: today
    };
    s.personalNotes.unshift(note);
    persist();
    return note;
  }

  function updateNote(id, payload) {
    const s = getState();
    const idx = s.personalNotes.findIndex((n) => n.id === id);
    if (idx === -1) return null;
    s.personalNotes[idx] = {
      ...s.personalNotes[idx],
      title: payload.title.trim(),
      categoryName: payload.categoryName || 'General',
      url: Utils.sanitizeUrl(payload.url),
      content: payload.content.trim(),
      updatedAt: Utils.getTodayStr()
    };
    persist();
    return s.personalNotes[idx];
  }

  function deleteNote(id) {
    const s = getState();
    s.personalNotes = s.personalNotes.filter((n) => n.id !== id);
    persist();
  }

  function updateSettings(partial) {
    const s = getState();
    s.userSettings = {
      ...s.userSettings,
      ...partial
    };
    persist();
  }

  function resetAllData() {
    const s = getState();
    state = createEmptyState(Utils.getTodayStr(), { ...s.userSettings }, DEFAULT_CATEGORIES);
    persist();
  }

  function validateBackupPayload(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { valid: false, error: 'Backup file must contain a JSON object.' };
    }

    const isBareDateMap =
      !data.dailyLogs && Object.keys(data).some((k) => /^\d{4}-\d{2}-\d{2}$/.test(k));

    if (!isBareDateMap && (!data.dailyLogs || typeof data.dailyLogs !== 'object')) {
      return { valid: false, error: 'Invalid backup: missing "dailyLogs" date-map object.' };
    }

    const rawLogs = isBareDateMap ? data : data.dailyLogs;
    const dateKeys = Object.keys(rawLogs).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k));

    if (isBareDateMap && dateKeys.length === 0) {
      return { valid: false, error: 'No valid YYYY-MM-DD entries found in backup.' };
    }

    return {
      valid: true,
      summary: {
        loggedDays: dateKeys.length,
        startDate: data.trackingStartDate || dateKeys.sort()[0] || Utils.getTodayStr(),
        notes: Array.isArray(data.personalNotes) ? data.personalNotes.length : 0
      }
    };
  }

  function importBackup(data) {
    const check = validateBackupPayload(data);
    if (!check.valid) return check;
    state = normalizeState(data);
    persist();
    return { valid: true };
  }

  StudyTrack.Storage = {
    STORAGE_KEY,
    THEME_KEY,
    STORAGE_VERSION,
    DEFAULT_CATEGORIES,
    load,
    getState,
    subscribe,
    getCategories,
    getCategoryNames,
    getCategoryMeta,
    emptyDayEntry,
    getDayLog,
    toggleDayCategory,
    setDayCategory,
    saveDayEntry,
    setDailyNote,
    setTrackingStartDate,
    addCategory,
    updateCategory,
    deleteCategory,
    addNote,
    updateNote,
    deleteNote,
    updateSettings,
    resetAllData,
    validateBackupPayload,
    importBackup
  };
})(window);

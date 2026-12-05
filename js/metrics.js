(function (global) {
  'use strict';

  const StudyTrack = (global.StudyTrack = global.StudyTrack || {});
  const Utils = StudyTrack.Utils;
  const Storage = StudyTrack.Storage;

  function getElapsedDates(state) {
    const today = Utils.getTodayStr();
    const start = state.trackingStartDate && state.trackingStartDate <= today
      ? state.trackingStartDate
      : today;
    return Utils.getDateRange(start, today);
  }

  function getDayNumber(state, dateStr) {
    const start = state.trackingStartDate || Utils.getTodayStr();
    return Utils.diffDays(start, dateStr) + 1;
  }

  function isStudiedOn(state, dateStr, categoryName) {
    const entry = state.dailyLogs && state.dailyLogs[dateStr];
    return Boolean(entry && entry[categoryName] === true);
  }

  function getStudiedCategoriesForDate(state, dateStr) {
    const entry = state.dailyLogs && state.dailyLogs[dateStr];
    if (!entry) return [];
    return Storage.getCategoryNames(state).filter((name) => entry[name] === true);
  }

  function getCategoryStats(state, categoryName, elapsedDates) {
    const dates = elapsedDates || getElapsedDates(state);
    const totalDays = dates.length;
    let studiedDays = 0;
    let longestStreak = 0;
    let runningStreak = 0;

    for (let i = 0; i < totalDays; i++) {
      if (isStudiedOn(state, dates[i], categoryName)) {
        studiedDays += 1;
        runningStreak += 1;
        if (runningStreak > longestStreak) longestStreak = runningStreak;
      } else {
        runningStreak = 0;
      }
    }

    let currentStreak = 0;
    if (totalDays > 0) {
      const lastIdx = totalDays - 1;
      let cursorIdx = isStudiedOn(state, dates[lastIdx], categoryName) ? lastIdx : lastIdx - 1;
      while (cursorIdx >= 0 && isStudiedOn(state, dates[cursorIdx], categoryName)) {
        currentStreak += 1;
        cursorIdx -= 1;
      }
    }

    const notStudiedDays = totalDays - studiedDays;
    const progressPct = totalDays > 0 ? Number(((studiedDays / totalDays) * 100).toFixed(2)) : 0;

    return {
      categoryName,
      totalDays,
      studiedDays,
      notStudiedDays,
      progressPct,
      currentStreak,
      longestStreak
    };
  }

  function getRangeConsistency(state, startStr, endStr) {
    const today = Utils.getTodayStr();
    const catNames = Storage.getCategoryNames(state);
    const effectiveStart = startStr < state.trackingStartDate ? state.trackingStartDate : startStr;
    const effectiveEnd = endStr > today ? today : endStr;
    const dates = Utils.getDateRange(effectiveStart, effectiveEnd);
    const totalDays = dates.length;

    if (totalDays === 0) {
      return {
        totalDays: 0,
        activeDays: 0,
        totalMarks: 0,
        consistencyPct: 0,
        byCategory: catNames.map((name) => ({ name, studied: 0, pct: 0 }))
      };
    }

    let activeDays = 0;
    let totalMarks = 0;
    const counts = {};
    catNames.forEach((n) => {
      counts[n] = 0;
    });

    dates.forEach((dStr) => {
      const studiedCats = getStudiedCategoriesForDate(state, dStr);
      if (studiedCats.length > 0) activeDays += 1;
      totalMarks += studiedCats.length;
      studiedCats.forEach((n) => {
        counts[n] += 1;
      });
    });

    const possibleMarks = totalDays * catNames.length;
    const consistencyPct = possibleMarks > 0 ? Number(((totalMarks / possibleMarks) * 100).toFixed(2)) : 0;

    return {
      totalDays,
      activeDays,
      totalMarks,
      consistencyPct,
      byCategory: catNames.map((name) => ({
        name,
        studied: counts[name],
        pct: Number(((counts[name] / totalDays) * 100).toFixed(2))
      }))
    };
  }

  function getOverallStats(state) {
    const elapsedDates = getElapsedDates(state);
    const totalDays = elapsedDates.length;
    const today = Utils.getTodayStr();
    const catNames = Storage.getCategoryNames(state);

    const categoryStats = catNames.map((name) =>
      getCategoryStats(state, name, elapsedDates)
    );

    let activeDays = 0;
    let totalStudiedMarks = 0;
    let overallCurrentStreak = 0;
    let overallLongestStreak = 0;
    let run = 0;

    elapsedDates.forEach((dStr) => {
      const count = getStudiedCategoriesForDate(state, dStr).length;
      if (count > 0) {
        activeDays += 1;
        totalStudiedMarks += count;
        run += 1;
        if (run > overallLongestStreak) overallLongestStreak = run;
      } else {
        run = 0;
      }
    });

    if (totalDays > 0) {
      const lastIdx = totalDays - 1;
      const todayActive = getStudiedCategoriesForDate(state, elapsedDates[lastIdx]).length > 0;
      let cursorIdx = todayActive ? lastIdx : lastIdx - 1;
      while (cursorIdx >= 0 && getStudiedCategoriesForDate(state, elapsedDates[cursorIdx]).length > 0) {
        overallCurrentStreak += 1;
        cursorIdx -= 1;
      }
    }

    const totalPossibleMarks = totalDays * catNames.length;
    const overallConsistencyPct =
      totalPossibleMarks > 0 ? Number(((totalStudiedMarks / totalPossibleMarks) * 100).toFixed(2)) : 0;
    const activeDayRatePct =
      totalDays > 0 ? Number(((activeDays / totalDays) * 100).toFixed(2)) : 0;

    const todayStudiedCount = getStudiedCategoriesForDate(state, today).length;

    const sortedByPct = [...categoryStats].sort((a, b) => b.progressPct - a.progressPct);
    const mostConsistent = sortedByPct[0] || null;
    const leastConsistent = sortedByPct[sortedByPct.length - 1] || null;

    return {
      elapsedDates,
      totalDays,
      totalCategories: catNames.length,
      activeDays,
      totalStudiedMarks,
      totalPossibleMarks,
      overallConsistencyPct,
      activeDayRatePct,
      todayStudiedCount,
      overallCurrentStreak,
      overallLongestStreak,
      categoryStats,
      mostConsistent,
      leastConsistent
    };
  }

  StudyTrack.Metrics = {
    getElapsedDates,
    getDayNumber,
    isStudiedOn,
    getStudiedCategoriesForDate,
    getCategoryStats,
    getRangeConsistency,
    getOverallStats
  };
})(window);

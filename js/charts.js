(function (global) {
  'use strict';

  const StudyTrack = (global.StudyTrack = global.StudyTrack || {});

  const chartInstances = {};

  function destroyChart(key) {
    if (chartInstances[key]) {
      chartInstances[key].destroy();
      delete chartInstances[key];
    }
  }

  function destroyAll() {
    Object.keys(chartInstances).forEach(destroyChart);
  }

  function getThemeColors() {
    const cs = getComputedStyle(document.documentElement);
    return {
      text: cs.getPropertyValue('--text-secondary').trim() || '#A0A0A8',
      textPrimary: cs.getPropertyValue('--text-primary').trim() || '#F5F5F5',
      grid: cs.getPropertyValue('--border-subtle').trim() || '#24242A',
      accent: cs.getPropertyValue('--accent').trim() || '#E5B83F',
      cardBg: cs.getPropertyValue('--card-bg').trim() || '#19191E',
      success: cs.getPropertyValue('--success').trim() || '#4CAF80'
    };
  }

  function ensureChartAvailable(canvas) {
    if (typeof global.Chart === 'undefined') {
      const parent = canvas.parentElement;
      if (parent && !parent.querySelector('.chart-offline-msg')) {
        const msg = document.createElement('div');
        msg.className = 'chart-offline-msg empty-state';
        msg.style.padding = '24px';
        msg.innerHTML = '<p>Chart library unavailable offline. All tracking stats and grids remain live.</p>';
        canvas.style.display = 'none';
        parent.appendChild(msg);
      }
      return false;
    }
    return true;
  }

  function renderLineChart(canvasId, labels, values, unitLabel, maxVal) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !ensureChartAvailable(canvas)) return;
    destroyChart(canvasId);

    const colors = getThemeColors();
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 230);
    gradient.addColorStop(0, 'rgba(255, 183, 197, 0.45)');
    gradient.addColorStop(1, 'rgba(255, 183, 197, 0.0)');

    chartInstances[canvasId] = new global.Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: unitLabel || 'Categories',
            data: values,
            borderColor: colors.accent,
            backgroundColor: gradient,
            borderWidth: 2.5,
            pointBackgroundColor: colors.accent,
            pointBorderColor: colors.cardBg,
            pointBorderWidth: 2,
            pointRadius: labels.length > 22 ? 2 : 4,
            pointHoverRadius: 6,
            fill: true,
            tension: 0.28
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#111114',
            titleColor: '#F5F5F5',
            bodyColor: '#E5B83F',
            borderColor: '#303036',
            borderWidth: 1,
            padding: 10,
            callbacks: {
              label: (item) => ` ${item.raw} ${unitLabel || 'categories'}`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: colors.text, maxRotation: 0, autoSkip: true, maxTicksLimit: 12 }
          },
          y: {
            beginAtZero: true,
            suggestedMax: maxVal || 6,
            grid: { color: colors.grid },
            ticks: {
              color: colors.text,
              stepSize: maxVal === 6 ? 1 : undefined
            }
          }
        }
      }
    });
  }

  function renderBarChart(canvasId, labels, values, barColors, unitSuffix, maxVal) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !ensureChartAvailable(canvas)) return;
    destroyChart(canvasId);

    const colors = getThemeColors();

    chartInstances[canvasId] = new global.Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: barColors || colors.accent,
            borderRadius: 6,
            maxBarThickness: 40
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#111114',
            titleColor: '#F5F5F5',
            bodyColor: '#E5B83F',
            borderColor: '#303036',
            borderWidth: 1,
            callbacks: {
              label: (item) => ` ${item.raw}${unitSuffix || ''}`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: colors.text }
          },
          y: {
            beginAtZero: true,
            suggestedMax: maxVal,
            grid: { color: colors.grid },
            ticks: {
              color: colors.text,
              callback: (v) => `${v}${unitSuffix || ''}`
            }
          }
        }
      }
    });
  }

  StudyTrack.Charts = {
    destroyChart,
    destroyAll,
    renderLineChart,
    renderBarChart
  };
})(window);

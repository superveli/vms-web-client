/**
 * charts.js – Chart.js wrappers with consistent dark-theme defaults
 */
'use strict';

const Charts = (() => {
  /* ---- Theme defaults ---- */
  const GRID_COLOR  = 'rgba(42,53,80,0.6)';
  const TEXT_COLOR  = '#7a8099';
  const FONT_FAMILY = "'Inter','Segoe UI',system-ui,sans-serif";

  const PALETTE = [
    '#0d6efd', '#00d4aa', '#ffc107', '#dc3545',
    '#17a2b8', '#6f42c1', '#fd7e14', '#28a745',
  ];

  // Register global Chart.js defaults once
  if (window.Chart) {
    Chart.defaults.color          = TEXT_COLOR;
    Chart.defaults.font.family    = FONT_FAMILY;
    Chart.defaults.font.size      = 12;
    Chart.defaults.plugins.legend.labels.boxWidth = 12;
    Chart.defaults.plugins.legend.labels.padding  = 16;
    Chart.defaults.plugins.tooltip.backgroundColor = '#1b2132';
    Chart.defaults.plugins.tooltip.borderColor      = '#2a3550';
    Chart.defaults.plugins.tooltip.borderWidth      = 1;
    Chart.defaults.plugins.tooltip.titleColor       = '#e8eaf0';
    Chart.defaults.plugins.tooltip.bodyColor        = '#7a8099';
    Chart.defaults.plugins.tooltip.padding          = 10;
    Chart.defaults.plugins.tooltip.cornerRadius     = 6;
  }

  const _scaleDefaults = () => ({
    grid:  { color: GRID_COLOR, drawBorder: false },
    ticks: { color: TEXT_COLOR, padding: 6 },
  });

  /* ---- Destroy helper ---- */
  function destroy(canvasId) {
    const existing = Chart.getChart(canvasId);
    if (existing) existing.destroy();
  }

  /* ---- Line chart ---- */
  function createLine(canvasId, { labels, datasets, title, yLabel, tension = 0.35, fill = false }) {
    destroy(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    const styledDatasets = datasets.map((ds, i) => ({
      borderWidth: 2,
      pointRadius: 3,
      pointHoverRadius: 5,
      tension,
      fill,
      borderColor:           PALETTE[i % PALETTE.length],
      backgroundColor:       fill ? hexToRgba(PALETTE[i % PALETTE.length], 0.12) : 'transparent',
      pointBackgroundColor:  PALETTE[i % PALETTE.length],
      ...ds,
    }));

    return new Chart(ctx, {
      type: 'line',
      data: { labels, datasets: styledDatasets },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          title: title ? { display: true, text: title, color: TEXT_COLOR, font: { size: 13, weight: '600' }, padding: { bottom: 12 } } : { display: false },
          legend: { display: datasets.length > 1 },
        },
        scales: {
          x: { ..._scaleDefaults() },
          y: {
            ..._scaleDefaults(),
            title: yLabel ? { display: true, text: yLabel, color: TEXT_COLOR } : { display: false },
            beginAtZero: true,
          },
        },
      },
    });
  }

  /* ---- Bar chart ---- */
  function createBar(canvasId, { labels, datasets, title, yLabel, horizontal = false, stacked = false }) {
    destroy(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    const styledDatasets = datasets.map((ds, i) => ({
      borderWidth: 0,
      borderRadius: 4,
      backgroundColor: PALETTE[i % PALETTE.length],
      hoverBackgroundColor: hexToRgba(PALETTE[i % PALETTE.length], 0.8),
      ...ds,
    }));

    return new Chart(ctx, {
      type: 'bar',
      data: { labels, datasets: styledDatasets },
      options: {
        indexAxis: horizontal ? 'y' : 'x',
        responsive: true,
        maintainAspectRatio: true,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          title: title ? { display: true, text: title, color: TEXT_COLOR, font: { size: 13, weight: '600' }, padding: { bottom: 12 } } : { display: false },
          legend: { display: datasets.length > 1 },
        },
        scales: {
          x: { ..._scaleDefaults(), stacked },
          y: {
            ..._scaleDefaults(),
            stacked,
            beginAtZero: true,
            title: yLabel ? { display: true, text: yLabel, color: TEXT_COLOR } : { display: false },
          },
        },
      },
    });
  }

  /* ---- Area chart (line with fill) ---- */
  function createArea(canvasId, opts) {
    return createLine(canvasId, { ...opts, fill: true, tension: 0.4 });
  }

  /* ---- Doughnut / pie ---- */
  function createDoughnut(canvasId, { labels, values, title, cutout = '65%' }) {
    destroy(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    return new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: PALETTE.slice(0, values.length),
          borderWidth: 2,
          borderColor: '#131822',
          hoverBorderColor: '#131822',
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        cutout,
        plugins: {
          title: title ? { display: true, text: title, color: TEXT_COLOR, font: { size: 13, weight: '600' } } : { display: false },
          legend: { position: 'right' },
        },
      },
    });
  }

  /* ---- Radar ---- */
  function createRadar(canvasId, { labels, datasets, title }) {
    destroy(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    const styledDatasets = datasets.map((ds, i) => ({
      borderWidth: 2,
      borderColor: PALETTE[i % PALETTE.length],
      backgroundColor: hexToRgba(PALETTE[i % PALETTE.length], 0.15),
      pointBackgroundColor: PALETTE[i % PALETTE.length],
      ...ds,
    }));

    return new Chart(ctx, {
      type: 'radar',
      data: { labels, datasets: styledDatasets },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
          title: title ? { display: true, text: title, color: TEXT_COLOR, font: { size: 13, weight: '600' } } : { display: false },
        },
        scales: {
          r: {
            grid:       { color: GRID_COLOR },
            ticks:      { color: TEXT_COLOR, backdropColor: 'transparent' },
            pointLabels: { color: TEXT_COLOR, font: { size: 11 } },
          },
        },
      },
    });
  }

  /* ---- Update chart data ---- */
  function updateData(chartInstance, labels, datasets) {
    if (!chartInstance) return;
    chartInstance.data.labels = labels;
    datasets.forEach((ds, i) => {
      if (chartInstance.data.datasets[i]) {
        chartInstance.data.datasets[i].data = ds.data;
        if (ds.label) chartInstance.data.datasets[i].label = ds.label;
      }
    });
    chartInstance.update('active');
  }

  /* ---- Helper ---- */
  function hexToRgba(hex, alpha) {
    const r = parseInt(hex.slice(1,3), 16);
    const g = parseInt(hex.slice(3,5), 16);
    const b = parseInt(hex.slice(5,7), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  return { createLine, createBar, createArea, createDoughnut, createRadar, updateData, PALETTE, hexToRgba, destroy };
})();

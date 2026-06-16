/**
 * analytics.js – Analytics page logic (analytics.html)
 * Manages tabs: Line Counts, Occupancy, Motion Histogram, Heat Map
 */
'use strict';

const Analytics = (() => {
  /* ---- State ---- */
  let _state = {
    tab:       'line-counts',
    cameraId:  null,
    dateFrom:  null,
    dateTo:    null,
  };

  let _charts = {};

  /* ---- Init ---- */
  async function init() {
    _readUrlParams();
    _initTabs();
    _initFilters();
    await _loadCameraSelector();
    _activateTab(_state.tab);
  }

  /* ---- URL params ---- */
  function _readUrlParams() {
    const params = new URLSearchParams(location.search);
    if (params.get('tab'))    _state.tab      = params.get('tab');
    if (params.get('cam'))    _state.cameraId = params.get('cam');
    if (params.get('from'))   _state.dateFrom = params.get('from');
    if (params.get('to'))     _state.dateTo   = params.get('to');
  }

  /* ---- Tab switching ---- */
  function _initTabs() {
    $('.analytics-tab').on('click', function () {
      const tab = $(this).data('tab');
      _activateTab(tab);
      _pushUrlState({ tab });
    });
  }

  function _activateTab(tab) {
    _state.tab = tab;
    $('.analytics-tab').removeClass('active');
    $(`.analytics-tab[data-tab="${tab}"]`).addClass('active');
    $('.analytics-panel').removeClass('active');
    $(`#panel-${tab}`).addClass('active');

    const loaders = {
      'line-counts':  _loadLineCounts,
      'occupancy':    _loadOccupancy,
      'motion':       _loadMotion,
      'heatmap':      _loadHeatmap,
    };
    if (loaders[tab]) loaders[tab]();
  }

  /* ---- Camera dropdown ---- */
  async function _loadCameraSelector() {
    try {
      const cameras = await api.getCameras();
      const $sel = $('#camera-select');
      $sel.empty().append('<option value="">All Cameras</option>');
      cameras.forEach(c => {
        $sel.append(`<option value="${c.id}" ${_state.cameraId === c.id ? 'selected' : ''}>${c.name}</option>`);
      });
    } catch (e) {
      console.warn('[Analytics] camera list failed', e);
    }
  }

  /* ---- Filters ---- */
  function _initFilters() {
    $('#camera-select').on('change', function () {
      _state.cameraId = $(this).val() || null;
      _activateTab(_state.tab);
    });

    $('#date-from').on('change', function () {
      _state.dateFrom = $(this).val() || null;
      _activateTab(_state.tab);
    });

    $('#date-to').on('change', function () {
      _state.dateTo = $(this).val() || null;
      _activateTab(_state.tab);
    });

    $('#btn-refresh').on('click', () => _activateTab(_state.tab));
    $('#btn-export').on('click', _exportData);
  }

  /* ====================================================
   * LINE COUNTS
   * ==================================================== */
  async function _loadLineCounts() {
    const $panel = $('#panel-line-counts');
    App.showLoading($panel[0]);

    try {
      const data = await api.getLineCounts({ cameraId: _state.cameraId || undefined });
      _renderLineSummary(data.summary);
      _renderLineChart(data);
      _renderLineList(data.lines, data.records);
    } catch (err) {
      App.renderError('#line-counts-chart-wrap', 'Could not load line count data.');
      console.error('[Analytics:LineCounts]', err);
    } finally {
      App.hideLoading($panel[0]);
    }
  }

  function _renderLineSummary(s) {
    $('#lc-today-in').text(App.formatNumber(s.todayIn));
    $('#lc-today-out').text(App.formatNumber(s.todayOut));
    $('#lc-week-in').text(App.formatNumber(s.weekIn));
    $('#lc-week-out').text(App.formatNumber(s.weekOut));
    $('#lc-peak-hour').text(s.peakHour);
    $('#lc-peak-count').text(s.peakCount);
  }

  function _renderLineChart(data) {
    const records = data.records;
    if (!records?.length) { App.renderEmpty('#line-counts-chart-wrap'); return; }

    // Group by hour (for line-01 only for the default view)
    const line01 = records.filter(r => r.lineId === 'line-01');
    const labels  = line01.map(r => App.isoToHour(r.timestamp));
    const inData  = line01.map(r => r.in);
    const outData = line01.map(r => r.out);

    _charts.lineCounts = Charts.createLine('chart-line-counts', {
      labels,
      datasets: [
        { label: 'IN',  data: inData  },
        { label: 'OUT', data: outData },
      ],
      fill: true,
    });
  }

  function _renderLineList(lines, records) {
    const $list = $('#line-list');
    if (!$list.length) return;
    $list.empty();

    const colors = ['#0d6efd', '#00d4aa', '#ffc107', '#dc3545'];

    lines.forEach((line, i) => {
      const lineRecords = records.filter(r => r.lineId === line.id);
      const totalIn  = lineRecords.reduce((a, r) => a + (r.in  || r.totalIn  || 0), 0);
      const totalOut = lineRecords.reduce((a, r) => a + (r.out || r.totalOut || 0), 0);
      const color    = colors[i % colors.length];

      $list.append(`
        <div class="line-item" data-line-id="${line.id}">
          <div class="line-item-indicator" style="background:${color}"></div>
          <div class="line-item-info">
            <div class="line-item-name">${line.name}</div>
            <div class="line-item-meta">${line.type} · ${_cameraName(line.cameraId)}</div>
          </div>
          <div class="line-item-counts">
            <div class="line-count-in">
              <span class="line-count-label">IN</span>
              <span class="line-count-value">${App.formatNumber(totalIn)}</span>
            </div>
            <div class="line-count-out">
              <span class="line-count-label">OUT</span>
              <span class="line-count-value">${App.formatNumber(totalOut)}</span>
            </div>
          </div>
        </div>
      `);
    });

    $list.on('click', '.line-item', function () {
      $list.find('.line-item').removeClass('selected');
      $(this).addClass('selected');
    });
  }

  /* ====================================================
   * OCCUPANCY
   * ==================================================== */
  async function _loadOccupancy() {
    const $panel = $('#panel-occupancy');
    App.showLoading($panel[0]);

    try {
      const data = await api.getOccupancyData();
      _renderZoneCards(data);
      _renderOccupancyChart(data);
      _renderOccupancyTable(data);
    } catch (err) {
      App.renderError('#occupancy-chart-wrap', 'Could not load occupancy data.');
      console.error('[Analytics:Occupancy]', err);
    } finally {
      App.hideLoading($panel[0]);
    }
  }

  function _renderZoneCards(data) {
    const $grid = $('#occupancy-zone-grid');
    if (!$grid.length) return;
    $grid.empty();

    data.zones.forEach(zone => {
      const current  = data.current.find(c => c.zoneId === zone.id) || { count: 0 };
      const peak     = data.peaks.find(p => p.zoneId === zone.id)   || { peakCount: 0 };
      const pct      = Math.round((current.count / zone.capacity) * 100);
      const barClass = pct > 90 ? 'danger' : pct > 70 ? 'warning' : 'success';
      const cardClass = pct > 90 ? 'at-capacity' : pct > 80 ? 'near-capacity' : '';

      $grid.append(`
        <div class="zone-card ${cardClass}">
          <div class="zone-name">${zone.name}</div>
          <div class="zone-occupancy-row">
            <div class="zone-current">${current.count}</div>
            <div class="zone-capacity">/ ${zone.capacity}</div>
            <div class="zone-pct text-${barClass}">${pct}%</div>
          </div>
          <div class="progress mb-2">
            <div class="progress-bar ${barClass}" style="width:${pct}%"></div>
          </div>
          <div class="text-xs text-muted">Peak today: <strong>${peak.peakCount}</strong></div>
          ${pct > 80 ? `<div class="zone-status-badge"><span class="badge badge-${barClass}">${pct > 90 ? 'Full' : 'Near Full'}</span></div>` : ''}
        </div>
      `);
    });
  }

  function _renderOccupancyChart(data) {
    const hourly = data.historical.hourly;
    const labels = hourly.map(h => App.isoToHour(h.timestamp));
    const values = hourly.map(h => h.count);
    const cap    = data.zones[0]?.capacity || 200;

    _charts.occupancy = Charts.createArea('chart-occupancy', {
      labels,
      datasets: [
        { label: 'Occupancy', data: values },
        {
          label: 'Capacity',
          data: Array(labels.length).fill(cap),
          borderDash: [6, 4],
          fill: false,
          tension: 0,
        },
      ],
      yLabel: 'People',
    });
  }

  function _renderOccupancyTable(data) {
    const $tbody = $('#occupancy-table-body');
    if (!$tbody.length) return;
    $tbody.empty();

    data.zones.forEach(zone => {
      const cur  = data.current.find(c => c.zoneId === zone.id) || { count: 0, timestamp: '' };
      const peak = data.peaks.find(p => p.zoneId === zone.id)   || { peakCount: 0, peakTime: '' };
      const pct  = Math.round((cur.count / zone.capacity) * 100);
      const cls  = pct > 90 ? 'danger' : pct > 70 ? 'warning' : 'success';

      $tbody.append(`
        <tr>
          <td class="font-medium">${zone.name}</td>
          <td>${zone.capacity}</td>
          <td><span class="text-${cls} font-bold">${cur.count}</span></td>
          <td>
            <div class="flex items-center gap-2">
              <div class="progress" style="width:80px">
                <div class="progress-bar ${cls}" style="width:${pct}%"></div>
              </div>
              <span class="text-xs text-${cls}">${pct}%</span>
            </div>
          </td>
          <td>${peak.peakCount}</td>
          <td class="text-muted text-xs">${peak.peakTime ? App.formatTime(peak.peakTime) : '–'}</td>
        </tr>
      `);
    });
  }

  /* ====================================================
   * MOTION HISTOGRAM
   * ==================================================== */
  async function _loadMotion() {
    const $panel = $('#panel-motion');
    App.showLoading($panel[0]);

    try {
      const data = await api.getMotionHistogram({ cameraId: _state.cameraId || undefined });
      _renderMotionSummary(data.summary);
      _renderMotionChart(data);
      _renderMotionEvents(data.events);
    } catch (err) {
      App.renderError('#motion-chart-wrap', 'Could not load motion data.');
      console.error('[Analytics:Motion]', err);
    } finally {
      App.hideLoading($panel[0]);
    }
  }

  function _renderMotionSummary(s) {
    $('#motion-total-events').text(App.formatNumber(s.totalEvents));
    $('#motion-peak-hour').text(s.peakHour);
    $('#motion-avg-intensity').text(Math.round(s.avgIntensity * 100) + '%');
    $('#motion-quiet-hour').text(s.quietestHour);
  }

  function _renderMotionChart(data) {
    const { labels, values } = data.histogram;

    // Color bars by intensity relative to max
    const max = Math.max(...values) || 1;
    const bgColors = values.map(v => {
      const t = v / max;
      const r = Math.round(13  + t * (220 - 13));
      const g = Math.round(110 + t * (0   - 110));
      const b = Math.round(253 + t * (0   - 253));
      return `rgba(${r},${g},${b},0.8)`;
    });

    _charts.motion = Charts.createBar('chart-motion', {
      labels: labels.map(l => l + ':00'),
      datasets: [{
        label: 'Motion Events',
        data: values,
        backgroundColor: bgColors,
        borderRadius: 3,
      }],
      yLabel: 'Events',
    });
  }

  function _renderMotionEvents(events) {
    const $list = $('#motion-event-list');
    if (!$list.length) return;
    $list.empty();

    if (!events.length) { App.renderEmpty('#motion-event-list', 'No events in selected range'); return; }

    events.forEach(ev => {
      const pct = Math.round(ev.intensity * 100);
      $list.append(`
        <div class="motion-event-item">
          <span class="text-muted text-xs" style="min-width:68px">${App.formatTime(ev.timestamp)}</span>
          <div class="motion-intensity-bar">
            <div class="motion-intensity-fill" style="width:${pct}%"></div>
          </div>
          <span class="text-xs font-medium" style="min-width:34px;text-align:right">${pct}%</span>
          <span class="text-xs text-muted">${ev.duration}s</span>
        </div>
      `);
    });
  }

  /* ====================================================
   * HEAT MAP
   * ==================================================== */
  async function _loadHeatmap() {
    const $panel = $('#panel-heatmap');
    App.showLoading($panel[0]);

    try {
      const data = await api.getHeatmapData({ cameraId: _state.cameraId || undefined });
      _renderCameraList(data.cameras, data.camera);
      _initHeatmapCanvas(data.camera);
      _renderHeatmapControls(data);
    } catch (err) {
      App.renderError('#heatmap-canvas-container', 'Could not load heatmap data.');
      console.error('[Analytics:Heatmap]', err);
    } finally {
      App.hideLoading($panel[0]);
    }
  }

  function _initHeatmapCanvas(cameraData) {
    const container = document.getElementById('heatmap-canvas-container');
    if (!container) return;

    const W = container.clientWidth  || 640;
    const H = Math.round(W * 9 / 16) || 360;

    const bgCanvas  = document.getElementById('heatmap-bg');
    const ovCanvas  = document.getElementById('heatmap-overlay');
    bgCanvas.width  = ovCanvas.width  = W;
    bgCanvas.height = ovCanvas.height = H;

    HeatmapRenderer.init('heatmap-overlay', 'heatmap-bg');
    HeatmapRenderer.load(cameraData);
  }

  function _renderCameraList(cameras, active) {
    const $list = $('#heatmap-camera-list');
    if (!$list.length) return;
    $list.empty();

    cameras.forEach(cam => {
      const isActive = cam.id === active.id;
      $list.append(`
        <div class="camera-selector-item ${isActive ? 'active' : ''}" data-cam-id="${cam.id}">
          <span class="camera-dot online"></span>
          <span>${cam.name}</span>
          ${isActive ? '<span class="badge badge-primary" style="margin-left:auto">Active</span>' : ''}
        </div>
      `);
    });

    $list.on('click', '.camera-selector-item', async function () {
      const camId = $(this).data('cam-id');
      $list.find('.camera-selector-item').removeClass('active');
      $(this).addClass('active');

      try {
        App.showLoading('#heatmap-canvas-container');
        const data = await api.getHeatmapData({ cameraId: camId });
        _initHeatmapCanvas(data.camera);
      } finally {
        App.hideLoading('#heatmap-canvas-container');
      }
    });
  }

  function _renderHeatmapControls(data) {
    // Time range selector
    const $tr = $('#heatmap-time-range');
    $tr.empty();
    data.timeRanges.forEach((r, i) => {
      $tr.append(`<option value="${i}" ${i === 2 ? 'selected' : ''}>${r}</option>`);
    });

    // Color scale selector
    const $cs = $('#heatmap-color-scale');
    $cs.empty();
    data.colorScales.forEach(s => {
      $cs.append(`<option value="${s}">${s}</option>`);
    });

    $cs.on('change', function () { HeatmapRenderer.setScale($(this).val()); });

    // Opacity slider
    const $slider = $('#heatmap-opacity');
    const $val    = $('#heatmap-opacity-val');
    $slider.on('input', function () {
      const v = parseFloat($(this).val());
      $val.text(Math.round(v * 100) + '%');
      HeatmapRenderer.setOpacity(v);
    });
    $slider.val(0.75);
    $val.text('75%');
  }

  /* ---- Helpers ---- */
  function _cameraName(id) {
    const map = { 'cam-01': 'Entrance A', 'cam-02': 'Exit B', 'cam-03': 'Gate C', 'cam-04': 'Corridor D' };
    return map[id] || id;
  }

  function _pushUrlState(extra) {
    const params = new URLSearchParams(location.search);
    Object.entries(extra).forEach(([k, v]) => params.set(k, v));
    history.replaceState(null, '', '?' + params.toString());
  }

  return { init };
})();

$(document).ready(() => Analytics.init());

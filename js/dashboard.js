/**
 * dashboard.js – Main dashboard page logic (index.html)
 */
'use strict';

const Dashboard = (() => {
  let _lineCounts  = null;
  let _occupancy   = null;
  let _motion      = null;
  let _chartWeekly = null;
  let _chartOccup  = null;
  let _chartMotion = null;

  /* ---- Bootstrap ---- */
  async function init() {
    _renderCameraGrid();
    await _loadAll();
    _startAutoRefresh();
  }

  /* ---- Load all data in parallel ---- */
  async function _loadAll() {
    App.showLoading('#dashboard-content');
    try {
      [_lineCounts, _occupancy, _motion] = await Promise.all([
        api.getLineCounts(),
        api.getOccupancyData(),
        api.getMotionHistogram(),
      ]);
      _renderKPIs();
      _renderWeeklyChart();
      _renderOccupancyChart();
      _renderMotionMini();
      _renderAlerts();
      _renderCameraStatuses();
    } catch (err) {
      App.renderError('#dashboard-content', 'Failed to load dashboard data.');
      console.error('[Dashboard]', err);
    } finally {
      App.hideLoading('#dashboard-content');
    }
  }

  /* ---- KPI stat cards ---- */
  function _renderKPIs() {
    if (!_lineCounts) return;
    const s = _lineCounts.summary;

    $('#stat-today-in').text(App.formatNumber(s.todayIn));
    $('#stat-today-out').text(App.formatNumber(s.todayOut));
    $('#stat-week-in').text(App.formatNumber(s.weekIn));
    $('#stat-peak-hour').text(s.peakHour);
    $('#stat-peak-count').text(s.peakCount);

    // Occupancy KPIs
    if (_occupancy) {
      const totalCap = _occupancy.zones.reduce((a, z) => a + z.capacity, 0);
      const totalCur = _occupancy.current.reduce((a, c) => a + c.count, 0);
      $('#stat-total-occupancy').text(totalCur);
      $('#stat-total-capacity').text(totalCap);
      const pct = Math.round((totalCur / totalCap) * 100);
      $('#stat-occupancy-pct').text(pct + '%');
      $('#occupancy-progress').css('width', pct + '%').attr('class',
        'progress-bar ' + (pct > 90 ? 'danger' : pct > 70 ? 'warning' : 'success')
      );
    }
  }

  /* ---- Weekly line-count chart ---- */
  function _renderWeeklyChart() {
    if (!_lineCounts) return;
    const daily  = _lineCounts.records;
    const labels = daily.map(d => App.formatDate(d.date));
    const inData  = daily.map(d => d.totalIn);
    const outData = daily.map(d => d.totalOut);

    _chartWeekly = Charts.createBar('chart-weekly-counts', {
      labels,
      datasets: [
        { label: 'IN',  data: inData  },
        { label: 'OUT', data: outData },
      ],
      stacked: false,
    });
  }

  /* ---- Occupancy chart ---- */
  function _renderOccupancyChart() {
    if (!_occupancy) return;
    const hourly = _occupancy.historical.hourly;
    const labels = hourly.map(h => App.isoToHour(h.timestamp));
    const values = hourly.map(h => h.count);
    const cap    = _occupancy.zones[0]?.capacity || 200;

    _chartOccup = Charts.createArea('chart-occupancy-trend', {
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
    });
  }

  /* ---- Mini motion bar chart ---- */
  function _renderMotionMini() {
    if (!_motion) return;
    const { labels, values } = _motion.histogram;

    _chartMotion = Charts.createBar('chart-motion-mini', {
      labels,
      datasets: [{ label: 'Motion Events', data: values }],
    });
  }

  /* ---- Alert banners ---- */
  function _renderAlerts() {
    if (!_occupancy?.alerts?.length) return;
    const alert = _occupancy.alerts[0];
    const $banner = $('#alert-banner');
    if ($banner.length) {
      $banner.find('.alert-text').text(
        `⚠ ${alert.message} — ${alert.current}% of capacity`
      );
      $banner.addClass('show warning');
    }
  }

  /* ---- Camera status footer ---- */
  function _renderCameraStatuses() {
    if (!_lineCounts) return;
    const cameras = _lineCounts.cameras;
    const $list = $('#camera-status-list');
    if (!$list.length) return;

    $list.empty();
    cameras.forEach((cam, i) => {
      const status = i < cameras.length - 1 ? 'online' : 'warning';
      $list.append(`
        <div class="sidebar-camera-status">
          <span class="camera-dot ${status}"></span>
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${cam.name}</span>
          <span class="text-muted text-xs">${cam.location}</span>
        </div>
      `);
    });
  }

  /* ---- Camera grid ---- */
  function _renderCameraGrid() {
    const $grid = $('#camera-grid');
    if (!$grid.length) return;

    const cameras = [
      { id: 'cam-01', name: 'Entrance A', location: 'Main Lobby',   status: 'online',  count: 87 },
      { id: 'cam-02', name: 'Exit B',     location: 'Parking Lot',  status: 'online',  count: 42 },
      { id: 'cam-03', name: 'Gate C',     location: 'Side Entrance', status: 'online',  count: 31 },
      { id: 'cam-04', name: 'Corridor D', location: 'Floor 2',      status: 'warning', count: 18 },
    ];

    cameras.forEach(cam => {
      const dotClass = cam.status === 'online' ? 'online' : 'warning';
      const tile = `
        <div class="camera-tile" data-cam="${cam.id}">
          <div class="camera-tile-feed">
            <div class="camera-tile-feed-placeholder">
              <span class="icon">📷</span>
              <span>${cam.name}</span>
            </div>
            <div class="camera-tile-status">
              <span class="camera-dot ${dotClass}"></span>
              ${cam.status.toUpperCase()}
            </div>
            <div class="camera-tile-overlay-data">
              <div class="text-xs text-muted">Occupancy</div>
              <div class="font-bold">${cam.count}</div>
            </div>
          </div>
          <div class="camera-tile-info">
            <div>
              <div class="camera-tile-name">${cam.name}</div>
              <div class="camera-tile-location">${cam.location}</div>
            </div>
            <span class="badge badge-${cam.status === 'online' ? 'success' : 'warning'}">${cam.status}</span>
          </div>
        </div>
      `;
      $grid.append(tile);
    });

    $grid.on('click', '.camera-tile', function () {
      const camId = $(this).data('cam');
      window.location.href = `analytics.html?cam=${camId}&tab=heatmap`;
    });
  }

  /* ---- Auto-refresh every 60 s ---- */
  function _startAutoRefresh() {
    setInterval(() => {
      _loadAll();
      App.showToast('Dashboard data refreshed', 'info', 2000);
    }, 60_000);
  }

  return { init };
})();

$(document).ready(() => Dashboard.init());

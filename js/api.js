/**
 * api.js – AnalyticsAPI service
 * Wraps all data fetching against mock JSON files.
 * In production, swap BASE_URL and the fetch paths to real endpoints.
 */
'use strict';

class AnalyticsAPI {
  constructor(baseUrl = './mock-data') {
    this.baseUrl = baseUrl;
    // Simulated network latency range (ms)
    this._minDelay = 200;
    this._maxDelay = 600;
  }

  /* ---- internal helpers ---- */

  _delay() {
    const ms = this._minDelay + Math.random() * (this._maxDelay - this._minDelay);
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async _fetch(path) {
    await this._delay();
    const url = `${this.baseUrl}/${path}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
    return res.json();
  }

  /* ---- public API ---- */

  /**
   * Returns line crossing counts for all configured lines/cameras.
   * @param {Object} [params]
   * @param {string} [params.cameraId]  – filter by camera id
   * @param {string} [params.dateFrom]  – ISO date string
   * @param {string} [params.dateTo]    – ISO date string
   * @param {'hourly'|'daily'} [params.granularity='hourly']
   * @returns {Promise<Object>}
   */
  async getLineCounts(params = {}) {
    const data = await this._fetch('line-counts.json');
    let { cameras, lines, data: payload } = data;

    if (params.cameraId) {
      lines = lines.filter(l => l.cameraId === params.cameraId);
      const lineIds = new Set(lines.map(l => l.id));
      payload = {
        ...payload,
        hourly: payload.hourly.filter(r => lineIds.has(r.lineId)),
        daily:  payload.daily.filter(r => lineIds.has(r.lineId)),
      };
    }

    const granularity = params.granularity || 'hourly';
    return { cameras, lines, records: payload[granularity], summary: payload.summary };
  }

  /**
   * Returns occupancy data for all zones.
   * @param {Object} [params]
   * @param {string} [params.zoneId] – filter by zone id
   * @returns {Promise<Object>}
   */
  async getOccupancyData(params = {}) {
    const data = await this._fetch('occupancy.json');
    let { zones, current, historical, peaks, alerts } = data;

    if (params.zoneId) {
      zones     = zones.filter(z => z.id === params.zoneId);
      current   = current.filter(c => c.zoneId === params.zoneId);
      peaks     = peaks.filter(p => p.zoneId === params.zoneId);
      alerts    = alerts.filter(a => a.zoneId === params.zoneId);
      historical = {
        hourly: historical.hourly.filter(h => h.zoneId === params.zoneId)
      };
    }

    return { zones, current, historical, peaks, alerts };
  }

  /**
   * Returns motion histogram data.
   * @param {Object} [params]
   * @param {string} [params.cameraId] – specific camera; defaults to first
   * @returns {Promise<Object>}
   */
  async getMotionHistogram(params = {}) {
    const data = await this._fetch('motion.json');
    const { cameras, histogram, events, summary } = data;

    const cameraId = params.cameraId || cameras[0].id;
    const cameraData = histogram[cameraId] || histogram[cameras[0].id];
    const cameraEvents = events.filter(e => e.cameraId === cameraId);

    return { cameras, cameraId, histogram: cameraData, events: cameraEvents, summary };
  }

  /**
   * Returns heatmap point data for a given camera.
   * @param {Object} [params]
   * @param {string} [params.cameraId] – defaults to first camera
   * @returns {Promise<Object>}
   */
  async getHeatmapData(params = {}) {
    const data = await this._fetch('heatmap.json');
    const { cameras, timeRanges, colorScales } = data;

    const cameraId  = params.cameraId || cameras[0].id;
    const camera    = cameras.find(c => c.id === cameraId) || cameras[0];

    return { cameras, camera, timeRanges, colorScales };
  }

  /**
   * Returns the list of available cameras (merged from line-counts data).
   */
  async getCameras() {
    const data = await this._fetch('line-counts.json');
    return data.cameras;
  }
}

// Singleton instance available globally
window.api = new AnalyticsAPI();

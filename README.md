# VisionGuard – Cloud Video Management Dashboard

A production-quality analytics dashboard for surveillance/security camera systems built with **vanilla JavaScript, jQuery, HTML5, and CSS3** — no frontend framework required.

---

## Features

| Module | Description |
|---|---|
| **Line Counts** | People/vehicle crossing counts per configured line, hourly & daily trends |
| **Occupancy Analytics** | Per-zone current count, capacity bars, peak indicators, historical trend chart |
| **Motion Histogram** | Per-camera 24-hour motion activity bar chart with event intensity list |
| **Heat Map** | Canvas-rendered heatmap overlay with opacity control, color-scale selector, hover tooltip |

---

## Project Structure

```
video-management-dashboard/
├── index.html            # Main dashboard (KPIs, camera grid, mini charts)
├── analytics.html        # Full analytics page (tabbed views)
├── css/
│   ├── main.css          # Global reset, variables, typography, utilities
│   ├── dashboard.css     # Sidebar, topbar, layout, stat cards, camera tiles
│   └── analytics.css     # Tab styles, zone cards, heatmap, motion list
├── js/
│   ├── api.js            # AnalyticsAPI class (mock fetch with simulated delay)
│   ├── app.js            # Bootstrap, clock, toast notifications, helpers
│   ├── charts.js         # Chart.js wrappers (line, bar, area, doughnut, radar)
│   ├── heatmap.js        # Canvas heatmap renderer with color scales & hover
│   ├── dashboard.js      # index.html page logic
│   └── analytics.js      # analytics.html page logic (all 4 panels)
├── mock-data/
│   ├── line-counts.json  # Hourly & daily crossing counts, camera/line metadata
│   ├── occupancy.json    # Zone occupancy, historical, peaks, alerts
│   ├── motion.json       # Per-camera 24h histogram + event list
│   └── heatmap.json      # Per-camera heatmap point data (x, y, intensity)
├── assets/
│   ├── images/
│   └── icons/
└── README.md
```

---

## Quick Start

### Option 1 — Open directly (Chrome / Edge)

Some browsers block `fetch()` from `file://` URLs. If charts don't load, use Option 2.

### Option 2 — Python local server (recommended)

```bash
# Python 3
cd video-management-dashboard
python -m http.server 8080
```

Then open **http://localhost:8080** in your browser.

### Option 3 — Node.js (npx)

```bash
cd video-management-dashboard
npx serve .
```

### Option 4 — VS Code Live Server

Install the **Live Server** extension, right-click `index.html` → **Open with Live Server**.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Markup | HTML5 |
| Styles | CSS3 (custom properties, grid, flexbox) |
| Interactivity | Vanilla ES6+ JavaScript + jQuery 3.7 |
| Charts | Chart.js 4.4 |
| Heatmap | Canvas API (custom renderer) |
| Data | Fetch API → local mock JSON |

---

## Architecture

### `AnalyticsAPI` (js/api.js)

```js
const api = new AnalyticsAPI('./mock-data');

api.getLineCounts({ cameraId, dateFrom, dateTo, granularity })
api.getOccupancyData({ zoneId })
api.getMotionHistogram({ cameraId })
api.getHeatmapData({ cameraId })
api.getCameras()
```

Swap `baseUrl` to a real REST API to go live — no other changes needed.

### `Charts` (js/charts.js)

Thin wrappers around Chart.js with a consistent dark theme applied globally:

```js
Charts.createLine(canvasId, { labels, datasets, fill, tension })
Charts.createBar(canvasId, { labels, datasets, stacked, horizontal })
Charts.createArea(canvasId, opts)   // line + fill:true
Charts.createDoughnut(canvasId, { labels, values })
Charts.updateData(chartInstance, labels, datasets)
Charts.destroy(canvasId)
```

### `HeatmapRenderer` (js/heatmap.js)

Canvas-based renderer supporting:
- Three color scales: **Heat**, **Blue-Red**, **Grayscale**
- Variable opacity (0–100%)
- Hover tooltip showing intensity %
- Radial gradient blending for smooth density display

```js
HeatmapRenderer.init(overlayCanvasId, bgCanvasId)
HeatmapRenderer.load(cameraData)
HeatmapRenderer.setOpacity(0.75)
HeatmapRenderer.setScale('Heat')
```

---

## Mock Data Format

### line-counts.json

```json
{
  "cameras": [{ "id": "cam-01", "name": "Entrance A", "location": "Main Lobby" }],
  "lines":   [{ "id": "line-01", "cameraId": "cam-01", "name": "Line 1", "type": "people" }],
  "data": {
    "hourly": [{ "timestamp": "...", "lineId": "line-01", "in": 87, "out": 22 }],
    "daily":  [{ "date": "2026-06-16", "lineId": "line-01", "totalIn": 627, "totalOut": 599 }],
    "summary": { "todayIn": 627, "peakHour": "08:00", "peakCount": 87 }
  }
}
```

---

## Example Screenshots

*(Run the project locally to see the live dashboard)*

| Page | Description |
|---|---|
| `index.html` | KPI cards, weekly bar chart, occupancy area chart, motion mini-chart, camera tile grid |
| `analytics.html#line-counts` | Hourly IN/OUT line chart + per-line crossing summary |
| `analytics.html#occupancy` | Zone capacity cards with progress bars + trend chart + table |
| `analytics.html#motion` | Color-graduated 24-hour histogram + event intensity list |
| `analytics.html#heatmap` | Canvas heatmap with opacity slider, color-scale picker, camera switcher |

---

## Extending

- **Real API**: change `AnalyticsAPI.baseUrl` and update `_fetch()` path construction.
- **More cameras**: add entries to each `mock-data/*.json` camera/line arrays.
- **Authentication**: wrap `AnalyticsAPI._fetch()` with an `Authorization` header.
- **WebSocket live updates**: call `Charts.updateData()` / `HeatmapRenderer.load()` on socket message.

---

## Browser Support

Chrome 90+, Edge 90+, Firefox 88+, Safari 14+

---

## License

MIT

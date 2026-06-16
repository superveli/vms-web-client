/**
 * heatmap.js – Canvas-based heatmap renderer
 */
'use strict';

const HeatmapRenderer = (() => {
  /* ---- Color scales ---- */
  const COLOR_SCALES = {
    'Heat': [
      { stop: 0.0,  r: 0,   g: 0,   b: 255, a: 0   },
      { stop: 0.25, r: 0,   g: 0,   b: 255, a: 100 },
      { stop: 0.5,  r: 0,   g: 255, b: 0,   a: 160 },
      { stop: 0.75, r: 255, g: 165, b: 0,   a: 200 },
      { stop: 1.0,  r: 255, g: 0,   b: 0,   a: 240 },
    ],
    'Blue-Red': [
      { stop: 0.0,  r: 0,   g: 0,   b: 200, a: 0   },
      { stop: 0.5,  r: 180, g: 180, b: 180, a: 140 },
      { stop: 1.0,  r: 220, g: 0,   b: 0,   a: 220 },
    ],
    'Grayscale': [
      { stop: 0.0,  r: 255, g: 255, b: 255, a: 0   },
      { stop: 0.5,  r: 128, g: 128, b: 128, a: 140 },
      { stop: 1.0,  r: 0,   g: 0,   b: 0,   a: 220 },
    ],
  };

  let _canvas    = null;
  let _ctx       = null;
  let _bgCanvas  = null;
  let _bgCtx     = null;
  let _points    = [];
  let _opacity   = 0.75;
  let _scale     = 'Heat';
  let _radius    = 60;
  let _hovering  = null;

  /* ---- Init ---- */
  function init(overlayCanvasId, bgCanvasId) {
    _canvas   = document.getElementById(overlayCanvasId);
    _bgCanvas = document.getElementById(bgCanvasId);
    if (!_canvas) return;

    _ctx   = _canvas.getContext('2d');
    _bgCtx = _bgCanvas ? _bgCanvas.getContext('2d') : null;

    _canvas.addEventListener('mousemove', _onMouseMove);
    _canvas.addEventListener('mouseleave', _onMouseLeave);
  }

  /* ---- Load camera data and render ---- */
  function load(cameraData, opts = {}) {
    _points = cameraData.points || [];
    _radius = opts.radius || 60;
    _drawBackground(cameraData);
    render();
  }

  /* ---- Render the heatmap overlay ---- */
  function render() {
    if (!_canvas || !_ctx) return;

    const W = _canvas.width;
    const H = _canvas.height;

    _ctx.clearRect(0, 0, W, H);

    if (!_points.length) return;

    // Build off-screen intensity buffer
    const offscreen = document.createElement('canvas');
    offscreen.width  = W;
    offscreen.height = H;
    const oCtx = offscreen.getContext('2d');

    _points.forEach(pt => {
      // Scale point coordinates to canvas dimensions
      // Points in JSON are stored for 640×360 reference space
      const x = (pt.x / 640) * W;
      const y = (pt.y / 360) * H;
      const r = (_radius / 640) * W;
      const intensity = Math.min(1, Math.max(0, pt.intensity));

      const grad = oCtx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0,   `rgba(255,255,255,${intensity})`);
      grad.addColorStop(0.5, `rgba(255,255,255,${intensity * 0.5})`);
      grad.addColorStop(1,   'rgba(255,255,255,0)');

      oCtx.globalCompositeOperation = 'lighter';
      oCtx.fillStyle = grad;
      oCtx.beginPath();
      oCtx.arc(x, y, r, 0, Math.PI * 2);
      oCtx.fill();
    });

    // Clamp to [0,1]
    const imageData = oCtx.getImageData(0, 0, W, H);
    const data = imageData.data;

    // Map intensity to color using selected scale
    const scale = COLOR_SCALES[_scale] || COLOR_SCALES['Heat'];

    for (let i = 0; i < data.length; i += 4) {
      // Intensity is stored in the R channel after 'lighter' blending, clamped
      const intensity = Math.min(1, data[i] / 255);

      if (intensity === 0) {
        data[i+3] = 0;
        continue;
      }

      const c = _interpolateColor(scale, intensity);
      data[i]   = c.r;
      data[i+1] = c.g;
      data[i+2] = c.b;
      data[i+3] = Math.round(c.a * _opacity);
    }

    _ctx.putImageData(imageData, 0, 0);

    // Draw hover tooltip
    if (_hovering) {
      _drawHoverInfo(_hovering);
    }
  }

  /* ---- Background placeholder grid ---- */
  function _drawBackground(cameraData) {
    if (!_bgCtx || !_bgCanvas) return;
    const W = _bgCanvas.width;
    const H = _bgCanvas.height;
    _bgCtx.clearRect(0, 0, W, H);

    // Dark background
    _bgCtx.fillStyle = '#0d1117';
    _bgCtx.fillRect(0, 0, W, H);

    // Grid lines
    _bgCtx.strokeStyle = 'rgba(42,53,80,0.4)';
    _bgCtx.lineWidth = 1;
    const cols = 8, rows = 5;
    for (let c = 1; c < cols; c++) {
      const x = (c / cols) * W;
      _bgCtx.beginPath(); _bgCtx.moveTo(x, 0); _bgCtx.lineTo(x, H); _bgCtx.stroke();
    }
    for (let r = 1; r < rows; r++) {
      const y = (r / rows) * H;
      _bgCtx.beginPath(); _bgCtx.moveTo(0, y); _bgCtx.lineTo(W, y); _bgCtx.stroke();
    }

    // Camera name watermark
    _bgCtx.fillStyle = 'rgba(120,130,160,0.15)';
    _bgCtx.font = `bold ${Math.round(W * 0.06)}px Inter,system-ui,sans-serif`;
    _bgCtx.textAlign = 'center';
    _bgCtx.textBaseline = 'middle';
    _bgCtx.fillText(cameraData.name || 'Camera', W / 2, H / 2);

    // Timestamp
    _bgCtx.fillStyle = 'rgba(120,130,160,0.5)';
    _bgCtx.font = `${Math.round(W * 0.018)}px Inter,system-ui,sans-serif`;
    _bgCtx.textAlign = 'left';
    _bgCtx.textBaseline = 'bottom';
    _bgCtx.fillText(new Date().toLocaleString(), 8, H - 6);
  }

  /* ---- Mouse interactions ---- */
  function _onMouseMove(e) {
    if (!_canvas) return;
    const rect = _canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const W  = _canvas.width;
    const H  = _canvas.height;

    // Find nearest point
    let nearest = null, nearestDist = Infinity;
    _points.forEach(pt => {
      const px = (pt.x / 640) * W;
      const py = (pt.y / 360) * H;
      const r  = (_radius / 640) * W;
      const d  = Math.hypot(mx - px, my - py);
      if (d < r && d < nearestDist) { nearest = pt; nearestDist = d; }
    });

    _hovering = nearest ? { ...nearest, mx, my } : null;
    render();
  }

  function _onMouseLeave() {
    _hovering = null;
    render();
  }

  function _drawHoverInfo(info) {
    if (!_ctx || !_canvas) return;
    const W = _canvas.width;
    const H = _canvas.height;

    const text = `Intensity: ${Math.round(info.intensity * 100)}%`;
    const padding = 8;
    _ctx.font = '12px Inter,system-ui,sans-serif';
    const tw = _ctx.measureText(text).width;
    const bw = tw + padding * 2;
    const bh = 28;

    let bx = info.mx + 14;
    let by = info.my - bh / 2;
    if (bx + bw > W) bx = info.mx - bw - 14;
    if (by < 0) by = 4;
    if (by + bh > H) by = H - bh - 4;

    _ctx.fillStyle   = 'rgba(27,33,50,0.92)';
    _ctx.strokeStyle = 'rgba(42,53,80,0.9)';
    _ctx.lineWidth   = 1;
    _roundRect(_ctx, bx, by, bw, bh, 4);
    _ctx.fill();
    _ctx.stroke();

    _ctx.fillStyle   = '#e8eaf0';
    _ctx.textBaseline = 'middle';
    _ctx.textAlign   = 'left';
    _ctx.fillText(text, bx + padding, by + bh / 2);
  }

  function _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /* ---- Color interpolation ---- */
  function _interpolateColor(scale, t) {
    let lo = scale[0], hi = scale[scale.length - 1];
    for (let i = 0; i < scale.length - 1; i++) {
      if (t >= scale[i].stop && t <= scale[i+1].stop) { lo = scale[i]; hi = scale[i+1]; break; }
    }
    const range = hi.stop - lo.stop || 1;
    const f = (t - lo.stop) / range;
    return {
      r: Math.round(lo.r + f * (hi.r - lo.r)),
      g: Math.round(lo.g + f * (hi.g - lo.g)),
      b: Math.round(lo.b + f * (hi.b - lo.b)),
      a: (lo.a + f * (hi.a - lo.a)) / 255,
    };
  }

  /* ---- Public setters ---- */
  function setOpacity(v)  { _opacity = Math.min(1, Math.max(0, v)); render(); }
  function setScale(name) { _scale   = COLOR_SCALES[name] ? name : 'Heat'; render(); }
  function setRadius(r)   { _radius  = r; render(); }

  /* ---- Resize handling ---- */
  function resize(w, h) {
    if (!_canvas) return;
    _canvas.width  = w;
    _canvas.height = h;
    if (_bgCanvas) { _bgCanvas.width = w; _bgCanvas.height = h; }
    render();
  }

  return { init, load, render, setOpacity, setScale, setRadius, resize };
})();

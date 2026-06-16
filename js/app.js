/**
 * app.js – Application bootstrap, shared UI utilities
 */
'use strict';

const App = (() => {
  /* ---- Clock ---- */
  function startClock() {
    const el = document.getElementById('topbar-clock');
    if (!el) return;
    const tick = () => {
      const now = new Date();
      el.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    };
    tick();
    setInterval(tick, 1000);
  }

  /* ---- Mobile sidebar toggle ---- */
  function initSidebar() {
    const toggle = document.getElementById('sidebar-toggle');
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    if (!toggle || !sidebar) return;

    const open = () => {
      sidebar.classList.add('open');
      if (overlay) overlay.classList.add('show');
    };
    const close = () => {
      sidebar.classList.remove('open');
      if (overlay) overlay.classList.remove('show');
    };

    toggle.addEventListener('click', () => sidebar.classList.contains('open') ? close() : open());
    if (overlay) overlay.addEventListener('click', close);
  }

  /* ---- Active nav link ---- */
  function highlightNav() {
    const page = location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav-item[data-page]').forEach(el => {
      el.classList.toggle('active', el.dataset.page === page);
    });
  }

  /* ---- Alert banner ---- */
  function initAlerts() {
    document.querySelectorAll('.alert-banner-close').forEach(btn => {
      btn.addEventListener('click', () => btn.closest('.alert-banner').classList.remove('show'));
    });
  }

  /* ---- Toast notifications ---- */
  const toastContainer = (() => {
    let el = document.getElementById('toast-container');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast-container';
      Object.assign(el.style, {
        position: 'fixed',
        bottom: '1.5rem',
        right: '1.5rem',
        zIndex: '9999',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
        pointerEvents: 'none',
      });
      document.body.appendChild(el);
    }
    return el;
  })();

  function showToast(message, type = 'info', duration = 3500) {
    const colors = {
      info:    { bg: '#17a2b8', icon: 'ℹ️' },
      success: { bg: '#28a745', icon: '✅' },
      warning: { bg: '#ffc107', icon: '⚠️' },
      error:   { bg: '#dc3545', icon: '❌' },
    };
    const { bg, icon } = colors[type] || colors.info;

    const toast = document.createElement('div');
    Object.assign(toast.style, {
      background: bg,
      color: '#fff',
      padding: '0.65rem 1rem',
      borderRadius: '8px',
      fontSize: '0.85rem',
      fontWeight: '500',
      boxShadow: '0 4px 16px rgba(0,0,0,.4)',
      display: 'flex',
      alignItems: 'center',
      gap: '0.5rem',
      pointerEvents: 'auto',
      opacity: '0',
      transition: 'opacity 0.25s ease, transform 0.25s ease',
      transform: 'translateX(40px)',
      maxWidth: '320px',
      wordBreak: 'break-word',
    });
    toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
    toastContainer.appendChild(toast);

    requestAnimationFrame(() => {
      toast.style.opacity = '1';
      toast.style.transform = 'translateX(0)';
    });

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(40px)';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  /* ---- Loading helpers ---- */
  function showLoading(selector) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el) return;
    const ov = el.querySelector('.loading-overlay');
    if (ov) { ov.classList.add('active'); return; }

    // Create inline spinner
    const spinner = document.createElement('div');
    spinner.className = 'loading-overlay active';
    spinner.innerHTML = '<div class="spinner"></div>';
    el.style.position = 'relative';
    el.appendChild(spinner);
  }

  function hideLoading(selector) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el) return;
    el.querySelectorAll('.loading-overlay').forEach(ov => ov.classList.remove('active'));
  }

  /* ---- Number formatting ---- */
  function formatNumber(n) {
    if (n == null || isNaN(n)) return '–';
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000)    return (n / 1000).toFixed(1) + 'k';
    return String(n);
  }

  function formatPercent(v, total) {
    if (!total) return '–';
    return Math.round((v / total) * 100) + '%';
  }

  /* ---- Date helpers ---- */
  function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  function formatTime(iso) {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function isoToHour(iso) {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  /* ---- Empty / error state helpers ---- */
  function renderEmpty(container, message = 'No data available') {
    $(container).html(`
      <div class="state-empty">
        <div class="state-icon">📭</div>
        <div>${message}</div>
      </div>
    `);
  }

  function renderError(container, message = 'Failed to load data') {
    $(container).html(`
      <div class="state-error">
        <div class="state-icon">⚠️</div>
        <div class="state-message">${message}</div>
        <button class="btn btn-outline btn-sm" onclick="location.reload()">Retry</button>
      </div>
    `);
  }

  /* ---- Init ---- */
  function init() {
    startClock();
    initSidebar();
    highlightNav();
    initAlerts();
  }

  return { init, showToast, showLoading, hideLoading, formatNumber, formatPercent, formatDate, formatTime, isoToHour, renderEmpty, renderError };
})();

$(document).ready(() => App.init());

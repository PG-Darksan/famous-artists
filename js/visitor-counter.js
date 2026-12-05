/* ==========================================================================
   Visitor Counter — 世界の著名芸術家ギャラリー (Famous Artists Atlas)
   3-tier resilient counter:
     1. Primary : Abacus (abacus.jasoncameron.dev)
     2. Fallback: CountAPI (countapi.mileshilliard.com)
     3. Offline : localStorage fallback
   Counts unique daily browser sessions in JST (Asia/Tokyo) to avoid F5 inflation.
   ========================================================================== */
(function () {
  'use strict';

  const CONFIG = {
    namespace: 'pg-darksan-famous-artists',
    totalKey: 'total_visits_v1',
    dailyKeyPrefix: 'day_',
    fallbackTotalKey: 'pg_darksan_famous_artists_total_v1',
    fallbackDailyPrefix: 'pg_darksan_famous_artists_day_',
    sessionStorageKey: 'fa_visit_counted_date_v1',
    localTotalKey: 'fa_local_total_visits_v1',
    localPersonalKey: 'fa_personal_visits_v1',
    timeoutMs: 5500,
  };

  function getJstDateString() {
    try {
      const now = new Date();
      const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
      const y = jst.getUTCFullYear();
      const m = String(jst.getUTCMonth() + 1).padStart(2, '0');
      const d = String(jst.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    } catch (_) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function fetchJsonWithTimeout(url, options) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), CONFIG.timeoutMs) : null;
    const opts = Object.assign({ mode: 'cors', cache: 'no-store' }, options || {});
    if (controller) opts.signal = controller.signal;

    return fetch(url, opts)
      .then((res) => {
        if (!res.ok) {
          const err = new Error(`HTTP ${res.status}`);
          err.status = res.status;
          throw err;
        }
        return res.json();
      })
      .finally(() => {
        if (timer) clearTimeout(timer);
      });
  }

  async function queryAbacus(key, shouldIncrement) {
    const op = shouldIncrement ? 'hit' : 'get';
    const url = `https://abacus.jasoncameron.dev/${op}/${encodeURIComponent(CONFIG.namespace)}/${encodeURIComponent(key)}`;
    try {
      const data = await fetchJsonWithTimeout(url);
      const val = Number(data && data.value);
      if (Number.isFinite(val) && val >= 0) return val;
      throw new Error('Invalid Abacus response');
    } catch (err) {
      if (!shouldIncrement && err && err.status === 404) {
        const hitUrl = `https://abacus.jasoncameron.dev/hit/${encodeURIComponent(CONFIG.namespace)}/${encodeURIComponent(key)}`;
        const data = await fetchJsonWithTimeout(hitUrl);
        const val = Number(data && data.value);
        if (Number.isFinite(val) && val >= 0) return val;
      }
      throw err;
    }
  }

  async function queryCountApiFallback(key, shouldIncrement) {
    const op = shouldIncrement ? 'hit' : 'get';
    const url = `https://countapi.mileshilliard.com/api/v1/${op}/${encodeURIComponent(key)}`;
    try {
      const data = await fetchJsonWithTimeout(url);
      const val = Number(data && data.value);
      if (Number.isFinite(val) && val >= 0) return val;
      throw new Error('Invalid CountAPI response');
    } catch (err) {
      if (!shouldIncrement && err && err.status === 404) {
        const hitUrl = `https://countapi.mileshilliard.com/api/v1/hit/${encodeURIComponent(key)}`;
        const data = await fetchJsonWithTimeout(hitUrl);
        const val = Number(data && data.value);
        if (Number.isFinite(val) && val >= 0) return val;
      }
      throw err;
    }
  }

  function animateNumber(el, targetValue, padLength) {
    if (!el || !Number.isFinite(targetValue)) return;
    const duration = 700;
    const start = performance.now();

    function format(num) {
      const rounded = Math.max(0, Math.round(num));
      if (padLength && rounded < Math.pow(10, padLength - 1)) {
        return String(rounded).padStart(padLength, '0');
      }
      return rounded.toLocaleString('ja-JP');
    }

    function step(now) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = format(targetValue * eased);
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = format(targetValue);
      }
    }
    requestAnimationFrame(step);
  }

  function updateLocalPersonalCount(isNewSession) {
    try {
      let visits = parseInt(localStorage.getItem(CONFIG.localPersonalKey) || '0', 10);
      if (!Number.isFinite(visits) || visits < 0) visits = 0;
      if (isNewSession || visits === 0) {
        visits += 1;
        localStorage.setItem(CONFIG.localPersonalKey, String(visits));
      }
      return visits;
    } catch (_) {
      return 1;
    }
  }

  function updateLocalFallbackTotal(isNewSession) {
    try {
      let total = parseInt(localStorage.getItem(CONFIG.localTotalKey) || '0', 10);
      if (!Number.isFinite(total) || total < 0) total = 0;
      if (isNewSession || total === 0) {
        total += 1;
        localStorage.setItem(CONFIG.localTotalKey, String(total));
      }
      return total;
    } catch (_) {
      return 1;
    }
  }

  async function initVisitorCounter() {
    const headerTotalEl = document.getElementById('header-visitor-count');
    const footerTotalEl = document.getElementById('footer-visitor-total');
    const footerTodayEl = document.getElementById('footer-visitor-today');
    const footerPersonalEl = document.getElementById('footer-visitor-personal');
    const statusDotEl = document.getElementById('visitor-status-dot');
    const statusTextEl = document.getElementById('visitor-status-text');

    const todayJst = getJstDateString();
    const todayCompact = todayJst.replace(/-/g, '');

    let alreadyCountedToday = false;
    try {
      alreadyCountedToday = sessionStorage.getItem(CONFIG.sessionStorageKey) === todayJst;
    } catch (_) {}

    const shouldIncrement = !alreadyCountedToday;
    const personalVisits = updateLocalPersonalCount(shouldIncrement);

    if (footerPersonalEl) {
      footerPersonalEl.textContent = `${personalVisits.toLocaleString('ja-JP')} 回目`;
    }

    let totalCount = null;
    let todayCount = null;
    let isLive = false;

    const abacusDailyKey = `${CONFIG.dailyKeyPrefix}${todayJst}`;
    const fallbackDailyKey = `${CONFIG.fallbackDailyPrefix}${todayCompact}`;

    try {
      const [tVal, dVal] = await Promise.all([
        queryAbacus(CONFIG.totalKey, shouldIncrement),
        queryAbacus(abacusDailyKey, shouldIncrement),
      ]);
      totalCount = tVal;
      todayCount = dVal;
      isLive = true;
    } catch (_) {
      try {
        const [tVal, dVal] = await Promise.all([
          queryCountApiFallback(CONFIG.fallbackTotalKey, shouldIncrement),
          queryCountApiFallback(fallbackDailyKey, shouldIncrement),
        ]);
        totalCount = tVal;
        todayCount = dVal;
        isLive = true;
      } catch (_) {
        totalCount = updateLocalFallbackTotal(shouldIncrement);
        todayCount = 1;
        isLive = false;
      }
    }

    if (shouldIncrement) {
      try {
        sessionStorage.setItem(CONFIG.sessionStorageKey, todayJst);
      } catch (_) {}
    }

    if (headerTotalEl && totalCount !== null) {
      animateNumber(headerTotalEl, totalCount, 5);
    }
    if (footerTotalEl && totalCount !== null) {
      animateNumber(footerTotalEl, totalCount, 6);
    }
    if (footerTodayEl && todayCount !== null) {
      animateNumber(footerTodayEl, todayCount, 0);
    }
    if (statusTextEl) {
      statusTextEl.textContent = isLive ? 'リアルタイム共有カウント' : 'ローカル計測モード';
    }
    if (statusDotEl) {
      statusDotEl.classList.toggle('is-live', isLive);
      statusDotEl.classList.toggle('is-local', !isLive);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVisitorCounter);
  } else {
    initVisitorCounter();
  }
})();

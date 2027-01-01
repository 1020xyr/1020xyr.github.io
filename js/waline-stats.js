/* global CONFIG, Fluid */
(function (window, document) {
  'use strict';

  var cfg = window.WALINE_STATS_CONFIG;
  if (!cfg || !cfg.serverURL) {
    return;
  }

  var serverURL = String(cfg.serverURL).replace(/\/+$/, '');
  var lang = cfg.lang || 'zh-CN';

  function shouldIncrement() {
    if (window.CONFIG && CONFIG.web_analytics && CONFIG.web_analytics.enable === false) {
      return false;
    }
    if (window.Fluid && Fluid.ctx && Fluid.ctx.dnt) {
      return false;
    }
    if (cfg.ignoreLocal) {
      var host = window.location.hostname;
      if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
        return false;
      }
    }
    return true;
  }

  function extractCount(payload) {
    if (!payload) {
      return null;
    }
    var data = payload.data !== undefined ? payload.data : payload;
    if (Array.isArray(data)) {
      if (data.length === 0) {
        return 0;
      }
      var first = data[0];
      if (typeof first === 'number') {
        return first;
      }
      if (first && typeof first.time === 'number') {
        return first.time;
      }
      return null;
    }
    if (typeof data === 'number') {
      return data;
    }
    if (data && typeof data.time === 'number') {
      return data.time;
    }
    return null;
  }

  function requestCounter(path, increment) {
    var apiBase = serverURL + '/api/article';
    var promise;
    if (increment) {
      promise = fetch(apiBase + '?lang=' + encodeURIComponent(lang), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          path: path,
          type: 'time',
          action: 'inc'
        })
      });
    } else {
      promise = fetch(
        apiBase +
          '?path=' + encodeURIComponent(path) +
          '&type=time&lang=' + encodeURIComponent(lang)
      );
    }

    return promise
      .then(function (resp) {
        if (!resp.ok) {
          throw new Error('HTTP ' + resp.status);
        }
        return resp.json();
      })
      .then(function (json) {
        if (json && json.errno && json.errno !== 0) {
          throw new Error(json.errmsg || 'Waline API error');
        }
        return extractCount(json);
      });
  }

  function normalizePagePath() {
    var raw = window.location.pathname || '/';
    try {
      raw = decodeURI(raw);
    } catch (e) {
      // keep raw path if malformed URI
    }
    return raw.replace(/\/index\.html$/, '/') || '/';
  }

  function updateSitePv(increment) {
    var statsBox = document.querySelector('.footer-inner .statistics');
    if (!statsBox) {
      return;
    }

    var pvParts = String(cfg.pvFormat || '总访问量 {} 次').split('{}');
    if (pvParts.length < 2) {
      return;
    }

    var container = document.getElementById('waline-site-pv-container');
    var valueEl = document.getElementById('waline-site-pv');
    if (!container) {
      container = document.createElement('span');
      container.id = 'waline-site-pv-container';
      container.style.display = 'none';
      container.appendChild(document.createTextNode(pvParts[0]));
      valueEl = document.createElement('span');
      valueEl.id = 'waline-site-pv';
      container.appendChild(valueEl);
      container.appendChild(document.createTextNode(pvParts[1]));
      statsBox.appendChild(container);
    }

    var sitePvPath = cfg.sitePvPath || '/__site_pv__';
    requestCounter(sitePvPath, increment)
      .then(function (count) {
        if (typeof count === 'number' && valueEl) {
          valueEl.textContent = String(count);
          container.style.display = 'inline';
        }
      })
      .catch(function (err) {
        if (window.console && console.warn) {
          console.warn('[waline-stats] site PV failed:', err);
        }
      });
  }

  function updatePageViews(increment) {
    var container = document.getElementById('waline-page-views-container');
    var valueEl = document.getElementById('waline-page-views');
    if (!container || !valueEl) {
      return;
    }

    requestCounter(normalizePagePath(), increment)
      .then(function (count) {
        if (typeof count === 'number') {
          valueEl.textContent = String(count);
          container.style.display = 'inline';
        }
      })
      .catch(function (err) {
        if (window.console && console.warn) {
          console.warn('[waline-stats] page views failed:', err);
        }
      });
  }

  function init() {
    var increment = shouldIncrement();
    if (cfg.enableSitePv) {
      updateSitePv(increment);
    }
    if (cfg.enablePageViews) {
      updatePageViews(increment);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window, document);

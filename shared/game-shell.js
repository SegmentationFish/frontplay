/* ==========================================================================
   FrontPlay 游戏外壳（普通脚本，全局命名空间 window.FrontPlay）
   主题、音效、最高分、读屏播报、触屏滑动、通用按钮绑定
   ========================================================================== */
(function () {
  'use strict';

  var PREFIX = 'frontplay:';
  var root = document.documentElement;
  var FP = (window.FrontPlay = window.FrontPlay || {});

  function label(key, fallback) {
    return FP.i18n ? FP.i18n.t(key) : fallback;
  }

  /* ------------------------------ 本地存储 ------------------------------ */
  var store = {
    get: function (key, fallback) {
      try {
        var raw = window.localStorage.getItem(PREFIX + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (err) {
        return fallback;
      }
    },
    set: function (key, value) {
      try {
        window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
        return true;
      } catch (err) {
        return false;
      }
    }
  };

  /* ------------------------------ 图标 ------------------------------ */
  var ICONS = {
    sun:
      '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon:
      '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>',
    volume:
      '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3l4.5-3.8v12.6L7 14.5H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.4a8 8 0 0 1 0 11.2"/></svg>',
    mute:
      '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3l4.5-3.8v12.6L7 14.5H4z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/></svg>'
  };

  /* ------------------------------ 主题 ------------------------------ */
  function systemTheme() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function currentTheme() {
    var attr = root.getAttribute('data-theme');
    if (attr === 'light' || attr === 'dark') return attr;
    return systemTheme();
  }

  function syncThemeButtons() {
    var theme = currentTheme();
    var key = theme === 'dark' ? 'nav.themeToLight' : 'nav.themeToDark';
    var text = label(key, theme === 'dark' ? '切换到浅色主题' : '切换到深色主题');
    var nodes = document.querySelectorAll('[data-action="theme"]');
    for (var i = 0; i < nodes.length; i++) {
      var btn = nodes[i];
      btn.innerHTML = theme === 'dark' ? ICONS.sun : ICONS.moon;
      btn.setAttribute('aria-label', text);
      btn.setAttribute('title', text);
    }
  }

  function applyTheme(theme, persist) {
    root.setAttribute('data-theme', theme);
    if (persist) store.set('theme', theme);
    syncThemeButtons();
    window.dispatchEvent(new CustomEvent('frontplay:themechange', { detail: { theme: theme } }));
  }

  function toggleTheme() {
    applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
  }

  /* ------------------------------ 音效 ------------------------------ */
  var audioCtx = null;

  function getAudio() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      audioCtx = new AC();
    } catch (err) {
      return null;
    }
    return audioCtx;
  }

  function isMuted() {
    return store.get('muted', false) === true;
  }

  function setMuted(muted) {
    store.set('muted', !!muted);
    syncMuteButtons();
  }

  function syncMuteButtons() {
    var muted = isMuted();
    var text = label(muted ? 'nav.unmute' : 'nav.mute', muted ? '开启音效' : '关闭音效');
    var nodes = document.querySelectorAll('[data-action="mute"]');
    for (var i = 0; i < nodes.length; i++) {
      var btn = nodes[i];
      btn.innerHTML = muted ? ICONS.mute : ICONS.volume;
      btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
      btn.setAttribute('aria-label', text);
      btn.setAttribute('title', text);
    }
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    var ac = getAudio();
    if (!ac) return;
    var t0 = ac.currentTime + (delay || 0);
    var osc = ac.createOscillator();
    var amp = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    }
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain || 0.04, t0 + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  var sfx = {
    tap: function () {
      if (!isMuted()) tone(520, 0.05, 'sine', 0.035);
    },
    move: function () {
      if (!isMuted()) tone(300, 0.035, 'triangle', 0.028);
    },
    eat: function () {
      if (isMuted()) return;
      tone(620, 0.07, 'triangle', 0.045);
      tone(880, 0.09, 'triangle', 0.04, null, 0.055);
    },
    drop: function () {
      if (!isMuted()) tone(260, 0.09, 'sine', 0.05, 150);
    },
    clear: function () {
      if (isMuted()) return;
      tone(523, 0.09, 'triangle', 0.04);
      tone(659, 0.09, 'triangle', 0.04, null, 0.07);
      tone(784, 0.14, 'triangle', 0.045, null, 0.14);
    },
    win: function () {
      if (isMuted()) return;
      [523, 659, 784, 1046].forEach(function (f, i) {
        tone(f, 0.16, 'triangle', 0.045, null, i * 0.1);
      });
    },
    over: function () {
      if (isMuted()) return;
      tone(330, 0.2, 'sawtooth', 0.03, 180);
      tone(220, 0.34, 'sawtooth', 0.03, 110, 0.16);
    },
    tick: function () {
      if (!isMuted()) tone(880, 0.03, 'square', 0.018);
    }
  };

  /* ------------------------------ 最高分 ------------------------------ */
  var best = {
    get: function (game, fallback) {
      var value = store.get('best:' + game, null);
      return typeof value === 'number' && isFinite(value) ? value : fallback;
    },
    submit: function (game, value) {
      var prev = store.get('best:' + game, null);
      if (typeof prev !== 'number' || value > prev) {
        store.set('best:' + game, value);
        return true;
      }
      return false;
    }
  };

  /* ------------------------------ 读屏播报 ------------------------------ */
  var liveTimer = null;
  function announce(text) {
    var live = document.getElementById('game-live');
    if (!live) {
      live = document.createElement('p');
      live.id = 'game-live';
      live.className = 'sr-only';
      live.setAttribute('aria-live', 'polite');
      live.setAttribute('aria-atomic', 'true');
      document.body.appendChild(live);
    }
    live.textContent = '';
    window.clearTimeout(liveTimer);
    liveTimer = window.setTimeout(function () {
      live.textContent = text;
    }, 30);
  }

  /* ------------------------------ 触屏滑动 ------------------------------ */
  function swipe(el, handler, options) {
    if (!el) return;
    var opts = options || {};
    var threshold = opts.threshold || 24;
    var startX = 0;
    var startY = 0;
    var tracking = false;

    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      tracking = true;
      startX = e.clientX;
      startY = e.clientY;
      try {
        el.setPointerCapture(e.pointerId);
      } catch (err) {
        /* 忽略不支持的指针 */
      }
    });

    el.addEventListener('pointerup', function (e) {
      if (!tracking) return;
      tracking = false;
      var dx = e.clientX - startX;
      var dy = e.clientY - startY;
      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;
      var dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      handler(dir, dx, dy, e);
    });

    el.addEventListener('pointercancel', function () {
      tracking = false;
    });
  }

  /* ------------------------------ 工具函数 ------------------------------ */
  function fmt(value) {
    return Number(value || 0).toLocaleString('zh-CN');
  }

  function isCoarse() {
    return window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function cssVar(name, fallback) {
    var value = getComputedStyle(root).getPropertyValue(name).trim();
    return value || fallback || '';
  }

  /* ------------------------------ 初始化与事件绑定 ------------------------------ */
  function init() {
    if (!root.getAttribute('data-theme')) {
      applyTheme(store.get('theme', null) || systemTheme(), false);
    } else {
      syncThemeButtons();
    }
    syncMuteButtons();

    document.addEventListener('click', function (e) {
      var target = e.target.closest ? e.target.closest('[data-action]') : null;
      if (!target) return;
      var action = target.getAttribute('data-action');
      if (action === 'theme') {
        toggleTheme();
      } else if (action === 'mute') {
        setMuted(!isMuted());
        if (!isMuted()) sfx.tap();
      } else if (action === 'lang') {
        if (FP.i18n) FP.i18n.toggle();
      }
    });

    window.addEventListener('frontplay:langchange', function () {
      syncThemeButtons();
      syncMuteButtons();
    });

    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function () {
        if (store.get('theme', null) === null) applyTheme(systemTheme(), false);
      };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  FP.store = store;
  FP.theme = {
    current: currentTheme,
    apply: applyTheme,
    toggle: toggleTheme,
    sync: syncThemeButtons
  };
  FP.sfx = sfx;
  FP.isMuted = isMuted;
  FP.setMuted = setMuted;
  FP.best = best;
  FP.announce = announce;
  FP.swipe = swipe;
  FP.fmt = fmt;
  FP.isCoarse = isCoarse;
  FP.prefersReducedMotion = prefersReducedMotion;
  FP.cssVar = cssVar;
  FP.icons = ICONS;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

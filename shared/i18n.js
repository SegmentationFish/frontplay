/* ==========================================================================
   FrontPlay 双语支持（普通脚本，挂在 window.FrontPlay.i18n）
   页面元素用 data-i18n / data-i18n-aria / data-i18n-title / data-i18n-placeholder
   动态文本调用 FrontPlay.i18n.t(key, vars)
   ========================================================================== */
(function () {
  'use strict';

  var PREFIX = 'frontplay:';
  var root = document.documentElement;
  var FP = (window.FrontPlay = window.FrontPlay || {});
  var dicts = { zh: {}, en: {} };

  var COMMON = {
    zh: {
      'lang.button': 'EN',
      'lang.label': 'Switch to English',
      'nav.back': '全部游戏',
      'nav.mute': '关闭音效',
      'nav.unmute': '开启音效',
      'nav.themeToDark': '切换到深色主题',
      'nav.themeToLight': '切换到浅色主题',
      'btn.start': '开始游戏',
      'btn.pause': '暂停',
      'btn.resume': '继续',
      'btn.restart': '重新开始',
      'btn.again': '再来一局',
      'btn.continue': '继续游戏',
      'btn.next': '下一关',
      'btn.undo': '撤销',
      'btn.hint': '提示',
      'btn.flagMode': '标旗模式',
      'btn.flagModeOn': '标旗模式：开',
      'overlay.ready': '准备开始',
      'overlay.pausedKicker': '已暂停',
      'overlay.pausedTitle': '暂停中',
      'overlay.overKicker': '本局结束',
      'overlay.overTitle': '游戏结束',
      'overlay.startHint': '点击「开始游戏」，或按空格键。',
      'overlay.pausedText': '当前分数 {score}。',
      'help.title': '操作说明',
      'stat.score': '分数',
      'stat.best': '最佳',
      'stat.level': '等级',
      'stat.lives': '生命',
      'stat.levelNo': '关卡',
      'stat.lines': '消行',
      'stat.moves': '步数',
      'stat.length': '长度',
      'stat.maxTile': '最大方块',
      'stat.time': '时间',
      'stat.mines': '剩余雷数',
      'stat.bestTime': '最佳时间',
      'stat.progress': '进度',
      'stat.sorted': '归位',
      'stat.hold': '暂存',
      'stat.next': '下一个',
      'unit.points': '分',
      'unit.seconds': '秒'
    },
    en: {
      'lang.button': '中',
      'lang.label': '切换到中文',
      'nav.back': 'All games',
      'nav.mute': 'Mute sound',
      'nav.unmute': 'Unmute sound',
      'nav.themeToDark': 'Switch to dark theme',
      'nav.themeToLight': 'Switch to light theme',
      'btn.start': 'Start',
      'btn.pause': 'Pause',
      'btn.resume': 'Resume',
      'btn.restart': 'Restart',
      'btn.again': 'Play again',
      'btn.continue': 'Continue',
      'btn.next': 'Next level',
      'btn.undo': 'Undo',
      'btn.hint': 'Hint',
      'btn.flagMode': 'Flag mode',
      'btn.flagModeOn': 'Flag mode: on',
      'overlay.ready': 'Ready',
      'overlay.pausedKicker': 'Paused',
      'overlay.pausedTitle': 'Paused',
      'overlay.overKicker': 'Round over',
      'overlay.overTitle': 'Game over',
      'overlay.startHint': 'Click Start, or press Space.',
      'overlay.pausedText': 'Score {score}.',
      'help.title': 'Controls',
      'stat.score': 'Score',
      'stat.best': 'Best',
      'stat.level': 'Level',
      'stat.lives': 'Lives',
      'stat.levelNo': 'Level',
      'stat.lines': 'Lines',
      'stat.moves': 'Moves',
      'stat.length': 'Length',
      'stat.maxTile': 'Max tile',
      'stat.time': 'Time',
      'stat.mines': 'Mines left',
      'stat.bestTime': 'Best time',
      'stat.progress': 'Progress',
      'stat.sorted': 'Sorted',
      'stat.hold': 'Hold',
      'stat.next': 'Next',
      'unit.points': 'pts',
      'unit.seconds': 's'
    }
  };

  function readLang() {
    try {
      var saved = JSON.parse(window.localStorage.getItem(PREFIX + 'lang') || 'null');
      if (saved === 'zh' || saved === 'en') return saved;
    } catch (err) {
      /* 忽略存储异常 */
    }
    return 'zh';
  }

  var lang = readLang();

  function register(dict) {
    ['zh', 'en'].forEach(function (code) {
      if (!dict || !dict[code]) return;
      Object.keys(dict[code]).forEach(function (key) {
        dicts[code][key] = dict[code][key];
      });
    });
    apply();
  }

  function t(key, vars) {
    var table = dicts[lang] || {};
    var text = Object.prototype.hasOwnProperty.call(table, key) ? table[key] : key;
    if (vars) {
      text = text.replace(/\{(\w+)\}/g, function (match, name) {
        return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match;
      });
    }
    return text;
  }

  function applyAttr(scope, selector, attr) {
    var nodes = scope.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var key = el.getAttribute(selector.slice(1, -1));
      if (!key) continue;
      var text = t(key);
      if (text !== key) el.setAttribute(attr, text);
    }
  }

  function syncButtons() {
    var buttons = document.querySelectorAll('[data-action="lang"]');
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      btn.textContent = t('lang.button');
      btn.setAttribute('aria-label', t('lang.label'));
      btn.setAttribute('title', t('lang.label'));
    }
  }

  function apply(scope) {
    var container = scope || document;
    root.setAttribute('lang', lang === 'zh' ? 'zh-CN' : 'en');
    var nodes = container.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var key = el.getAttribute('data-i18n');
      var text = t(key);
      if (text !== key) el.textContent = text;
    }
    var htmlNodes = container.querySelectorAll('[data-i18n-html]');
    for (var j = 0; j < htmlNodes.length; j++) {
      var hEl = htmlNodes[j];
      var hKey = hEl.getAttribute('data-i18n-html');
      var hText = t(hKey);
      if (hText !== hKey) hEl.innerHTML = hText;
    }
    applyAttr(container, '[data-i18n-aria]', 'aria-label');
    applyAttr(container, '[data-i18n-title]', 'title');
    applyAttr(container, '[data-i18n-placeholder]', 'placeholder');
    syncButtons();
  }

  function setLang(code, persist) {
    var next = code === 'en' ? 'en' : 'zh';
    lang = next;
    if (persist !== false) {
      try {
        window.localStorage.setItem(PREFIX + 'lang', JSON.stringify(lang));
      } catch (err) {
        /* 忽略存储异常 */
      }
    }
    apply();
    window.dispatchEvent(new CustomEvent('frontplay:langchange', { detail: { lang: lang } }));
  }

  function toggle() {
    setLang(lang === 'zh' ? 'en' : 'zh', true);
  }

  FP.i18n = {
    lang: function () {
      return lang;
    },
    t: t,
    register: register,
    apply: apply,
    setLang: setLang,
    toggle: toggle
  };

  register(COMMON);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      apply();
    });
  } else {
    apply();
  }
})();

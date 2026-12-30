/* ==========================================================================
   记忆力配对
   4×3 / 4×4 / 4×5 三种棋盘，翻两张比对，配对消除；无倒计时压迫，计时仅供记录
   ========================================================================== */
(function () {
  'use strict';

  var FP = window.FrontPlay;
  var SLUG = 'memory-match';
  var FLIP_BACK_MS = 800;

  FP.i18n.register({
    zh: {
      'memory.pageTitle': '记忆力配对 · FrontPlay',
      'memory.title': '记忆力配对',
      'memory.tagline': '翻开两张相同的卡牌，直到所有成对消除。',
      'memory.skip': '跳到游戏',
      'memory.note': '翻开两张相同的卡牌；匹配成功则留在正面，否则会翻回背面。',
      'memory.easy': '4 × 3',
      'memory.medium': '4 × 4',
      'memory.hard': '4 × 5',
      'memory.helpFlip': '翻开卡牌',
      'memory.helpMove': '移动焦点',
      'memory.helpRestart': '重新开始',
      'memory.keyClick': '点击',
      'memory.wonKicker': '全部消除',
      'memory.wonTitle': '恭喜，配对完成',
      'memory.wonText': '用了 <strong>{moves}</strong> 步，耗时 <strong>{time}</strong> 秒。',
      'memory.newBest': '刷新了该项的最佳步数。',
      'memory.annWon': '全部配对完成，{moves} 步，{time} 秒',
      'memory.annMatch': '配对成功',
      'memory.annMiss': '不匹配，翻回背面',
      'memory.annRestart': '重新开始',
      'memory.cardLabel': '第 {n} 张，{state}',
      'memory.stateHidden': '背面',
      'memory.stateOpen': '已翻开',
      'memory.stateDone': '已配对'
    },
    en: {
      'memory.pageTitle': 'Memory Match · FrontPlay',
      'memory.title': 'Memory Match',
      'memory.tagline': 'Flip two matching cards until all pairs are gone.',
      'memory.skip': 'Skip to game',
      'memory.note': 'Flip two cards. A matching pair stays face up; otherwise both flip back.',
      'memory.easy': '4 × 3',
      'memory.medium': '4 × 4',
      'memory.hard': '4 × 5',
      'memory.helpFlip': 'Flip a card',
      'memory.helpMove': 'Move focus',
      'memory.helpRestart': 'Restart',
      'memory.keyClick': 'Click',
      'memory.wonKicker': 'Board cleared',
      'memory.wonTitle': 'All pairs found',
      'memory.wonText': 'Solved in <strong>{moves}</strong> moves and <strong>{time}</strong> seconds.',
      'memory.newBest': 'New best move count for this board.',
      'memory.annWon': 'All pairs found in {moves} moves, {time} seconds',
      'memory.annMatch': 'Matched',
      'memory.annMiss': 'No match, flipping back',
      'memory.annRestart': 'Restart',
      'memory.cardLabel': 'Card {n}, {state}',
      'memory.stateHidden': 'face down',
      'memory.stateOpen': 'face up',
      'memory.stateDone': 'matched'
    }
  });

  function T(key, vars) {
    return FP.i18n.t(key, vars);
  }

  /* ------------------------------ 卡面图形 ------------------------------ */
  var FACES = [
    { tone: 'var(--tone-1)', art: '<circle cx="32" cy="32" r="20"/><path d="M32 14v36M14 32h36"/>' },
    { tone: 'var(--tone-2)', art: '<rect x="13" y="13" width="38" height="38" rx="9"/><path d="M23 32h18M32 23v18"/>' },
    { tone: 'var(--tone-3)', solid: true, art: '<path d="M32 12l6 14 15 2-11 11 3 15-13-7-13 7 3-15-11-11 15-2z"/>' },
    { tone: 'var(--tone-4)', art: '<path d="M32 52c-9 0-16-6-16-14 0-9 8-16 16-26 8 10 16 17 16 26 0 8-7 14-16 14z"/><path d="M32 52V28"/>' },
    { tone: 'var(--tone-5)', art: '<circle cx="32" cy="32" r="20"/><circle cx="32" cy="32" r="9"/>' },
    { tone: 'var(--tone-6)', solid: true, art: '<path d="M32 11l19 11v20L32 53 13 42V22z"/>' },
    { tone: 'var(--tone-7)', art: '<path d="M32 13v38M13 32h38M19 19l26 26M45 19L19 45"/>' },
    { tone: 'var(--tone-8)', art: '<path d="M12 45l20-25 20 25z"/><path d="M23 45l9-11 9 11"/>' },
    { tone: 'var(--accent)', art: '<circle cx="24" cy="40" r="11"/><circle cx="42" cy="25" r="11"/>' },
    { tone: 'var(--line-strong)', art: '<path d="M14 21h36M14 32h36M14 43h24"/>' }
  ];

  var DIFFS = {
    easy: { cols: 4, rows: 3, pairs: 6 },
    medium: { cols: 4, rows: 4, pairs: 8 },
    hard: { cols: 4, rows: 5, pairs: 10 }
  };

  var grid = document.getElementById('grid');
  var overlay = document.getElementById('overlay');
  var overlayKicker = document.getElementById('overlay-kicker');
  var overlayTitle = document.getElementById('overlay-title');
  var overlayText = document.getElementById('overlay-text');
  var overlayBtn = document.getElementById('overlay-btn');
  var movesEl = document.getElementById('moves');
  var timerEl = document.getElementById('timer');
  var bestEl = document.getElementById('best');
  var restartBtn = document.getElementById('restart-btn');
  var diffButtons = Array.prototype.slice.call(document.querySelectorAll('[data-diff]'));

  var diff = 'easy';
  var cards = [];
  var flipped = [];
  var matchedPairs = 0;
  var moves = 0;
  var seconds = 0;
  var started = false;
  var busy = false;
  var won = false;
  var timerId = null;
  var backTimer = null;
  var focusIndex = 0;

  /* ------------------------------ 最佳步数 ------------------------------ */
  function bestKey() {
    return SLUG + ':' + diff;
  }

  function readBest() {
    var value = FP.store.get('best:' + bestKey(), null);
    return typeof value === 'number' && isFinite(value) ? value : null;
  }

  function paintBest() {
    var value = readBest();
    bestEl.textContent = value === null ? '—' : String(value);
  }

  function submitBest() {
    var value = readBest();
    if (value === null || moves < value) {
      FP.store.set('best:' + bestKey(), moves);
      paintBest();
      return true;
    }
    return false;
  }

  /* ------------------------------ 计时 ------------------------------ */
  function startTimer() {
    if (timerId) return;
    timerId = window.setInterval(function () {
      seconds += 1;
      timerEl.textContent = String(seconds);
    }, 1000);
  }

  function stopTimer() {
    if (timerId) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  /* ------------------------------ 建盘 ------------------------------ */
  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  function stateLabel(card) {
    if (card.matched) return T('memory.stateDone');
    if (card.flipped) return T('memory.stateOpen');
    return T('memory.stateHidden');
  }

  function paintLabel(card) {
    card.el.setAttribute('aria-label', T('memory.cardLabel', { n: card.index + 1, state: stateLabel(card) }));
  }

  function buildBoard() {
    var conf = DIFFS[diff];
    var faces = shuffle(FACES.slice()).slice(0, conf.pairs);
    var deck = [];
    faces.forEach(function (face, i) {
      deck.push({ face: face, pair: i });
      deck.push({ face: face, pair: i });
    });
    shuffle(deck);

    grid.innerHTML = '';
    grid.setAttribute('data-diff', diff);
    cards = [];
    flipped = [];
    matchedPairs = 0;
    focusIndex = 0;

    deck.forEach(function (entry, index) {
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'card';
      el.setAttribute('data-flipped', 'false');
      el.style.setProperty('--card-tone', entry.face.tone);
      el.innerHTML =
        '<span class="card-inner">' +
        '<span class="card-face card-back" aria-hidden="true"></span>' +
        '<span class="card-face card-front" aria-hidden="true"' +
        (entry.face.solid ? ' data-solid="true"' : '') +
        '><svg viewBox="0 0 64 64">' + entry.face.art + '</svg></span>' +
        '</span>';

      var card = { index: index, pair: entry.pair, el: el, flipped: false, matched: false };
      el.addEventListener('click', function () {
        activate(card);
      });
      el.addEventListener('focus', function () {
        focusIndex = card.index;
      });
      cards.push(card);
      grid.appendChild(el);
      paintLabel(card);
    });
  }

  /* ------------------------------ 交互 ------------------------------ */
  function activate(card) {
    if (won || busy || card.matched || card.flipped) return;
    if (flipped.length >= 2) return;

    if (!started) {
      started = true;
      startTimer();
    }

    card.flipped = true;
    card.el.setAttribute('data-flipped', 'true');
    paintLabel(card);
    flipped.push(card);
    FP.sfx.tap();

    if (flipped.length === 2) {
      moves += 1;
      movesEl.textContent = String(moves);
      compare();
    }
  }

  function flipBack(card) {
    card.flipped = false;
    card.el.setAttribute('data-flipped', 'false');
    paintLabel(card);
  }

  function compare() {
    var a = flipped[0];
    var b = flipped[1];

    if (a.pair === b.pair) {
      a.matched = true;
      b.matched = true;
      matchedPairs += 1;
      a.el.classList.add('is-matched');
      b.el.classList.add('is-matched');
      a.el.disabled = true;
      b.el.disabled = true;
      paintLabel(a);
      paintLabel(b);
      flipped = [];
      FP.sfx.eat();
      FP.announce(T('memory.annMatch'));
      if (matchedPairs === DIFFS[diff].pairs) finish();
      return;
    }

    busy = true;
    a.el.classList.add('is-wrong');
    b.el.classList.add('is-wrong');
    FP.sfx.drop();
    FP.announce(T('memory.annMiss'));

    backTimer = window.setTimeout(function () {
      backTimer = null;
      a.el.classList.remove('is-wrong');
      b.el.classList.remove('is-wrong');
      flipBack(a);
      flipBack(b);
      flipped = [];
      busy = false;
    }, FLIP_BACK_MS);
  }

  function finish() {
    won = true;
    stopTimer();
    var isBest = submitBest();
    overlay.hidden = false;
    paintOverlay(isBest);
    FP.sfx.win();
    FP.announce(T('memory.annWon', { moves: moves, time: seconds }));
  }

  function paintOverlay(isBest) {
    overlayKicker.textContent = T('memory.wonKicker');
    overlayTitle.textContent = T('memory.wonTitle');
    overlayText.innerHTML =
      T('memory.wonText', { moves: moves, time: seconds }) +
      (isBest ? ' ' + T('memory.newBest') : '');
    overlayBtn.textContent = T('btn.again');
  }

  /* ------------------------------ 重置 ------------------------------ */
  function reset() {
    if (backTimer) {
      window.clearTimeout(backTimer);
      backTimer = null;
    }
    stopTimer();
    busy = false;
    started = false;
    won = false;
    moves = 0;
    seconds = 0;
    movesEl.textContent = '0';
    timerEl.textContent = '0';
    overlay.hidden = true;
    buildBoard();
    paintBest();
  }

  function setDiff(next) {
    if (!DIFFS[next] || next === diff) return;
    diff = next;
    diffButtons.forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-diff') === diff ? 'true' : 'false');
    });
    reset();
    FP.sfx.tap();
  }

  /* ------------------------------ 键盘焦点 ------------------------------ */
  function focusGrid(dx, dy) {
    var conf = DIFFS[diff];
    var row = Math.floor(focusIndex / conf.cols);
    var col = focusIndex % conf.cols;
    row = (row + dy + conf.rows) % conf.rows;
    col = (col + dx + conf.cols) % conf.cols;
    focusIndex = row * conf.cols + col;
    if (cards[focusIndex] && !cards[focusIndex].matched) cards[focusIndex].el.focus();
  }

  /* ------------------------------ 事件 ------------------------------ */
  restartBtn.addEventListener('click', function () {
    reset();
    FP.sfx.tap();
    FP.announce(T('memory.annRestart'));
    restartBtn.blur();
  });

  overlayBtn.addEventListener('click', function () {
    reset();
    FP.sfx.tap();
    overlayBtn.blur();
  });

  diffButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setDiff(btn.getAttribute('data-diff'));
      btn.blur();
    });
  });

  var DIRS = {
    arrowup: [0, -1],
    arrowdown: [0, 1],
    arrowleft: [-1, 0],
    arrowright: [1, 0]
  };

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    var key = e.key.toLowerCase();
    if (key === 'r') {
      e.preventDefault();
      reset();
      FP.sfx.tap();
      FP.announce(T('memory.annRestart'));
      return;
    }
    var dir = DIRS[key];
    if (!dir) return;
    e.preventDefault();
    if (document.activeElement && grid.contains(document.activeElement)) {
      focusGrid(dir[0], dir[1]);
    } else if (cards[focusIndex]) {
      cards[focusIndex].el.focus();
    }
  });

  window.addEventListener('frontplay:langchange', function () {
    cards.forEach(paintLabel);
    if (!overlay.hidden) {
      overlayKicker.textContent = T('memory.wonKicker');
      overlayTitle.textContent = T('memory.wonTitle');
      overlayText.innerHTML = T('memory.wonText', { moves: moves, time: seconds });
      overlayBtn.textContent = T('btn.again');
    }
  });

  /* ------------------------------ 启动 ------------------------------ */
  reset();
})();

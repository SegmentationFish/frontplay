/* ==========================================================================
   2048
   4 × 4 棋盘，DOM 方块位移过渡，合并动画，单步撤销，最高分持久化
   ========================================================================== */
(function () {
  'use strict';

  var FP = window.FrontPlay;
  var SLUG = '2048';
  var SIZE = 4;
  var ANIM_MS = 150;

  FP.i18n.register({
    zh: {
      'g2048.pageTitle': '2048 · FrontPlay',
      'g2048.tagline': '滑动合并，凑出 2048。',
      'g2048.skip': '跳到游戏',
      'g2048.wonKicker': '达成目标',
      'g2048.wonText': '继续挑战更大的数字。',
      'g2048.overKicker': '无路可走',
      'g2048.overText': '得分 {score}，最大方块 {max}。',
      'g2048.helpMove': '移动',
      'g2048.helpUndo': '撤销上一步',
      'g2048.helpRestart': '重新开始',
      'g2048.annWon': '达成 2048，得分 {score}',
      'g2048.annOver': '没有可移动的方块，得分 {score}',
      'g2048.annUndo': '已撤销，分数 {score}',
      'g2048.annRestart': '重新开始',
      'g2048.annContinue': '继续游戏'
    },
    en: {
      'g2048.pageTitle': '2048 · FrontPlay',
      'g2048.tagline': 'Slide, merge, reach 2048.',
      'g2048.skip': 'Skip to game',
      'g2048.wonKicker': 'Target reached',
      'g2048.wonText': 'Keep going for a bigger tile.',
      'g2048.overKicker': 'No moves left',
      'g2048.overText': 'Score {score}, max tile {max}.',
      'g2048.helpMove': 'Move',
      'g2048.helpUndo': 'Undo last move',
      'g2048.helpRestart': 'Restart',
      'g2048.annWon': 'Reached 2048, score {score}',
      'g2048.annOver': 'No moves left, score {score}',
      'g2048.annUndo': 'Undone, score {score}',
      'g2048.annRestart': 'Restart',
      'g2048.annContinue': 'Resumed'
    }
  });

  function T(key, vars) {
    return FP.i18n.t(key, vars);
  }

  var tilesEl = document.getElementById('tiles');
  var wrap = document.getElementById('board-wrap');
  var overlay = document.getElementById('overlay');
  var overlayKicker = document.getElementById('overlay-kicker');
  var overlayTitle = document.getElementById('overlay-title');
  var overlayText = document.getElementById('overlay-text');
  var overlayBtn = document.getElementById('overlay-btn');
  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var maxTileEl = document.getElementById('max-tile');
  var undoBtn = document.getElementById('undo-btn');
  var restartBtn = document.getElementById('restart-btn');

  var state = 'playing'; // playing | won | over
  var cells = [];
  var score = 0;
  var best = FP.best.get(SLUG, 0);
  var history = null;
  var wonShown = false;
  var uid = 0;
  var timers = [];

  /* ------------------------------ 工具 ------------------------------ */
  function emptyCells() {
    var grid = [];
    for (var r = 0; r < SIZE; r++) {
      grid.push([null, null, null, null]);
    }
    return grid;
  }

  function valuesGrid() {
    return cells.map(function (row) {
      return row.map(function (tile) {
        return tile ? tile.value : 0;
      });
    });
  }

  function linesFor(dir) {
    var lines = [];
    var i;
    var k;
    if (dir === 'left' || dir === 'right') {
      for (i = 0; i < SIZE; i++) {
        var rowLine = [];
        for (k = 0; k < SIZE; k++) {
          rowLine.push([i, dir === 'left' ? k : SIZE - 1 - k]);
        }
        lines.push(rowLine);
      }
    } else {
      for (i = 0; i < SIZE; i++) {
        var colLine = [];
        for (k = 0; k < SIZE; k++) {
          colLine.push([dir === 'up' ? k : SIZE - 1 - k, i]);
        }
        lines.push(colLine);
      }
    }
    return lines;
  }

  function maxTile() {
    var max = 0;
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var tile = cells[r][c];
        if (tile && tile.value > max) max = tile.value;
      }
    }
    return max;
  }

  function hasMoves() {
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var tile = cells[r][c];
        if (!tile) return true;
        if (c + 1 < SIZE && cells[r][c + 1] && cells[r][c + 1].value === tile.value) return true;
        if (r + 1 < SIZE && cells[r + 1][c] && cells[r + 1][c].value === tile.value) return true;
      }
    }
    return false;
  }

  /* ------------------------------ 方块元素 ------------------------------ */
  function updateTileVisual(tile) {
    var value = tile.value;
    tile.el.dataset.v = String(value);
    tile.el.classList.toggle('is-high', value >= 1024);
    var digits = String(value).length;
    tile.el.dataset.digits = digits > 5 ? '5' : String(digits);
    tile.el.querySelector('.tile-num').textContent = String(value);
  }

  function createTile(value, row, col, isNew) {
    uid += 1;
    var el = document.createElement('div');
    el.className = 'tile' + (isNew ? ' is-new' : '');
    el.style.setProperty('--row', String(row));
    el.style.setProperty('--col', String(col));
    el.innerHTML = '<div class="tile-inner"><span class="tile-num"></span></div>';
    var tile = { id: uid, value: value, row: row, col: col, el: el };
    updateTileVisual(tile);
    tilesEl.appendChild(el);
    return tile;
  }

  function moveTile(tile, row, col) {
    tile.row = row;
    tile.col = col;
    tile.el.style.setProperty('--row', String(row));
    tile.el.style.setProperty('--col', String(col));
  }

  function clearTimers() {
    timers.forEach(function (id) {
      window.clearTimeout(id);
    });
    timers = [];
  }

  function addRandomTile() {
    var empty = [];
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (!cells[r][c]) empty.push([r, c]);
      }
    }
    if (!empty.length) return null;
    var pos = empty[Math.floor(Math.random() * empty.length)];
    var value = Math.random() < 0.9 ? 2 : 4;
    var tile = createTile(value, pos[0], pos[1], true);
    cells[pos[0]][pos[1]] = tile;
    return tile;
  }

  function rebuild(values) {
    clearTimers();
    tilesEl.innerHTML = '';
    cells = emptyCells();
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (values[r][c]) {
          cells[r][c] = createTile(values[r][c], r, c, false);
        }
      }
    }
  }

  /* ------------------------------ 界面状态 ------------------------------ */
  function updateStats() {
    scoreEl.textContent = FP.fmt(score);
    bestEl.textContent = FP.fmt(best);
    maxTileEl.textContent = String(maxTile());
    undoBtn.disabled = !history;
  }

  function showOverlay(kind) {
    overlay.hidden = false;
    if (kind === 'won') {
      overlayKicker.textContent = T('g2048.wonKicker');
      overlayTitle.textContent = '2048';
      overlayText.textContent = T('g2048.wonText');
      overlayBtn.textContent = T('btn.continue');
      overlayBtn.dataset.action = 'continue';
    } else {
      overlayKicker.textContent = T('g2048.overKicker');
      overlayTitle.textContent = T('overlay.overTitle');
      overlayText.textContent = T('g2048.overText', { score: score, max: maxTile() });
      overlayBtn.textContent = T('btn.again');
      overlayBtn.dataset.action = 'restart';
    }
  }

  /* ------------------------------ 核心流程 ------------------------------ */
  function reset() {
    clearTimers();
    tilesEl.innerHTML = '';
    cells = emptyCells();
    score = 0;
    history = null;
    wonShown = false;
    state = 'playing';
    overlay.hidden = true;
    addRandomTile();
    addRandomTile();
    updateStats();
  }

  function move(dir) {
    if (state !== 'playing') return;

    var lines = linesFor(dir);
    var before = { values: valuesGrid(), score: score };
    var nextCells = emptyCells();
    var moved = false;
    var gained = 0;
    var mergedList = [];

    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var existing = cells[r][c];
        if (existing) {
          existing.el.classList.remove('is-new', 'is-pop');
        }
      }
    }

    lines.forEach(function (line) {
      var list = [];
      for (var k = 0; k < SIZE; k++) {
        var tile = cells[line[k][0]][line[k][1]];
        if (tile) list.push(tile);
      }

      var target = 0;
      var i = 0;
      while (i < list.length) {
        var cur = list[i];
        var next = list[i + 1];
        var pos = line[target];

        if (next && next.value === cur.value) {
          var mergedValue = cur.value * 2;
          moveTile(cur, pos[0], pos[1]);
          moveTile(next, pos[0], pos[1]);
          cur.value = mergedValue;
          next.el.classList.add('is-absorbed');
          (function (dead) {
            var id = window.setTimeout(function () {
              if (dead.el.parentNode) dead.el.parentNode.removeChild(dead.el);
            }, ANIM_MS);
            timers.push(id);
          })(next);
          nextCells[pos[0]][pos[1]] = cur;
          mergedList.push(cur);
          gained += mergedValue;
          moved = true;
          target += 1;
          i += 2;
        } else {
          if (cur.row !== pos[0] || cur.col !== pos[1]) moved = true;
          moveTile(cur, pos[0], pos[1]);
          nextCells[pos[0]][pos[1]] = cur;
          target += 1;
          i += 1;
        }
      }
    });

    if (!moved) return;

    cells = nextCells;
    history = before;

    if (gained) {
      score += gained;
      if (score > best) {
        best = score;
        FP.best.submit(SLUG, score);
      }
    }

    mergedList.forEach(function (tile) {
      updateTileVisual(tile);
      tile.el.classList.remove('is-pop');
      void tile.el.offsetWidth;
      tile.el.classList.add('is-pop');
    });

    if (gained) FP.sfx.eat();
    else FP.sfx.move();

    addRandomTile();
    updateStats();

    if (!wonShown && maxTile() >= 2048) {
      wonShown = true;
      state = 'won';
      showOverlay('won');
      FP.sfx.win();
      FP.announce(T('g2048.annWon', { score: score }));
      return;
    }

    if (!hasMoves()) {
      state = 'over';
      showOverlay('over');
      FP.sfx.over();
      FP.announce(T('g2048.annOver', { score: score }));
    }
  }

  function undo() {
    if (!history) return;
    state = 'playing';
    overlay.hidden = true;
    score = history.score;
    var values = history.values;
    history = null;
    rebuild(values);
    updateStats();
    FP.sfx.tap();
    FP.announce(T('g2048.annUndo', { score: score }));
  }

  /* ------------------------------ 事件 ------------------------------ */
  overlayBtn.addEventListener('click', function () {
    if (overlayBtn.dataset.action === 'continue') {
      state = 'playing';
      overlay.hidden = true;
      FP.sfx.tap();
      FP.announce(T('g2048.annContinue'));
    } else {
      reset();
      FP.sfx.tap();
      FP.announce(T('g2048.annRestart'));
    }
    overlayBtn.blur();
  });

  undoBtn.addEventListener('click', function () {
    undo();
    undoBtn.blur();
  });

  restartBtn.addEventListener('click', function () {
    reset();
    FP.sfx.tap();
    FP.announce(T('g2048.annRestart'));
    restartBtn.blur();
  });

  var KEY_DIRS = {
    arrowup: 'up',
    arrowdown: 'down',
    arrowleft: 'left',
    arrowright: 'right',
    w: 'up',
    s: 'down',
    a: 'left',
    d: 'right'
  };

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    var key = e.key.toLowerCase();
    var nativeControl = tag === 'BUTTON' || tag === 'A';

    if (key === ' ' || key === 'spacebar' || key === 'enter') {
      if (nativeControl) return;
      if (state === 'won' || state === 'over') {
        e.preventDefault();
        overlayBtn.click();
      }
      return;
    }
    if (key === 'u') {
      e.preventDefault();
      undo();
      return;
    }
    if (key === 'r') {
      e.preventDefault();
      reset();
      FP.sfx.tap();
      FP.announce(T('g2048.annRestart'));
      return;
    }
    var dir = KEY_DIRS[key];
    if (dir) {
      e.preventDefault();
      move(dir);
    }
  });

  FP.swipe(
    wrap,
    function (dir) {
      move(dir);
    },
    { threshold: 22 }
  );

  window.addEventListener('frontplay:langchange', function () {
    if (!overlay.hidden) {
      showOverlay(state === 'won' ? 'won' : 'over');
    }
  });

  /* ------------------------------ 启动 ------------------------------ */
  reset();
})();

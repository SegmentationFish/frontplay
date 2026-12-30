/* ==========================================================================
   俄罗斯方块
   10 × 20 棋盘，7-bag 随机，简化墙踢，暂存、预览、幽灵落点、消行计分
   ========================================================================== */
(function () {
  'use strict';

  var FP = window.FrontPlay;
  var SLUG = 'tetris';
  var COLS = 10;
  var ROWS = 20;

  FP.i18n.register({
    zh: {
      'tetris.pageTitle': '俄罗斯方块 · FrontPlay',
      'tetris.title': '俄罗斯方块',
      'tetris.tagline': '消除整行，坚持得更久。',
      'tetris.skip': '跳到游戏',
      'tetris.overText': '得分 {score}，消行 {lines}。',
      'tetris.canvas': '俄罗斯方块棋盘，分数 {score}，消行 {lines}，等级 {level}',
      'tetris.helpMove': '左右移动',
      'tetris.helpRotate': '旋转',
      'tetris.helpDrop': '软降 / 硬降',
      'tetris.helpHold': '暂存',
      'tetris.helpPause': '暂停',
      'tetris.keySpace': '空格',
      'tetris.padHold': '暂存',
      'tetris.padRotate': '旋转',
      'tetris.padHard': '硬降',
      'tetris.padLeft': '左',
      'tetris.padDown': '下',
      'tetris.padRight': '右',
      'tetris.annStart': '开始',
      'tetris.annPaused': '已暂停',
      'tetris.annResumed': '继续',
      'tetris.annRestart': '重新开始',
      'tetris.annLevel': '等级 {level}',
      'tetris.annClear': '消除 {n} 行，得分 {score}',
      'tetris.annOver': '游戏结束，得分 {score}'
    },
    en: {
      'tetris.pageTitle': 'Tetris · FrontPlay',
      'tetris.title': 'Tetris',
      'tetris.tagline': 'Clear lines and keep going.',
      'tetris.skip': 'Skip to game',
      'tetris.overText': 'Score {score}, {lines} lines.',
      'tetris.canvas': 'Tetris board, score {score}, {lines} lines, level {level}',
      'tetris.helpMove': 'Move',
      'tetris.helpRotate': 'Rotate',
      'tetris.helpDrop': 'Soft / hard drop',
      'tetris.helpHold': 'Hold',
      'tetris.helpPause': 'Pause',
      'tetris.keySpace': 'Space',
      'tetris.padHold': 'Hold',
      'tetris.padRotate': 'Rotate',
      'tetris.padHard': 'Drop',
      'tetris.padLeft': 'Left',
      'tetris.padDown': 'Down',
      'tetris.padRight': 'Right',
      'tetris.annStart': 'Start',
      'tetris.annPaused': 'Paused',
      'tetris.annResumed': 'Resumed',
      'tetris.annRestart': 'Restart',
      'tetris.annLevel': 'Level {level}',
      'tetris.annClear': 'Cleared {n} lines, score {score}',
      'tetris.annOver': 'Game over, score {score}'
    }
  });

  function T(key, vars) {
    return FP.i18n.t(key, vars);
  }

  var SHAPES = {
    I: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0]
    ],
    J: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0]
    ],
    L: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0]
    ],
    O: [
      [1, 1],
      [1, 1]
    ],
    S: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0]
    ],
    T: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0]
    ],
    Z: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0]
    ]
  };

  var COLOR_VARS = {
    I: '--tone-6',
    J: '--tone-2',
    L: '--tone-1',
    O: '--tone-4',
    S: '--tone-3',
    T: '--tone-5',
    Z: '--tone-7'
  };

  var KICKS = [
    [0, 0],
    [-1, 0],
    [1, 0],
    [-2, 0],
    [2, 0],
    [0, -1],
    [-1, -1],
    [1, -1]
  ];
  var SCORE_TABLE = [0, 100, 300, 500, 800];
  var SPEEDS = [800, 720, 630, 550, 470, 380, 300, 220, 160, 120, 100, 85, 70];

  var canvas = document.getElementById('board');
  var wrap = document.getElementById('board-wrap');
  var ctx = canvas.getContext('2d');
  var holdCanvas = document.getElementById('hold');
  var nextCanvas = document.getElementById('next');
  var overlay = document.getElementById('overlay');
  var overlayKicker = document.getElementById('overlay-kicker');
  var overlayTitle = document.getElementById('overlay-title');
  var overlayText = document.getElementById('overlay-text');
  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var linesEl = document.getElementById('lines');
  var levelEl = document.getElementById('level');
  var primaryBtn = document.getElementById('primary-btn');
  var restartBtn = document.getElementById('restart-btn');

  var state = 'idle'; // idle | running | paused | over
  var board = [];
  var piece = null;
  var holdType = null;
  var holdUsed = false;
  var bag = [];
  var nextQueue = [];
  var score = 0;
  var lines = 0;
  var level = 1;
  var best = FP.best.get(SLUG, 0);
  var boardSize = 0;
  var lastTime = 0;
  var acc = 0;
  var colors = {};
  var dirty = true;

  /* ------------------------------ 工具 ------------------------------ */
  function refreshColors() {
    colors = {};
    Object.keys(COLOR_VARS).forEach(function (type) {
      colors[type] = FP.cssVar(COLOR_VARS[type], '#888888');
    });
    colors.board = FP.cssVar('--board', '#0c0b0a');
    colors.line = FP.cssVar('--board-line', '#2a2722');
  }

  function roundRect(context, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + w, y, x + w, y + h, radius);
    context.arcTo(x + w, y + h, x, y + h, radius);
    context.arcTo(x, y + h, x, y, radius);
    context.arcTo(x, y, x + w, y, radius);
    context.closePath();
  }

  function emptyBoard() {
    var rows = [];
    for (var y = 0; y < ROWS; y++) {
      rows.push(new Array(COLS).fill(null));
    }
    return rows;
  }

  function cellsOf(type) {
    var m = SHAPES[type];
    var out = [];
    for (var y = 0; y < m.length; y++) {
      for (var x = 0; x < m[y].length; x++) {
        if (m[y][x]) out.push([x, y]);
      }
    }
    return out;
  }

  function drawBlock(context, px, py, size, color, ghost) {
    var inset = Math.max(1, size * 0.06);
    var s = size - inset * 2;
    var r = Math.max(2, size * 0.16);
    if (ghost) {
      context.save();
      context.globalAlpha = 0.34;
      context.strokeStyle = color;
      context.lineWidth = Math.max(1.5, size * 0.09);
      roundRect(context, px + inset + 1, py + inset + 1, s - 2, s - 2, r);
      context.stroke();
      context.restore();
      return;
    }
    context.fillStyle = color;
    roundRect(context, px + inset, py + inset, s, s, r);
    context.fill();
    context.save();
    context.globalAlpha = 0.24;
    context.fillStyle = '#ffffff';
    roundRect(context, px + inset + s * 0.15, py + inset + s * 0.13, s * 0.7, s * 0.13, s * 0.06);
    context.fill();
    context.restore();
  }

  /* ------------------------------ 绘制 ------------------------------ */
  function resize() {
    var w = wrap.clientWidth;
    if (!w) return;
    boardSize = w;
    var dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(w * 2 * dpr);
    drawMinis();
    draw();
  }

  function draw() {
    if (!boardSize) return;
    var dpr = window.devicePixelRatio || 1;
    var w = boardSize;
    var h = w * 2;
    var cell = w / COLS;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = colors.board || '#0c0b0a';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = colors.line || '#2a2722';
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = 1; gx < COLS; gx++) {
      var px = Math.round(gx * cell) + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
    }
    for (var gy = 1; gy < ROWS; gy++) {
      var py = Math.round(gy * cell) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        var type = board[y] && board[y][x];
        if (type) drawBlock(ctx, x * cell, y * cell, cell, colors[type]);
      }
    }

    if (piece) {
      var ghostY = piece.y;
      while (!collides(piece.matrix, piece.x, ghostY + 1)) ghostY += 1;

      for (var my = 0; my < piece.matrix.length; my++) {
        for (var mx = 0; mx < piece.matrix[my].length; mx++) {
          if (!piece.matrix[my][mx]) continue;
          var gby = ghostY + my;
          if (gby >= 0 && gby < ROWS) {
            drawBlock(ctx, (piece.x + mx) * cell, gby * cell, cell, colors[piece.type], true);
          }
        }
      }
      for (var cy = 0; cy < piece.matrix.length; cy++) {
        for (var cx = 0; cx < piece.matrix[cy].length; cx++) {
          if (!piece.matrix[cy][cx]) continue;
          var by = piece.y + cy;
          if (by >= 0 && by < ROWS) {
            drawBlock(ctx, (piece.x + cx) * cell, by * cell, cell, colors[piece.type]);
          }
        }
      }
    }
  }

  function drawMiniCanvas(el, types) {
    var dpr = window.devicePixelRatio || 1;
    var cssW = el.clientWidth || 72;
    var cssH = el.clientHeight || 48;
    el.width = Math.round(cssW * dpr);
    el.height = Math.round(cssH * dpr);
    var c = el.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, cssW, cssH);
    var slot = cssW / types.length;

    types.forEach(function (type, index) {
      if (!type) return;
      var cells = cellsOf(type);
      var minX = 99;
      var maxX = -99;
      var minY = 99;
      var maxY = -99;
      cells.forEach(function (p) {
        if (p[0] < minX) minX = p[0];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] < minY) minY = p[1];
        if (p[1] > maxY) maxY = p[1];
      });
      var cw = maxX - minX + 1;
      var ch = maxY - minY + 1;
      var size = Math.min((slot - 12) / cw, (cssH - 12) / ch, 11);
      var ox = index * slot + (slot - cw * size) / 2 - minX * size;
      var oy = (cssH - ch * size) / 2 - minY * size;
      cells.forEach(function (p) {
        drawBlock(c, ox + p[0] * size, oy + p[1] * size, size, colors[type]);
      });
    });
  }

  function drawMinis() {
    drawMiniCanvas(holdCanvas, [holdType]);
    drawMiniCanvas(nextCanvas, nextQueue);
  }

  /* ------------------------------ 状态显示 ------------------------------ */
  function updateStats() {
    scoreEl.textContent = FP.fmt(score);
    bestEl.textContent = FP.fmt(best);
    linesEl.textContent = String(lines);
    levelEl.textContent = String(level);
    canvas.setAttribute(
      'aria-label',
      T('tetris.canvas', { score: score, lines: lines, level: level })
    );
  }

  function setOverlay(kind) {
    if (!kind) {
      overlay.hidden = true;
      return;
    }
    overlay.hidden = false;
    if (kind === 'idle') {
      overlayKicker.textContent = T('overlay.ready');
      overlayTitle.textContent = T('tetris.title');
      overlayText.textContent = T('overlay.startHint');
    } else if (kind === 'paused') {
      overlayKicker.textContent = T('overlay.pausedKicker');
      overlayTitle.textContent = T('overlay.pausedTitle');
      overlayText.textContent = T('overlay.pausedText', { score: score });
    } else {
      overlayKicker.textContent = T('overlay.overKicker');
      overlayTitle.textContent = T('overlay.overTitle');
      overlayText.textContent = T('tetris.overText', { score: score, lines: lines });
    }
  }

  function syncControls() {
    dirty = true;
    if (state === 'idle') {
      primaryBtn.textContent = T('btn.start');
      restartBtn.disabled = true;
      setOverlay('idle');
    } else if (state === 'running') {
      primaryBtn.textContent = T('btn.pause');
      restartBtn.disabled = false;
      setOverlay(null);
    } else if (state === 'paused') {
      primaryBtn.textContent = T('btn.resume');
      restartBtn.disabled = false;
      setOverlay('paused');
    } else {
      primaryBtn.textContent = T('btn.again');
      restartBtn.disabled = false;
      setOverlay('over');
    }
    updateStats();
  }

  /* ------------------------------ 方块逻辑 ------------------------------ */
  function refillBag() {
    bag = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];
    for (var i = bag.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = bag[i];
      bag[i] = bag[j];
      bag[j] = tmp;
    }
  }

  function nextType() {
    if (!bag.length) refillBag();
    return bag.pop();
  }

  function collides(matrix, px, py) {
    for (var y = 0; y < matrix.length; y++) {
      for (var x = 0; x < matrix[y].length; x++) {
        if (!matrix[y][x]) continue;
        var bx = px + x;
        var by = py + y;
        if (bx < 0 || bx >= COLS || by >= ROWS) return true;
        if (by >= 0 && board[by][bx]) return true;
      }
    }
    return false;
  }

  function rotateMatrix(m, dir) {
    var n = m.length;
    var out = [];
    for (var y = 0; y < n; y++) {
      out.push([]);
      for (var x = 0; x < n; x++) {
        out[y].push(dir > 0 ? m[n - 1 - x][y] : m[x][n - 1 - y]);
      }
    }
    return out;
  }

  function spawnPiece(type) {
    var matrix = SHAPES[type].map(function (row) {
      return row.slice();
    });
    var x = Math.floor((COLS - matrix.length) / 2);
    piece = { type: type, matrix: matrix, x: x, y: 0 };
    dirty = true;
    if (collides(piece.matrix, piece.x, piece.y)) {
      piece = null;
      gameOver();
    }
  }

  function spawn() {
    var type = nextQueue.shift();
    nextQueue.push(nextType());
    holdUsed = false;
    spawnPiece(type);
    drawMinis();
  }

  function addScore(points) {
    score += points;
    if (score > best) {
      best = score;
      FP.best.submit(SLUG, score);
    }
    updateStats();
  }

  function clearLines() {
    var cleared = 0;
    for (var y = ROWS - 1; y >= 0; y--) {
      var full = true;
      for (var x = 0; x < COLS; x++) {
        if (!board[y][x]) {
          full = false;
          break;
        }
      }
      if (full) {
        board.splice(y, 1);
        board.unshift(new Array(COLS).fill(null));
        cleared += 1;
        y += 1;
      }
    }
    return cleared;
  }

  function lockPiece() {
    if (!piece) return;
    for (var y = 0; y < piece.matrix.length; y++) {
      for (var x = 0; x < piece.matrix[y].length; x++) {
        if (!piece.matrix[y][x]) continue;
        var by = piece.y + y;
        var bx = piece.x + x;
        if (by >= 0 && by < ROWS && bx >= 0 && bx < COLS) {
          board[by][bx] = piece.type;
        }
      }
    }
    var cleared = clearLines();
    if (cleared) {
      var gained = SCORE_TABLE[cleared] * level;
      lines += cleared;
      var nextLevel = Math.floor(lines / 10) + 1;
      addScore(gained);
      if (nextLevel !== level) {
        level = nextLevel;
        updateStats();
        FP.announce(T('tetris.annLevel', { level: level }));
      }
      FP.sfx.clear();
      FP.announce(T('tetris.annClear', { n: cleared, score: score }));
    } else {
      FP.sfx.drop();
    }
    acc = 0;
    piece = null;
    spawn();
  }

  function dropInterval() {
    return SPEEDS[Math.min(SPEEDS.length - 1, level - 1)];
  }

  function move(dx) {
    dirty = true;
    if (state !== 'running' || !piece) return;
    if (!collides(piece.matrix, piece.x + dx, piece.y)) {
      piece.x += dx;
      FP.sfx.move();
    }
  }

  function rotate(dir) {
    dirty = true;
    if (state !== 'running' || !piece) return;
    if (piece.type === 'O') return;
    var rotated = rotateMatrix(piece.matrix, dir);
    for (var i = 0; i < KICKS.length; i++) {
      var nx = piece.x + KICKS[i][0];
      var ny = piece.y + KICKS[i][1];
      if (!collides(rotated, nx, ny)) {
        piece.matrix = rotated;
        piece.x = nx;
        piece.y = ny;
        FP.sfx.move();
        return;
      }
    }
  }

  function softDrop(byInput) {
    dirty = true;
    if (state !== 'running' || !piece) return;
    if (!collides(piece.matrix, piece.x, piece.y + 1)) {
      piece.y += 1;
      acc = 0;
      if (byInput) addScore(1);
    } else {
      lockPiece();
    }
  }

  function hardDrop() {
    dirty = true;
    if (state !== 'running' || !piece) return;
    var dist = 0;
    while (!collides(piece.matrix, piece.x, piece.y + 1)) {
      piece.y += 1;
      dist += 1;
    }
    if (dist) addScore(dist * 2);
    lockPiece();
  }

  function holdPiece() {
    dirty = true;
    if (state !== 'running' || !piece || holdUsed) return;
    var current = piece.type;
    if (holdType) {
      var swap = holdType;
      holdType = current;
      spawnPiece(swap);
    } else {
      holdType = current;
      spawn();
    }
    holdUsed = true;
    drawMinis();
    FP.sfx.tap();
  }

  /* ------------------------------ 状态切换 ------------------------------ */
  function reset() {
    board = emptyBoard();
    score = 0;
    lines = 0;
    level = 1;
    holdType = null;
    holdUsed = false;
    bag = [];
    nextQueue = [nextType(), nextType(), nextType()];
    acc = 0;
    spawn();
    drawMinis();
    updateStats();
  }

  function start() {
    if (state === 'running') return;
    if (state === 'over') reset();
    state = 'running';
    acc = 0;
    lastTime = 0;
    syncControls();
    FP.sfx.tap();
    FP.announce(T('tetris.annStart'));
  }

  function pause() {
    if (state !== 'running') return;
    state = 'paused';
    syncControls();
    FP.announce(T('tetris.annPaused'));
  }

  function resume() {
    if (state !== 'paused') return;
    state = 'running';
    acc = 0;
    lastTime = 0;
    syncControls();
    FP.sfx.tap();
    FP.announce(T('tetris.annResumed'));
  }

  function restart() {
    reset();
    state = 'running';
    acc = 0;
    lastTime = 0;
    syncControls();
    FP.sfx.tap();
    FP.announce(T('tetris.annRestart'));
  }

  function gameOver() {
    state = 'over';
    piece = null;
    syncControls();
    FP.sfx.over();
    FP.announce(T('tetris.annOver', { score: score }));
  }

  /* ------------------------------ 主循环 ------------------------------ */
  function loop(now) {
    if (!lastTime) lastTime = now;
    var dt = Math.min(120, now - lastTime);
    lastTime = now;

    if (state === 'running' && piece) {
      acc += dt;
      var interval = dropInterval();
      while (acc >= interval && state === 'running') {
        acc -= interval;
        softDrop(false);
      }
    }
    if (dirty) {
      draw();
      dirty = false;
    }
    window.requestAnimationFrame(loop);
  }

  /* ------------------------------ 输入 ------------------------------ */
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    var key = e.key.toLowerCase();
    var nativeControl = tag === 'BUTTON' || tag === 'A';

    if (key === ' ' || key === 'spacebar') {
      if (nativeControl) return;
      e.preventDefault();
      if (state === 'idle' || state === 'over') start();
      else if (state === 'running') hardDrop();
      else if (state === 'paused') resume();
      return;
    }
    if (key === 'enter') {
      if (nativeControl) return;
      if (state === 'idle' || state === 'over') {
        e.preventDefault();
        start();
      }
      return;
    }
    if (key === 'p') {
      e.preventDefault();
      if (state === 'running') pause();
      else if (state === 'paused') resume();
      else if (state === 'idle' || state === 'over') start();
      return;
    }
    if (key === 'r') {
      e.preventDefault();
      restart();
      return;
    }
    if (key === 'c' || key === 'shift') {
      e.preventDefault();
      holdPiece();
      return;
    }
    if (state !== 'running') return;

    if (key === 'arrowleft' || key === 'a') {
      e.preventDefault();
      move(-1);
    } else if (key === 'arrowright' || key === 'd') {
      e.preventDefault();
      move(1);
    } else if (key === 'arrowdown' || key === 's') {
      e.preventDefault();
      softDrop(true);
    } else if (key === 'arrowup' || key === 'x' || key === 'w') {
      e.preventDefault();
      rotate(1);
    } else if (key === 'z') {
      e.preventDefault();
      rotate(-1);
    }
  });

  primaryBtn.addEventListener('click', function () {
    if (state === 'idle' || state === 'over') start();
    else if (state === 'running') pause();
    else if (state === 'paused') resume();
    primaryBtn.blur();
  });

  restartBtn.addEventListener('click', function () {
    restart();
    restartBtn.blur();
  });

  var pad = document.querySelector('.pad-tetris');
  if (pad) {
    var padHold = null;
    var padTimer = null;
    var padInterval = null;
    var padPointerAt = 0;

    var stopPadHold = function () {
      if (padTimer) {
        window.clearTimeout(padTimer);
        padTimer = null;
      }
      if (padInterval) {
        window.clearInterval(padInterval);
        padInterval = null;
      }
      padHold = null;
    };

    var padAction = function (act) {
      if (act === 'left') move(-1);
      else if (act === 'right') move(1);
      else if (act === 'down') softDrop(true);
      else if (act === 'rotate') rotate(1);
      else if (act === 'hard') hardDrop();
      else if (act === 'hold') holdPiece();
    };

    /* 触屏：按住左右/下键连续移动（延迟 180ms 后每 65ms 一次） */
    pad.addEventListener('pointerdown', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-act]') : null;
      if (!btn) return;
      var act = btn.getAttribute('data-act');
      if (act !== 'left' && act !== 'right' && act !== 'down') return;
      e.preventDefault();
      padPointerAt = Date.now();
      stopPadHold();
      padHold = act;
      padAction(act);
      padTimer = window.setTimeout(function () {
        padTimer = null;
        padInterval = window.setInterval(function () {
          if (padHold === act) padAction(act);
        }, 65);
      }, 180);
    });

    pad.addEventListener('pointerup', stopPadHold);
    pad.addEventListener('pointercancel', stopPadHold);
    pad.addEventListener('pointerleave', stopPadHold);

    pad.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-act]') : null;
      if (!btn) return;
      var act = btn.getAttribute('data-act');
      if ((act === 'left' || act === 'right' || act === 'down') && Date.now() - padPointerAt < 500) {
        return;
      }
      padAction(act);
    });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'running') pause();
  });

  window.addEventListener('frontplay:themechange', function () {
    refreshColors();
    drawMinis();
    draw();
  });

  window.addEventListener('frontplay:langchange', function () {
    syncControls();
  });

  if (window.ResizeObserver) {
    new ResizeObserver(resize).observe(wrap);
  } else {
    window.addEventListener('resize', resize);
  }

  /* ------------------------------ 启动 ------------------------------ */
  refreshColors();
  reset();
  state = 'idle';
  syncControls();
  resize();
  window.requestAnimationFrame(loop);
})();

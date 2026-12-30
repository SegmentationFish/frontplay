/* ==========================================================================
   贪吃蛇
   20 × 20 网格，方向队列防反向，逐级提速，最高分持久化
   ========================================================================== */
(function () {
  'use strict';

  var FP = window.FrontPlay;
  var SLUG = 'snake';
  var COLS = 20;
  var ROWS = 20;
  var BASE_STEP = 150;
  var MIN_STEP = 70;
  var POINTS = 10;

  var canvas = document.getElementById('board');
  var wrap = document.getElementById('board-wrap');
  var ctx = canvas.getContext('2d');
  var overlay = document.getElementById('overlay');
  var overlayKicker = document.getElementById('overlay-kicker');
  var overlayTitle = document.getElementById('overlay-title');
  var overlayText = document.getElementById('overlay-text');
  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var lengthEl = document.getElementById('length');
  var levelEl = document.getElementById('level');
  var primaryBtn = document.getElementById('primary-btn');
  var restartBtn = document.getElementById('restart-btn');

  var state = 'idle'; // idle | running | paused | over
  var snake = [];
  var dir = { x: 1, y: 0 };
  var queue = [];
  var food = null;
  var score = 0;
  var eaten = 0;
  var stepMs = BASE_STEP;
  var timer = null;
  var best = FP.best.get(SLUG, 0);
  var boardSize = 0;
  var newRecord = false;

  /* ------------------------------ 绘制工具 ------------------------------ */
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

  function resize() {
    var dpr = window.devicePixelRatio || 1;
    var w = wrap.clientWidth;
    if (!w) return;
    boardSize = w;
    var target = Math.round(w * dpr);
    if (canvas.width !== target) {
      canvas.width = target;
      canvas.height = target;
    }
    draw();
  }

  function draw() {
    if (!boardSize) return;
    var w = boardSize;
    var cell = w / COLS;
    var colors = {
      board: FP.cssVar('--board', '#e7e4da'),
      line: FP.cssVar('--board-line', '#d0cbbd'),
      body: FP.cssVar('--tone-3', '#2f7d4f'),
      head: FP.cssVar('--tone-3', '#2f7d4f'),
      ink: FP.cssVar('--tone-ink', '#ffffff'),
      food: FP.cssVar('--accent', '#b4430e')
    };

    var dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, w);

    /* 棋盘底色与细网格 */
    ctx.fillStyle = colors.board;
    ctx.fillRect(0, 0, w, w);
    ctx.strokeStyle = colors.line;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var g = 1; g < COLS; g++) {
      var pos = Math.round(g * cell) + 0.5;
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, w);
      ctx.moveTo(0, pos);
      ctx.lineTo(w, pos);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    /* 食物 */
    if (food) {
      var fx = (food.x + 0.5) * cell;
      var fy = (food.y + 0.5) * cell;
      var fr = cell * 0.3;
      ctx.fillStyle = colors.food;
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colors.ink;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(fx - fr * 0.3, fy - fr * 0.32, fr * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    /* 蛇身（由尾至头） */
    var pad = Math.max(1.5, cell * 0.07);
    var size = cell - pad * 2;
    for (var i = snake.length - 1; i >= 0; i--) {
      var seg = snake[i];
      var sx = seg.x * cell + pad;
      var sy = seg.y * cell + pad;
      var ratio = snake.length > 1 ? i / (snake.length - 1) : 0;
      ctx.globalAlpha = i === 0 ? 1 : 0.92 - ratio * 0.34;
      ctx.fillStyle = i === 0 ? colors.head : colors.body;
      roundRect(ctx, sx, sy, size, size, size * (i === 0 ? 0.32 : 0.26));
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    /* 蛇眼：跟随方向 */
    if (snake.length) {
      var head = snake[0];
      var cx = (head.x + 0.5) * cell;
      var cy = (head.y + 0.5) * cell;
      var eye = cell * 0.1;
      var offset = cell * 0.18;
      var perp = { x: -dir.y, y: dir.x };
      ctx.fillStyle = colors.ink;
      for (var s = -1; s <= 1; s += 2) {
        var ex = cx + dir.x * offset + perp.x * offset * s * 0.9;
        var ey = cy + dir.y * offset + perp.y * offset * s * 0.9;
        ctx.beginPath();
        ctx.arc(ex, ey, eye, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /* ------------------------------ 游戏状态 ------------------------------ */
  function updateStats(bumpScore) {
    scoreEl.textContent = FP.fmt(score);
    bestEl.textContent = FP.fmt(best);
    lengthEl.textContent = String(snake.length);
    levelEl.textContent = String(1 + Math.floor(eaten / 5));
    if (bumpScore) {
      scoreEl.classList.remove('is-bump');
      void scoreEl.offsetWidth;
      scoreEl.classList.add('is-bump');
    }
  }

  function setOverlay(kind) {
    if (!kind) {
      overlay.hidden = true;
      return;
    }
    overlay.hidden = false;
    if (kind === 'idle') {
      overlayKicker.textContent = '准备开始';
      overlayTitle.textContent = '贪吃蛇';
      overlayText.textContent = '点击「开始游戏」，或按空格键。';
    } else if (kind === 'paused') {
      overlayKicker.textContent = '已暂停';
      overlayTitle.textContent = '暂停中';
      overlayText.textContent = '当前分数 ' + score + '。';
    } else if (kind === 'over') {
      overlayKicker.textContent = '本局结束';
      overlayTitle.textContent = '游戏结束';
      overlayText.textContent = newRecord
        ? '得分 ' + score + '，新纪录。'
        : '得分 ' + score + '，最佳 ' + best + '。';
    }
  }

  function syncControls() {
    if (state === 'idle') {
      primaryBtn.textContent = '开始游戏';
      restartBtn.disabled = true;
      setOverlay('idle');
    } else if (state === 'running') {
      primaryBtn.textContent = '暂停';
      restartBtn.disabled = false;
      setOverlay(null);
    } else if (state === 'paused') {
      primaryBtn.textContent = '继续';
      restartBtn.disabled = false;
      setOverlay('paused');
    } else {
      primaryBtn.textContent = '再来一局';
      restartBtn.disabled = false;
      setOverlay('over');
    }
    canvas.setAttribute(
      'aria-label',
      '贪吃蛇棋盘，分数 ' + score + '，长度 ' + snake.length
    );
  }

  function clearTimer() {
    if (timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
  }

  function startTimer() {
    clearTimer();
    timer = window.setInterval(step, stepMs);
  }

  function placeFood() {
    var free = [];
    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        var occupied = false;
        for (var i = 0; i < snake.length; i++) {
          if (snake[i].x === x && snake[i].y === y) {
            occupied = true;
            break;
          }
        }
        if (!occupied) free.push({ x: x, y: y });
      }
    }
    food = free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

  function reset() {
    snake = [
      { x: 7, y: 10 },
      { x: 6, y: 10 },
      { x: 5, y: 10 }
    ];
    dir = { x: 1, y: 0 };
    queue = [];
    score = 0;
    eaten = 0;
    stepMs = BASE_STEP;
    newRecord = false;
    placeFood();
    updateStats(false);
    draw();
  }

  function start() {
    if (state === 'running') return;
    if (state === 'over') reset();
    state = 'running';
    syncControls();
    startTimer();
    FP.sfx.tap();
    FP.announce('开始');
  }

  function pause() {
    if (state !== 'running') return;
    state = 'paused';
    clearTimer();
    syncControls();
    FP.announce('已暂停');
  }

  function resume() {
    if (state !== 'paused') return;
    state = 'running';
    syncControls();
    startTimer();
    FP.sfx.tap();
    FP.announce('继续');
  }

  function restart() {
    clearTimer();
    reset();
    state = 'running';
    syncControls();
    startTimer();
    FP.sfx.tap();
    FP.announce('重新开始');
  }

  function gameOver(win) {
    clearTimer();
    state = 'over';
    updateStats(false);
    syncControls();
    if (win) {
      overlayKicker.textContent = '棋盘已满';
      overlayTitle.textContent = '全部吃完';
      overlayText.textContent = '得分 ' + score + '，新纪录。';
      FP.sfx.win();
      FP.announce('全部吃完，得分 ' + score);
    } else {
      FP.sfx.over();
      FP.announce('游戏结束，得分 ' + score + (newRecord ? '，新纪录' : ''));
    }
  }

  function step() {
    if (state !== 'running') return;

    if (queue.length) {
      var next = queue.shift();
      if (next.x !== -dir.x || next.y !== -dir.y) dir = next;
    }

    var head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
      gameOver(false);
      return;
    }

    var willGrow = food && head.x === food.x && head.y === food.y;
    var limit = willGrow ? snake.length : snake.length - 1;
    for (var i = 0; i < limit; i++) {
      if (snake[i].x === head.x && snake[i].y === head.y) {
        gameOver(false);
        return;
      }
    }

    snake.unshift(head);

    if (willGrow) {
      score += POINTS;
      eaten += 1;
      stepMs = Math.max(MIN_STEP, BASE_STEP - eaten * 4);
      if (score > best) {
        best = score;
        newRecord = true;
        FP.best.submit(SLUG, score);
      }
      FP.sfx.eat();
      placeFood();
      updateStats(true);
      startTimer();
      if (eaten % 5 === 0) FP.announce('得分 ' + score + '，等级 ' + (1 + Math.floor(eaten / 5)));
      if (!food) {
        draw();
        gameOver(true);
        return;
      }
    } else {
      snake.pop();
    }

    updateStats(false);
    draw();
  }

  function turn(dx, dy) {
    if (state === 'over' || state === 'paused') return;
    var last = queue.length ? queue[queue.length - 1] : dir;
    if (last.x === -dx && last.y === -dy) return;
    if (last.x === dx && last.y === dy) return;
    if (queue.length >= 2) return;
    queue.push({ x: dx, y: dy });
    if (state === 'idle') start();
  }

  /* ------------------------------ 输入 ------------------------------ */
  var KEY_DIRS = {
    arrowup: [0, -1],
    arrowdown: [0, 1],
    arrowleft: [-1, 0],
    arrowright: [1, 0],
    w: [0, -1],
    s: [0, 1],
    a: [-1, 0],
    d: [1, 0]
  };

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    var key = e.key.toLowerCase();
    if (key === ' ' || key === 'spacebar') {
      if (tag === 'BUTTON' || tag === 'A') return;
      e.preventDefault();
      if (state === 'idle' || state === 'over') start();
      else if (state === 'running') pause();
      else if (state === 'paused') resume();
      return;
    }
    if (key === 'r') {
      e.preventDefault();
      restart();
      return;
    }
    var vec = KEY_DIRS[key];
    if (vec) {
      e.preventDefault();
      turn(vec[0], vec[1]);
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

  var pad = document.querySelector('.pad-snake');
  if (pad) {
    pad.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-dir]') : null;
      if (!btn) return;
      var map = {
        up: [0, -1],
        down: [0, 1],
        left: [-1, 0],
        right: [1, 0]
      };
      var vec = map[btn.getAttribute('data-dir')];
      if (vec) turn(vec[0], vec[1]);
    });
  }

  FP.swipe(wrap, function (dirName) {
    if (dirName === 'up') turn(0, -1);
    else if (dirName === 'down') turn(0, 1);
    else if (dirName === 'left') turn(-1, 0);
    else if (dirName === 'right') turn(1, 0);
  }, { threshold: 20 });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'running') pause();
  });

  window.addEventListener('frontplay:themechange', draw);
  if (window.ResizeObserver) {
    new ResizeObserver(resize).observe(wrap);
  } else {
    window.addEventListener('resize', resize);
  }

  /* ------------------------------ 启动 ------------------------------ */
  reset();
  syncControls();
  resize();
})();

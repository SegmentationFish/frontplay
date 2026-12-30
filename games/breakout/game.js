/* ==========================================================================
   打砖块
   4:5 画布，挡板角度反弹，三套砖块布局循环，三条命，逐关提速
   ========================================================================== */
(function () {
  'use strict';

  var FP = window.FrontPlay;
  var SLUG = 'breakout';
  var W = 480;
  var H = 600;

  var LAYOUTS = [
    [
      '########',
      '########',
      '########',
      '########',
      '########'
    ],
    [
      '###..###',
      '########',
      '########',
      '########',
      '##....##'
    ],
    [
      '#.#.#.#.',
      '.#.#.#.#',
      '########',
      '.#.#.#.#',
      '#.#.#.#.'
    ]
  ];

  var PADDLE = { w: 88, h: 12, y: H - 38, speed: 8 };
  var BALL_R = 7;
  var LIVES = 3;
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
  var livesEl = document.getElementById('lives');
  var levelEl = document.getElementById('level');
  var primaryBtn = document.getElementById('primary-btn');
  var restartBtn = document.getElementById('restart-btn');

  var state = 'idle'; // idle | running | paused | levelclear | over
  var paddle = { x: W / 2 - PADDLE.w / 2 };
  var ball = { x: W / 2, y: 0, vx: 0, vy: 0 };
  var bricks = [];
  var bricksLeft = 0;
  var score = 0;
  var lives = LIVES;
  var level = 1;
  var best = FP.best.get(SLUG, 0);
  var keys = { left: false, right: false };
  var palette = {};
  var lastTime = 0;

  /* ------------------------------ 工具 ------------------------------ */
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function refreshPalette() {
    palette.board = FP.cssVar('--board', '#0c0b0a');
    palette.ink = FP.cssVar('--board-ink', '#ece8de');
    palette.ball = FP.cssVar('--accent', '#f08a4b');
    palette.line = FP.cssVar('--board-line', '#2a2722');
    for (var i = 1; i <= 5; i++) {
      palette['tone' + i] = FP.cssVar('--tone-' + i, '#888888');
    }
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

  function baseSpeed() {
    return Math.min(8.4, 5.2 + (level - 1) * 0.45);
  }

  function scaleVelocity(factor) {
    var speed = Math.hypot(ball.vx, ball.vy);
    if (!speed) return;
    var next = clamp(speed * factor, 4.2, 9);
    ball.vx *= next / speed;
    ball.vy *= next / speed;
  }

  /* ------------------------------ 关卡 ------------------------------ */
  function buildLevel(n) {
    var layout = LAYOUTS[(n - 1) % LAYOUTS.length];
    var rows = layout.length;
    var cols = layout[0].length;
    var marginX = 26;
    var top = 52;
    var gap = 6;
    var bw = (W - marginX * 2 - gap * (cols - 1)) / cols;
    var bh = 18;

    bricks = [];
    bricksLeft = 0;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        if (layout[r][c] !== '#') continue;
        bricks.push({
          x: marginX + c * (bw + gap),
          y: top + r * (bh + gap),
          w: bw,
          h: bh,
          tone: (r % 5) + 1,
          alive: true
        });
        bricksLeft += 1;
      }
    }
  }

  function resetBall() {
    var speed = baseSpeed();
    var angle = (Math.random() * 0.5 - 0.25);
    paddle.x = clamp(paddle.x, 0, W - PADDLE.w);
    ball.x = paddle.x + PADDLE.w / 2;
    ball.y = PADDLE.y - BALL_R - 2;
    ball.vx = speed * Math.sin(angle);
    ball.vy = -speed * Math.cos(angle);
  }

  /* ------------------------------ 绘制 ------------------------------ */
  function resize() {
    var rect = wrap.getBoundingClientRect();
    if (!rect.width) return;
    var dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    draw();
  }

  function draw() {
    if (!canvas.width) return;
    var sx = canvas.width / W;
    var sy = canvas.height / H;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    ctx.fillStyle = palette.board;
    ctx.fillRect(0, 0, W, H);

    /* 顶部细线，标记砖块区上沿 */
    ctx.fillStyle = palette.line;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(0, 40, W, 1);
    ctx.globalAlpha = 1;

    /* 砖块 */
    for (var i = 0; i < bricks.length; i++) {
      var b = bricks[i];
      if (!b.alive) continue;
      ctx.fillStyle = palette['tone' + b.tone];
      roundRect(ctx, b.x, b.y, b.w, b.h, 4);
      ctx.fill();
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, b.x + 3, b.y + 3, b.w - 6, 3.5, 1.75);
      ctx.fill();
      ctx.restore();
    }

    /* 挡板 */
    ctx.fillStyle = palette.ink;
    roundRect(ctx, paddle.x, PADDLE.y, PADDLE.w, PADDLE.h, PADDLE.h / 2);
    ctx.fill();

    /* 球 */
    ctx.fillStyle = palette.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x - BALL_R * 0.3, ball.y - BALL_R * 0.32, BALL_R * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* ------------------------------ 状态显示 ------------------------------ */
  function updateStats() {
    scoreEl.textContent = FP.fmt(score);
    bestEl.textContent = FP.fmt(best);
    livesEl.textContent = String(Math.max(0, lives));
    levelEl.textContent = String(level);
    canvas.setAttribute(
      'aria-label',
      '打砖块棋盘，第 ' + level + ' 关，分数 ' + score + '，剩余 ' + Math.max(0, lives) + ' 条命'
    );
  }

  function setOverlay(kind) {
    if (!kind) {
      overlay.hidden = true;
      return;
    }
    overlay.hidden = false;
    if (kind === 'idle') {
      overlayKicker.textContent = '准备开始';
      overlayTitle.textContent = '打砖块';
      overlayText.textContent = '点击「开始游戏」，或按空格键。';
    } else if (kind === 'paused') {
      overlayKicker.textContent = '已暂停';
      overlayTitle.textContent = '暂停中';
      overlayText.textContent = '当前分数 ' + score + '。';
    } else if (kind === 'levelclear') {
      overlayKicker.textContent = '第 ' + level + ' 关完成';
      overlayTitle.textContent = '全部击碎';
      overlayText.textContent = '得分 ' + score + '，准备下一关。';
    } else {
      overlayKicker.textContent = '本局结束';
      overlayTitle.textContent = '游戏结束';
      overlayText.textContent = '得分 ' + score + '，最佳 ' + best + '。';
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
    } else if (state === 'levelclear') {
      primaryBtn.textContent = '下一关';
      restartBtn.disabled = false;
      setOverlay('levelclear');
    } else {
      primaryBtn.textContent = '再来一局';
      restartBtn.disabled = false;
      setOverlay('over');
    }
    updateStats();
  }

  /* ------------------------------ 游戏流程 ------------------------------ */
  function addScore(points) {
    score += points;
    if (score > best) {
      best = score;
      FP.best.submit(SLUG, score);
    }
  }

  function resetGame() {
    score = 0;
    lives = LIVES;
    level = 1;
    paddle.x = W / 2 - PADDLE.w / 2;
    buildLevel(level);
    resetBall();
  }

  function start() {
    if (state === 'running') return;
    if (state === 'levelclear') {
      nextLevel();
      return;
    }
    if (state === 'idle' || state === 'over') resetGame();
    state = 'running';
    syncControls();
    FP.sfx.tap();
    FP.announce('开始');
  }

  function pause() {
    if (state !== 'running') return;
    state = 'paused';
    syncControls();
    FP.announce('已暂停');
  }

  function resume() {
    if (state !== 'paused') return;
    state = 'running';
    syncControls();
    FP.sfx.tap();
    FP.announce('继续');
  }

  function restart() {
    resetGame();
    state = 'running';
    syncControls();
    FP.sfx.tap();
    FP.announce('重新开始');
  }

  function nextLevel() {
    level += 1;
    buildLevel(level);
    resetBall();
    state = 'running';
    syncControls();
    FP.sfx.tap();
    FP.announce('第 ' + level + ' 关');
  }

  function loseLife() {
    lives -= 1;
    updateStats();
    if (lives <= 0) {
      state = 'over';
      syncControls();
      FP.sfx.over();
      FP.announce('游戏结束，得分 ' + score);
      return;
    }
    FP.sfx.over();
    resetBall();
    FP.announce('失球，剩余 ' + lives + ' 条命');
  }

  function levelClear() {
    state = 'levelclear';
    syncControls();
    FP.sfx.win();
    FP.announce('第 ' + level + ' 关完成，得分 ' + score);
  }

  /* ------------------------------ 更新 ------------------------------ */
  function update(dt) {
    if (keys.left) paddle.x -= PADDLE.speed * dt;
    if (keys.right) paddle.x += PADDLE.speed * dt;
    paddle.x = clamp(paddle.x, 0, W - PADDLE.w);

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    /* 左右与顶部墙壁 */
    if (ball.x - BALL_R < 0) {
      ball.x = BALL_R;
      ball.vx = Math.abs(ball.vx);
      FP.sfx.move();
    } else if (ball.x + BALL_R > W) {
      ball.x = W - BALL_R;
      ball.vx = -Math.abs(ball.vx);
      FP.sfx.move();
    }
    if (ball.y - BALL_R < 0) {
      ball.y = BALL_R;
      ball.vy = Math.abs(ball.vy);
      FP.sfx.move();
    }

    /* 挡板 */
    if (
      ball.vy > 0 &&
      ball.y + BALL_R >= PADDLE.y &&
      ball.y - BALL_R <= PADDLE.y + PADDLE.h &&
      ball.x >= paddle.x - BALL_R &&
      ball.x <= paddle.x + PADDLE.w + BALL_R
    ) {
      var hit = clamp((ball.x - (paddle.x + PADDLE.w / 2)) / (PADDLE.w / 2), -1, 1);
      var angle = hit * (Math.PI / 3);
      var speed = Math.hypot(ball.vx, ball.vy);
      ball.vx = speed * Math.sin(angle);
      ball.vy = -speed * Math.cos(angle);
      ball.y = PADDLE.y - BALL_R - 0.5;
      FP.sfx.move();
    }

    /* 砖块 */
    for (var i = 0; i < bricks.length; i++) {
      var b = bricks[i];
      if (!b.alive) continue;
      var nearestX = clamp(ball.x, b.x, b.x + b.w);
      var nearestY = clamp(ball.y, b.y, b.y + b.h);
      var dx = ball.x - nearestX;
      var dy = ball.y - nearestY;
      if (dx * dx + dy * dy > BALL_R * BALL_R) continue;

      b.alive = false;
      bricksLeft -= 1;
      addScore(POINTS);

      if (Math.abs(dx) > Math.abs(dy)) {
        ball.vx = dx >= 0 ? Math.abs(ball.vx) : -Math.abs(ball.vx);
      } else {
        ball.vy = dy >= 0 ? Math.abs(ball.vy) : -Math.abs(ball.vy);
      }
      scaleVelocity(1.012);
      FP.sfx.tap();
      updateStats();
      break;
    }

    /* 失球 */
    if (ball.y - BALL_R > H) {
      loseLife();
      return;
    }

    /* 过关 */
    if (bricksLeft <= 0) {
      levelClear();
    }
  }

  function loop(now) {
    if (!lastTime) lastTime = now;
    var dt = Math.min(2.5, (now - lastTime) / 16.667);
    lastTime = now;

    if (state === 'running') update(dt);
    draw();
    window.requestAnimationFrame(loop);
  }

  /* ------------------------------ 输入 ------------------------------ */
  function pointerToPaddle(clientX) {
    var rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    var x = ((clientX - rect.left) / rect.width) * W;
    paddle.x = clamp(x - PADDLE.w / 2, 0, W - PADDLE.w);
  }

  wrap.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'mouse' || e.buttons || e.pressure > 0 || e.pointerType === 'touch' || e.pointerType === 'pen') {
      pointerToPaddle(e.clientX);
    }
  });

  wrap.addEventListener('pointerdown', function (e) {
    pointerToPaddle(e.clientX);
  });

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    var key = e.key.toLowerCase();
    var nativeControl = tag === 'BUTTON' || tag === 'A';

    if (key === 'arrowleft' || key === 'a') {
      e.preventDefault();
      keys.left = true;
      return;
    }
    if (key === 'arrowright' || key === 'd') {
      e.preventDefault();
      keys.right = true;
      return;
    }
    if (key === ' ' || key === 'spacebar') {
      if (nativeControl) return;
      e.preventDefault();
      if (state === 'idle' || state === 'over') start();
      else if (state === 'running') pause();
      else if (state === 'paused') resume();
      else if (state === 'levelclear') nextLevel();
      return;
    }
    if (key === 'enter') {
      if (nativeControl) return;
      if (state === 'idle' || state === 'over' || state === 'levelclear') {
        e.preventDefault();
        start();
      }
      return;
    }
    if (key === 'p') {
      e.preventDefault();
      if (state === 'running') pause();
      else if (state === 'paused') resume();
      return;
    }
    if (key === 'r') {
      e.preventDefault();
      restart();
    }
  });

  document.addEventListener('keyup', function (e) {
    var key = e.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') keys.left = false;
    if (key === 'arrowright' || key === 'd') keys.right = false;
  });

  window.addEventListener('blur', function () {
    keys.left = false;
    keys.right = false;
  });

  primaryBtn.addEventListener('click', function () {
    if (state === 'idle' || state === 'over') start();
    else if (state === 'running') pause();
    else if (state === 'paused') resume();
    else if (state === 'levelclear') nextLevel();
    primaryBtn.blur();
  });

  restartBtn.addEventListener('click', function () {
    restart();
    restartBtn.blur();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'running') pause();
  });

  window.addEventListener('frontplay:themechange', function () {
    refreshPalette();
    draw();
  });

  if (window.ResizeObserver) {
    new ResizeObserver(resize).observe(wrap);
  } else {
    window.addEventListener('resize', resize);
  }

  /* ------------------------------ 启动 ------------------------------ */
  refreshPalette();
  resetGame();
  state = 'idle';
  syncControls();
  resize();
  window.requestAnimationFrame(loop);
})();

/* ==========================================================================
   贪吃蛇 HD
   无限地图：相机跟随、平滑胶囊蛇、四种食物成长、升级、闪电加速与无敌道具、粒子、虚拟摇杆
   颜色取自设计令牌，随明暗主题切换
   ========================================================================== */
(function () {
  'use strict';

  var FP = window.FrontPlay;
  var SLUG = 'snake-hd';

  FP.i18n.register({
    zh: {
      'snakeHd.pageTitle': '贪吃蛇 HD · FrontPlay',
      'snakeHd.title': '贪吃蛇 HD',
      'snakeHd.tagline': '无限地图，吃大、升级、开道具。',
      'snakeHd.skip': '跳到游戏',
      'snakeHd.note': '拖动屏幕或按方向键转向；吃食物成长，拾取道具加速或无敌。',
      'snakeHd.overText': '得分 {score}，最佳 {best}。',
      'snakeHd.boost': '加速',
      'snakeHd.invincible': '无敌',
      'snakeHd.helpTurn': '转向',
      'snakeHd.keysTurn': '摇杆 / 方向键',
      'snakeHd.helpPause': '暂停或继续',
      'snakeHd.keySpace': '空格',
      'snakeHd.helpRestart': '重新开始',
      'snakeHd.helpPower': '闪电加速 6 秒，星形无敌 7 秒',
      'snakeHd.annStart': '开始',
      'snakeHd.annPaused': '已暂停',
      'snakeHd.annResumed': '继续',
      'snakeHd.annRestart': '重新开始',
      'snakeHd.annLevel': '等级 {level}',
      'snakeHd.annBoost': '加速',
      'snakeHd.annInv': '无敌'
    },
    en: {
      'snakeHd.pageTitle': 'Snake HD · FrontPlay',
      'snakeHd.title': 'Snake HD',
      'snakeHd.tagline': 'Endless field. Grow, level up, grab power-ups.',
      'snakeHd.skip': 'Skip to game',
      'snakeHd.note': 'Drag anywhere or use the arrow keys to steer. Eat to grow, grab power-ups to boost or shield.',
      'snakeHd.overText': 'Score {score}, best {best}.',
      'snakeHd.boost': 'Boost',
      'snakeHd.invincible': 'Shield',
      'snakeHd.helpTurn': 'Steer',
      'snakeHd.keysTurn': 'Joystick / arrows',
      'snakeHd.helpPause': 'Pause or resume',
      'snakeHd.keySpace': 'Space',
      'snakeHd.helpRestart': 'Restart',
      'snakeHd.helpPower': 'Lightning boosts 6s, star shields 7s',
      'snakeHd.annStart': 'Start',
      'snakeHd.annPaused': 'Paused',
      'snakeHd.annResumed': 'Resumed',
      'snakeHd.annRestart': 'Restart',
      'snakeHd.annLevel': 'Level {level}',
      'snakeHd.annBoost': 'Boost',
      'snakeHd.annInv': 'Shield'
    }
  });

  function T(key, vars) {
    return FP.i18n.t(key, vars);
  }

  var els = {
    wrap: document.getElementById('board-wrap'),
    canvas: document.getElementById('board'),
    overlay: document.getElementById('overlay'),
    overlayKicker: document.getElementById('overlay-kicker'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayText: document.getElementById('overlay-text'),
    score: document.getElementById('score'),
    best: document.getElementById('best'),
    level: document.getElementById('level'),
    length: document.getElementById('length'),
    xpBar: document.getElementById('xp-bar'),
    xpFill: document.getElementById('xp-fill'),
    xpText: document.getElementById('xp-text'),
    powerRow: document.getElementById('power-row'),
    powerBoost: document.getElementById('power-boost'),
    powerInv: document.getElementById('power-inv'),
    primaryBtn: document.getElementById('primary-btn'),
    restartBtn: document.getElementById('restart-btn')
  };

  var ctx = els.canvas.getContext('2d');
  var TAU = Math.PI * 2;
  var W = 0;
  var H = 0;
  var DPR = 1;

  var FOOD_TYPES = [
    { r: 6, exp: 1, tone: 6 },
    { r: 10, exp: 3, tone: 2 },
    { r: 15, exp: 8, tone: 5 },
    { r: 21, exp: 20, tone: 4 }
  ];
  var FOOD_WEIGHTS = [0.52, 0.27, 0.16, 0.05];
  var POWER_TYPES = {
    lightning: { dur: 6 },
    invincible: { dur: 7 }
  };

  /* ------------------------------ 状态 ------------------------------ */
  var status = 'idle'; // idle | running | paused
  var score = 0;
  var level = 1;
  var exp = 0;
  var expNeed = 12;
  var time = 0;
  var best = FP.best.get(SLUG, 0);
  var lastEatSfx = -1;

  var snake = {
    x: 0,
    y: 0,
    angle: 0,
    targetAngle: 0,
    radius: 12,
    length: 150,
    baseSpeed: 250,
    path: [],
    boostTimer: 0,
    invTimer: 0
  };
  var foods = [];
  var powerups = [];
  var particles = [];
  var foodTimer = 0;
  var powerTimer = 3;
  var cam = { x: 0, y: 0 };
  var joy = {
    active: false,
    pointerId: null,
    defaultX: 100,
    defaultY: 300,
    baseX: 100,
    baseY: 300,
    knobX: 100,
    knobY: 300,
    radius: 60,
    knobR: 26
  };
  var keys = {};
  var palette = {};
  var hudCache = {};
  var lastTime = 0;

  /* ------------------------------ 颜色工具 ------------------------------ */
  function hexToRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n) || h.length < 6) return [128, 128, 128];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgba(hex, a) {
    var c = hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }

  function shade(hex, k) {
    var c = hexToRgb(hex);
    return (
      'rgb(' +
      Math.round(Math.min(255, c[0] * k)) + ',' +
      Math.round(Math.min(255, c[1] * k)) + ',' +
      Math.round(Math.min(255, c[2] * k)) + ')'
    );
  }

  function refreshPalette() {
    palette.board = FP.cssVar('--board', '#e7e4da');
    palette.line = FP.cssVar('--board-line', '#d0cbbd');
    palette.ink = FP.cssVar('--board-ink', '#2a2823');
    palette.snake = FP.cssVar('--tone-3', '#2f7d4f');
    palette.accent = FP.cssVar('--accent', '#b4430e');
    palette.tones = [];
    for (var i = 1; i <= 8; i++) palette.tones.push(FP.cssVar('--tone-' + i, '#888888'));
  }

  function foodColor(f) {
    return palette.tones[(f.tone || 1) - 1];
  }

  function powerColor(type) {
    return type === 'invincible' ? palette.tones[1] : palette.tones[3];
  }

  /* ------------------------------ 工具 ------------------------------ */
  function dist(ax, ay, bx, by) {
    var dx = ax - bx;
    var dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function angDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    return d;
  }

  function viewLeft() {
    return cam.x - 120;
  }
  function viewRight() {
    return cam.x + W + 120;
  }
  function viewTop() {
    return cam.y - 120;
  }
  function viewBottom() {
    return cam.y + H + 120;
  }
  function sx(x) {
    return x - cam.x;
  }
  function sy(y) {
    return y - cam.y;
  }

  /* ------------------------------ 尺寸 ------------------------------ */
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = els.wrap.clientWidth;
    H = els.wrap.clientHeight;
    if (!W || !H) return;
    els.canvas.width = Math.round(W * DPR);
    els.canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    joy.radius = Math.max(46, Math.min(64, W * 0.14));
    joy.knobR = joy.radius * 0.44;
    joy.defaultX = Math.min(96, W * 0.18);
    joy.defaultY = H - Math.min(104, H * 0.2);
    if (!joy.active) {
      joy.baseX = joy.defaultX;
      joy.baseY = joy.defaultY;
      joy.knobX = joy.baseX;
      joy.knobY = joy.baseY;
    }
  }

  /* ------------------------------ 重置 ------------------------------ */
  function reset() {
    score = 0;
    level = 1;
    exp = 0;
    expNeed = 12;
    time = 0;
    lastEatSfx = -1;

    snake.x = 0;
    snake.y = 0;
    snake.angle = Math.random() < 0.5 ? 0 : Math.PI;
    snake.targetAngle = snake.angle;
    snake.radius = 12;
    snake.length = 150;
    snake.baseSpeed = 250;
    snake.boostTimer = 0;
    snake.invTimer = 0;
    snake.path = [];
    var dx = Math.cos(snake.angle);
    var dy = Math.sin(snake.angle);
    for (var i = 0; i < 42; i++) {
      snake.path.push({ x: snake.x - dx * i * 4, y: snake.y - dy * i * 4 });
    }

    cam.x = snake.x - W / 2;
    cam.y = snake.y - H / 2;

    foods.length = 0;
    powerups.length = 0;
    particles.length = 0;
    for (var k = 0; k < 26; k++) spawnFood();
    foodTimer = 0;
    powerTimer = 3;

    joy.active = false;
    joy.pointerId = null;
    joy.baseX = joy.defaultX;
    joy.baseY = joy.defaultY;
    joy.knobX = joy.baseX;
    joy.knobY = joy.baseY;

    hudCache = {};
  }

  /* ------------------------------ 生成 ------------------------------ */
  function spawnFood() {
    var roll = Math.random();
    var idx = 0;
    var acc = 0;
    for (var i = 0; i < FOOD_WEIGHTS.length; i++) {
      acc += FOOD_WEIGHTS[i];
      if (roll < acc) {
        idx = i;
        break;
      }
    }
    var t = FOOD_TYPES[idx];
    var pad = t.r + 26;

    for (var attempt = 0; attempt < 40; attempt++) {
      var cx = snake.x + rand(-W * 0.75, W * 0.75);
      var cy = snake.y + rand(-H * 0.75, H * 0.75);
      var x = clamp(cx, viewLeft() + pad, viewRight() - pad);
      var y = clamp(cy, viewTop() + pad, viewBottom() - pad);

      if (dist(x, y, snake.x, snake.y) < 100) continue;

      var ok = true;
      for (var j = 0; j < foods.length; j++) {
        if (dist(x, y, foods[j].x, foods[j].y) < foods[j].r + t.r + 14) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      foods.push({ x: x, y: y, r: t.r, exp: t.exp, tone: t.tone, phase: rand(0, TAU) });
      return;
    }
  }

  function spawnPowerup() {
    if (powerups.length >= 3) return;
    var type = Math.random() < 0.5 ? 'lightning' : 'invincible';
    var r = 18;

    for (var attempt = 0; attempt < 40; attempt++) {
      var cx = snake.x + rand(-W * 0.6, W * 0.6);
      var cy = snake.y + rand(-H * 0.6, H * 0.6);
      var x = clamp(cx, viewLeft() + r + 30, viewRight() - r - 30);
      var y = clamp(cy, viewTop() + r + 30, viewBottom() - r - 30);

      if (dist(x, y, snake.x, snake.y) < 130) continue;

      var ok = true;
      for (var j = 0; j < powerups.length; j++) {
        if (dist(x, y, powerups[j].x, powerups[j].y) < 90) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      powerups.push({ x: x, y: y, r: r, type: type, phase: rand(0, TAU), life: 14 });
      return;
    }
  }

  function burst(x, y, col, n, power) {
    var p = power || 1;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU;
      var s = rand(70, 260) * p;
      var life = rand(0.35, 0.85);
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: life,
        maxLife: life,
        r: rand(1.8, 4.5),
        col: col
      });
    }
  }

  /* ------------------------------ 更新 ------------------------------ */
  function trimPath() {
    var p = snake.path;
    var acc = 0;
    for (var i = 0; i < p.length - 1; i++) {
      var d = dist(p[i].x, p[i].y, p[i + 1].x, p[i + 1].y);
      if (d < 1e-6) continue;
      if (acc + d >= snake.length) {
        var t = (snake.length - acc) / d;
        var ex = p[i].x + (p[i + 1].x - p[i].x) * t;
        var ey = p[i].y + (p[i + 1].y - p[i].y) * t;
        p.length = i + 1;
        p.push({ x: ex, y: ey });
        return;
      }
      acc += d;
    }
  }

  function keyboardTurn() {
    if (joy.active) return;
    var dx = 0;
    var dy = 0;
    if (keys['ArrowLeft'] || keys['a'] || keys['A']) dx -= 1;
    if (keys['ArrowRight'] || keys['d'] || keys['D']) dx += 1;
    if (keys['ArrowUp'] || keys['w'] || keys['W']) dy -= 1;
    if (keys['ArrowDown'] || keys['s'] || keys['S']) dy += 1;
    if (dx || dy) snake.targetAngle = Math.atan2(dy, dx);
  }

  function updateSnake(dt) {
    keyboardTurn();
    var d = angDiff(snake.targetAngle, snake.angle);
    var maxTurn = 14 * dt;
    snake.angle += clamp(d, -maxTurn, maxTurn);

    var sp = snake.baseSpeed;
    if (snake.boostTimer > 0) sp *= 1.75;

    snake.x += Math.cos(snake.angle) * sp * dt;
    snake.y += Math.sin(snake.angle) * sp * dt;

    snake.path.unshift({ x: snake.x, y: snake.y });
    trimPath();

    if (snake.boostTimer > 0) snake.boostTimer = Math.max(0, snake.boostTimer - dt);
    if (snake.invTimer > 0) snake.invTimer = Math.max(0, snake.invTimer - dt);
  }

  function updateCamera(dt) {
    var k = 1 - Math.exp(-10 * dt);
    cam.x += (snake.x - W / 2 - cam.x) * k;
    cam.y += (snake.y - H / 2 - cam.y) * k;
  }

  function recomputeStats() {
    snake.radius = 12 + Math.min(12, (level - 1) * 0.9);
    snake.baseSpeed = Math.min(400, 250 + (level - 1) * 7);
  }

  function eatFood(f) {
    score += f.exp;
    exp += f.exp;
    snake.length += f.exp * 3;
    if (score > best) {
      best = score;
      FP.best.submit(SLUG, score);
    }

    burst(f.x, f.y, foodColor(f), 8 + f.exp * 2, 0.6 + f.exp * 0.06);
    if (time - lastEatSfx > 0.06) {
      lastEatSfx = time;
      FP.sfx.eat();
    }

    while (exp >= expNeed) {
      exp -= expNeed;
      level += 1;
      expNeed = Math.round(expNeed * 1.32 + 4);
      burst(snake.x, snake.y, palette.snake, 26, 1.4);
      FP.sfx.clear();
      FP.announce(T('snakeHd.annLevel', { level: level }));
    }

    recomputeStats();
  }

  function updateFoods(dt) {
    for (var i = foods.length - 1; i >= 0; i--) {
      var f = foods[i];
      if (
        f.x < viewLeft() - 400 || f.x > viewRight() + 400 ||
        f.y < viewTop() - 400 || f.y > viewBottom() + 400
      ) {
        foods.splice(i, 1);
        continue;
      }
      if (dist(f.x, f.y, snake.x, snake.y) < snake.radius + f.r) {
        eatFood(f);
        foods.splice(i, 1);
      }
    }

    foodTimer -= dt;
    if (foodTimer <= 0 && foods.length < 30) {
      spawnFood();
      foodTimer = 0.12;
    }
  }

  function pickupPowerup(p) {
    var t = POWER_TYPES[p.type];
    if (p.type === 'lightning') snake.boostTimer = t.dur;
    else snake.invTimer = t.dur;
    burst(p.x, p.y, powerColor(p.type), 24, 1.2);
    FP.sfx.clear();
    FP.announce(T(p.type === 'lightning' ? 'snakeHd.annBoost' : 'snakeHd.annInv'));
  }

  function updatePowerups(dt) {
    for (var i = powerups.length - 1; i >= 0; i--) {
      var p = powerups[i];
      p.life -= dt;
      if (
        p.x < viewLeft() - 500 || p.x > viewRight() + 500 ||
        p.y < viewTop() - 500 || p.y > viewBottom() + 500
      ) {
        powerups.splice(i, 1);
        continue;
      }
      if (dist(p.x, p.y, snake.x, snake.y) < snake.radius + p.r) {
        pickupPowerup(p);
        powerups.splice(i, 1);
        continue;
      }
      if (p.life <= 0) powerups.splice(i, 1);
    }

    powerTimer -= dt;
    if (powerTimer <= 0) {
      spawnPowerup();
      powerTimer = rand(7, 12);
    }
  }

  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
  }

  function update(dt) {
    time += dt;
    updateSnake(dt);
    updateCamera(dt);
    updateFoods(dt);
    updatePowerups(dt);
    updateParticles(dt);
  }

  /* ------------------------------ 绘制 ------------------------------ */
  function strokePolyline(pts) {
    if (pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(sx(pts[0].x), sy(pts[0].y));
    for (var i = 1; i < pts.length; i++) ctx.lineTo(sx(pts[i].x), sy(pts[i].y));
    ctx.stroke();
  }

  function drawBolt(cx, cy, s, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(0.1 * s, -0.78 * s);
    ctx.lineTo(-0.46 * s, 0.06 * s);
    ctx.lineTo(-0.04 * s, 0.06 * s);
    ctx.lineTo(-0.14 * s, 0.78 * s);
    ctx.lineTo(0.46 * s, -0.08 * s);
    ctx.lineTo(0.04 * s, -0.08 * s);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  function drawStar(cx, cy, s, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    var spikes = 5;
    var outer = s;
    var inner = s * 0.42;
    for (var i = 0; i < spikes * 2; i++) {
      var r = i % 2 === 0 ? outer : inner;
      var a = -Math.PI / 2 + (i * Math.PI) / spikes;
      var px = Math.cos(a) * r;
      var py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  function drawBackground() {
    ctx.fillStyle = palette.board;
    ctx.fillRect(0, 0, W, H);

    var G = 72;
    var ox = -(((cam.x % G) + G) % G);
    var oy = -(((cam.y % G) + G) % G);

    ctx.strokeStyle = rgba(palette.line, 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = ox; x <= W; x += G) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, H);
    }
    for (var y = oy; y <= H; y += G) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(W, y + 0.5);
    }
    ctx.stroke();

    var G2 = G * 4;
    var ox2 = -(((cam.x % G2) + G2) % G2);
    var oy2 = -(((cam.y % G2) + G2) % G2);
    ctx.strokeStyle = rgba(palette.line, 0.95);
    ctx.beginPath();
    for (var x2 = ox2; x2 <= W; x2 += G2) {
      ctx.moveTo(x2 + 0.5, 0);
      ctx.lineTo(x2 + 0.5, H);
    }
    for (var y2 = oy2; y2 <= H; y2 += G2) {
      ctx.moveTo(0, y2 + 0.5);
      ctx.lineTo(W, y2 + 0.5);
    }
    ctx.stroke();
  }

  function drawFood(f) {
    var x = sx(f.x);
    var y = sy(f.y);
    var pulse = 1 + Math.sin(time * 3 + f.phase) * 0.06;
    var r = f.r * pulse;
    var c = foodColor(f);

    ctx.beginPath();
    ctx.arc(x, y, r * 1.45, 0, TAU);
    ctx.fillStyle = rgba(c, 0.16);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = c;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.32, r * 0.26, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x + r * 0.28, y + r * 0.32, r * 0.2, 0, TAU);
    ctx.fillStyle = shade(c, 0.55);
    ctx.globalAlpha = 0.5;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawPowerup(p) {
    var c = powerColor(p.type);
    var x = sx(p.x);
    var y = sy(p.y);
    var pulse = 1 + Math.sin(time * 4 + p.phase) * 0.08;
    var r = p.r * pulse;
    var blink = p.life < 3 ? 0.45 + 0.55 * Math.abs(Math.sin(time * 9)) : 1;

    ctx.save();
    ctx.globalAlpha = blink;

    ctx.beginPath();
    ctx.arc(x, y, r * 1.55, 0, TAU);
    ctx.fillStyle = rgba(c, 0.14);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = rgba(c, 0.24);
    ctx.fill();
    ctx.strokeStyle = rgba(c, 0.95);
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 1.6);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.35, 0, TAU);
    ctx.strokeStyle = rgba(c, 0.5);
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 9]);
    ctx.stroke();
    ctx.restore();

    if (p.type === 'lightning') drawBolt(x, y, r * 0.95, '#ffffff');
    else drawStar(x, y, r * 0.72, '#ffffff');

    ctx.restore();
  }

  function drawSnake() {
    var p = snake.path;
    var R = snake.radius;
    if (p.length < 2) return;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (snake.invTimer > 0) {
      ctx.strokeStyle = rgba(palette.tones[1], 0.3);
      ctx.lineWidth = R * 2 + 26;
      strokePolyline(p);
    }
    if (snake.boostTimer > 0) {
      ctx.strokeStyle = rgba(palette.tones[3], 0.28);
      ctx.lineWidth = R * 2 + 18;
      strokePolyline(p);
    }

    ctx.strokeStyle = shade(palette.snake, 0.42);
    ctx.lineWidth = R * 2 + 8;
    strokePolyline(p);

    ctx.lineWidth = R * 2;
    var n = p.length;
    for (var i = 0; i < n - 1; i++) {
      var t = i / (n - 1);
      ctx.strokeStyle = shade(palette.snake, 1.18 - t * 0.42);
      ctx.beginPath();
      ctx.moveTo(sx(p[i].x), sy(p[i].y));
      ctx.lineTo(sx(p[i + 1].x), sy(p[i + 1].y));
      ctx.stroke();
    }

    ctx.lineWidth = Math.max(2, R * 0.45);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    strokePolyline(p);

    var hr = R;
    var fx = Math.cos(snake.angle);
    var fy = Math.sin(snake.angle);
    var px = -fy;
    var py = fx;
    var hx = sx(snake.x);
    var hy = sy(snake.y);

    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, TAU);
    ctx.fillStyle = shade(palette.snake, 1.28);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(hx - fx * hr * 0.18, hy - fy * hr * 0.18, hr * 0.8, 0, TAU);
    ctx.fillStyle = shade(palette.snake, 1.12);
    ctx.fill();

    var eyeOff = hr * 0.46;
    var eyeFwd = hr * 0.34;
    var eyeR = hr * 0.26;
    for (var s = -1; s <= 1; s += 2) {
      var ex = hx + fx * eyeFwd + px * eyeOff * s;
      var ey = hy + fy * eyeFwd + py * eyeOff * s;
      ctx.beginPath();
      ctx.arc(ex, ey, eyeR, 0, TAU);
      ctx.fillStyle = rgba(palette.ink, 0.95);
      ctx.fill();
    }
  }

  function drawParticles() {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var a = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.arc(sx(p.x), sy(p.y), p.r * (0.4 + a * 0.8), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawJoystick() {
    var alpha = joy.active ? 1 : 0.42;
    ctx.save();
    ctx.globalAlpha = alpha;

    var bx = joy.baseX;
    var by = joy.baseY;
    var R = joy.radius;

    ctx.beginPath();
    ctx.arc(bx, by, R, 0, TAU);
    ctx.fillStyle = rgba(palette.ink, 0.07);
    ctx.fill();
    ctx.strokeStyle = rgba(palette.ink, 0.32);
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(bx, by, R * 0.62, 0, TAU);
    ctx.strokeStyle = rgba(palette.ink, 0.16);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    var kx = joy.knobX;
    var ky = joy.knobY;
    var kr = joy.knobR;
    ctx.beginPath();
    ctx.arc(kx, ky, kr, 0, TAU);
    ctx.fillStyle = palette.accent;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(kx, ky, kr * 0.45, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fill();

    ctx.restore();
  }

  function render() {
    drawBackground();
    for (var i = 0; i < foods.length; i++) drawFood(foods[i]);
    for (var j = 0; j < powerups.length; j++) drawPowerup(powerups[j]);
    drawSnake();
    drawParticles();
    drawJoystick();
  }

  /* ------------------------------ 界面 ------------------------------ */
  function setOverlay(kind) {
    if (!kind) {
      els.overlay.hidden = true;
      return;
    }
    els.overlay.hidden = false;
    if (kind === 'idle') {
      els.overlayKicker.textContent = T('overlay.ready');
      els.overlayTitle.textContent = T('snakeHd.title');
      els.overlayText.textContent = T('overlay.startHint');
    } else {
      els.overlayKicker.textContent = T('overlay.pausedKicker');
      els.overlayTitle.textContent = T('overlay.pausedTitle');
      els.overlayText.textContent = T('overlay.pausedText', { score: score });
    }
  }

  function syncControls() {
    if (status === 'idle') {
      els.primaryBtn.textContent = T('btn.start');
      els.restartBtn.disabled = true;
      setOverlay('idle');
    } else if (status === 'running') {
      els.primaryBtn.textContent = T('btn.pause');
      els.restartBtn.disabled = false;
      setOverlay(null);
    } else {
      els.primaryBtn.textContent = T('btn.resume');
      els.restartBtn.disabled = false;
      setOverlay('paused');
    }
  }

  function updateHud() {
    if (hudCache.score !== score) {
      hudCache.score = score;
      els.score.textContent = FP.fmt(score);
    }
    if (hudCache.best !== best) {
      hudCache.best = best;
      els.best.textContent = FP.fmt(best);
    }
    if (hudCache.level !== level) {
      hudCache.level = level;
      els.level.textContent = String(level);
    }
    var len = Math.round(snake.length);
    if (hudCache.len !== len) {
      hudCache.len = len;
      els.length.textContent = String(len);
    }
    if (hudCache.exp !== exp || hudCache.need !== expNeed) {
      hudCache.exp = exp;
      hudCache.need = expNeed;
      var pct = Math.round((exp / expNeed) * 100);
      els.xpFill.style.width = pct + '%';
      els.xpText.textContent = exp + ' / ' + expNeed;
      els.xpBar.setAttribute('aria-valuenow', String(pct));
    }

    var boost = snake.boostTimer > 0;
    var inv = snake.invTimer > 0;
    if (hudCache.boost !== boost) {
      hudCache.boost = boost;
      els.powerBoost.hidden = !boost;
    }
    if (hudCache.inv !== inv) {
      hudCache.inv = inv;
      els.powerInv.hidden = !inv;
    }
    if (boost) {
      var b = Math.ceil(snake.boostTimer * 10) / 10;
      if (hudCache.b !== b) {
        hudCache.b = b;
        els.powerBoost.textContent = T('snakeHd.boost') + ' ' + b.toFixed(1) + 's';
      }
    }
    if (inv) {
      var v = Math.ceil(snake.invTimer * 10) / 10;
      if (hudCache.v !== v) {
        hudCache.v = v;
        els.powerInv.textContent = T('snakeHd.invincible') + ' ' + v.toFixed(1) + 's';
      }
    }
    var anyPower = boost || inv;
    if (hudCache.anyPower !== anyPower) {
      hudCache.anyPower = anyPower;
      els.powerRow.hidden = !anyPower;
    }
  }

  /* ------------------------------ 流程 ------------------------------ */
  function start() {
    if (status === 'running') return;
    if (status === 'idle') reset();
    status = 'running';
    syncControls();
    FP.sfx.tap();
    FP.announce(T('snakeHd.annStart'));
  }

  function pause() {
    if (status !== 'running') return;
    status = 'paused';
    syncControls();
    FP.announce(T('snakeHd.annPaused'));
  }

  function resume() {
    if (status !== 'paused') return;
    status = 'running';
    syncControls();
    FP.sfx.tap();
    FP.announce(T('snakeHd.annResumed'));
  }

  function restart() {
    reset();
    status = 'running';
    syncControls();
    FP.sfx.tap();
    FP.announce(T('snakeHd.annRestart'));
  }

  /* ------------------------------ 主循环 ------------------------------ */
  function tick(t) {
    if (!lastTime) lastTime = t;
    var dt = Math.min(0.05, Math.max(0.001, (t - lastTime) / 1000));
    lastTime = t;

    if (status === 'running') update(dt);

    render();
    updateHud();
    window.requestAnimationFrame(tick);
  }

  /* ------------------------------ 输入 ------------------------------ */
  function canvasPoint(e) {
    var r = els.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function updateJoystick(cx, cy) {
    var dx = cx - joy.baseX;
    var dy = cy - joy.baseY;
    var d = Math.sqrt(dx * dx + dy * dy);
    var maxD = joy.radius;

    if (d > 0.001) {
      var k = Math.min(1, d / maxD);
      joy.knobX = joy.baseX + (dx / d) * maxD * k;
      joy.knobY = joy.baseY + (dy / d) * maxD * k;
    } else {
      joy.knobX = joy.baseX;
      joy.knobY = joy.baseY;
    }

    if (d > 10) snake.targetAngle = Math.atan2(dy, dx);
  }

  els.canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try {
      els.canvas.setPointerCapture(e.pointerId);
    } catch (err) {
      /* 忽略不支持的指针捕获 */
    }
    if (status === 'idle') start();
    if (status !== 'running') return;
    if (joy.active) return;

    var p = canvasPoint(e);
    joy.active = true;
    joy.pointerId = e.pointerId;
    joy.baseX = p.x;
    joy.baseY = p.y;
    joy.knobX = p.x;
    joy.knobY = p.y;
    updateJoystick(p.x, p.y);
  });

  window.addEventListener('pointermove', function (e) {
    if (!joy.active || e.pointerId !== joy.pointerId) return;
    var p = canvasPoint(e);
    updateJoystick(p.x, p.y);
    e.preventDefault();
  }, { passive: false });

  function endJoy(e) {
    if (!joy.active || e.pointerId !== joy.pointerId) return;
    joy.active = false;
    joy.pointerId = null;
    joy.baseX = joy.defaultX;
    joy.baseY = joy.defaultY;
    joy.knobX = joy.baseX;
    joy.knobY = joy.baseY;
  }

  window.addEventListener('pointerup', endJoy);
  window.addEventListener('pointercancel', endJoy);
  window.addEventListener('contextmenu', function (e) {
    if (e.target === els.canvas) e.preventDefault();
  });

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    var key = e.key.toLowerCase();
    var nativeControl = tag === 'BUTTON' || tag === 'A';

    keys[e.key] = true;

    if (key === ' ' || key === 'spacebar') {
      if (nativeControl) return;
      e.preventDefault();
      if (status === 'idle') start();
      else if (status === 'running') pause();
      else if (status === 'paused') resume();
      return;
    }
    if (key === 'r') {
      e.preventDefault();
      restart();
      return;
    }
    if (status === 'idle' && (key.indexOf('arrow') === 0 || 'wasd'.indexOf(key) !== -1)) {
      start();
    }
  });

  document.addEventListener('keyup', function (e) {
    keys[e.key] = false;
  });

  els.primaryBtn.addEventListener('click', function () {
    if (status === 'idle') start();
    else if (status === 'running') pause();
    else if (status === 'paused') resume();
    els.primaryBtn.blur();
  });

  els.restartBtn.addEventListener('click', function () {
    restart();
    els.restartBtn.blur();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && status === 'running') pause();
  });

  window.addEventListener('frontplay:themechange', function () {
    refreshPalette();
  });

  window.addEventListener('frontplay:langchange', function () {
    hudCache = {};
    syncControls();
  });

  window.addEventListener('resize', resize);
  if (window.ResizeObserver) {
    new ResizeObserver(resize).observe(els.wrap);
  }

  /* ------------------------------ 启动 ------------------------------ */
  refreshPalette();
  resize();
  reset();
  syncControls();
  updateHud();
  window.requestAnimationFrame(tick);
})();

/* ==========================================================================
   跳一跳
   CSS 3D 等距场景：平台立方体、朝向相机的棋子、按住蓄力松开跳跃、完美落点加分
   ========================================================================== */
(function () {
  'use strict';

  var FP = window.FrontPlay;
  var SLUG = 'jump';
  var S = 86;
  var H = 34;
  var CHARGE_MS = 1100;
  var MIN_JUMP = 40;
  var MAX_JUMP = 190;
  var PERFECT_RADIUS = 12;
  var COS = 0.70710678;
  var SIN = 0.57922797;
  var TONES = [1, 2, 3, 4, 5, 6];

  FP.i18n.register({
    zh: {
      'jump.pageTitle': '跳一跳 · FrontPlay',
      'jump.title': '跳一跳',
      'jump.tagline': '按住蓄力，跳向下一个平台。',
      'jump.skip': '跳到游戏',
      'jump.note': '按住蓄力，松开跳跃；落在平台中心可得双倍分数。',
      'jump.combo': '连续完美',
      'jump.helpHold': '按住蓄力，松开跳跃',
      'jump.helpCenter': '落在平台中心：双倍得分',
      'jump.helpRestart': '重新开始',
      'jump.keySpace': '空格',
      'jump.startHint': '按住蓄力，松开跳跃。',
      'jump.overText': '得分 {score}，最佳 {best}。',
      'jump.overRecord': '得分 {score}，新纪录。',
      'jump.playing': '进行中',
      'jump.perfect': '完美 +2',
      'jump.plusOne': '+1',
      'jump.annStart': '开始',
      'jump.annPerfect': '完美，得分 {score}',
      'jump.annLand': '得分 {score}',
      'jump.annStay': '没跳出去',
      'jump.annOver': '游戏结束，得分 {score}',
      'jump.annOverRecord': '游戏结束，得分 {score}，新纪录',
      'jump.annRestart': '重新开始'
    },
    en: {
      'jump.pageTitle': 'Hop · FrontPlay',
      'jump.title': 'Hop',
      'jump.tagline': 'Hold to charge, hop to the next block.',
      'jump.skip': 'Skip to game',
      'jump.note': 'Hold to charge, release to hop. Land dead center for double points.',
      'jump.combo': 'Perfect streak',
      'jump.helpHold': 'Hold to charge, release to hop',
      'jump.helpCenter': 'Land in the center: double points',
      'jump.helpRestart': 'Restart',
      'jump.keySpace': 'Space',
      'jump.startHint': 'Hold to charge, release to hop.',
      'jump.overText': 'Score {score}, best {best}.',
      'jump.overRecord': 'Score {score}, new best.',
      'jump.playing': 'Playing',
      'jump.perfect': 'Perfect +2',
      'jump.plusOne': '+1',
      'jump.annStart': 'Start',
      'jump.annPerfect': 'Perfect, score {score}',
      'jump.annLand': 'Score {score}',
      'jump.annStay': 'Stayed on the same block',
      'jump.annOver': 'Game over, score {score}',
      'jump.annOverRecord': 'Game over, score {score}, new best',
      'jump.annRestart': 'Restart'
    }
  });

  function T(key, vars) {
    return FP.i18n.t(key, vars);
  }

  var els = {
    viewport: document.getElementById('viewport'),
    world: document.getElementById('world'),
    platforms: document.getElementById('platforms'),
    player: document.getElementById('player'),
    sprite: document.getElementById('sprite'),
    floatText: document.getElementById('float-text'),
    overlay: document.getElementById('overlay'),
    overlayKicker: document.getElementById('overlay-kicker'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayText: document.getElementById('overlay-text'),
    score: document.getElementById('score'),
    best: document.getElementById('best'),
    combo: document.getElementById('combo'),
    primaryBtn: document.getElementById('primary-btn')
  };

  var state = 'idle'; // idle | running | over
  var all = [];
  var cur = null;
  var next = null;
  var player = { x: 0, y: H, z: 0 };
  var score = 0;
  var combo = 0;
  var best = FP.best.get(SLUG, 0);
  var newRecord = false;
  var power = 0;
  var charging = false;
  var chargeStart = 0;
  var jump = null;
  var falling = null;
  var toneIndex = 0;
  var lastAxis = null;

  /* ------------------------------ 平台 ------------------------------ */
  function toneFor() {
    var tone = TONES[toneIndex % TONES.length];
    toneIndex += 1;
    return tone;
  }

  function createPlatform(x, z) {
    var tone = toneFor();
    var el = document.createElement('div');
    el.className = 'platform';
    el.style.setProperty('--x', String(x));
    el.style.setProperty('--z', String(z));
    el.style.setProperty('--tone', 'var(--tone-' + tone + ')');
    el.innerHTML =
      '<span class="pf pf-top"></span><span class="pf pf-front"></span><span class="pf pf-right"></span>';
    els.platforms.appendChild(el);
    var platform = { x: x, z: z, tone: tone, el: el };
    all.push(platform);
    return platform;
  }

  function trimPlatforms() {
    while (all.length > 4) {
      var old = all.shift();
      if (old.el && old.el.parentNode) old.el.parentNode.removeChild(old.el);
    }
  }

  function markCurrent() {
    for (var i = 0; i < all.length; i++) {
      all[i].el.classList.toggle('is-current', all[i] === cur);
    }
  }

  function spawnNext() {
    var useX = Math.random() < 0.5;
    if (lastAxis !== null && Math.random() < 0.75) useX = lastAxis === 'z';
    lastAxis = useX ? 'x' : 'z';
    var dist = 88 + Math.random() * 80;
    var nx = cur.x + (useX ? -dist : 0);
    var nz = cur.z + (useX ? 0 : -dist);
    next = createPlatform(nx, nz);
    trimPlatforms();
    markCurrent();
  }

  /* ------------------------------ 渲染 ------------------------------ */
  function renderPlayer() {
    els.player.style.setProperty('--x', player.x.toFixed(1));
    els.player.style.setProperty('--y', player.y.toFixed(1));
    els.player.style.setProperty('--z', player.z.toFixed(1));
  }

  function setSquash(sx, sy) {
    els.sprite.style.setProperty('--sx', sx.toFixed(3));
    els.sprite.style.setProperty('--sy', sy.toFixed(3));
  }

  function setSpin(deg) {
    els.sprite.style.setProperty('--spin', deg.toFixed(1) + 'deg');
  }

  function updateCamera() {
    var sx = COS * (player.x - player.z);
    var sy = SIN * (player.x + player.z);
    els.world.style.setProperty('--wx', (-sx).toFixed(1) + 'px');
    els.world.style.setProperty('--wy', (-sy).toFixed(1) + 'px');
  }

  function updateStats() {
    els.score.textContent = FP.fmt(score);
    els.best.textContent = FP.fmt(best);
    els.combo.textContent = String(combo);
  }

  function showFloat(text) {
    els.floatText.textContent = text;
    els.floatText.classList.remove('is-show');
    void els.floatText.offsetWidth;
    els.floatText.classList.add('is-show');
  }

  function setOverlay(kind) {
    if (!kind) {
      els.overlay.hidden = true;
      return;
    }
    els.overlay.hidden = false;
    if (kind === 'idle') {
      els.overlayKicker.textContent = T('overlay.ready');
      els.overlayTitle.textContent = T('jump.title');
      els.overlayText.textContent = T('jump.startHint');
    } else {
      els.overlayKicker.textContent = T('overlay.overKicker');
      els.overlayTitle.textContent = T('overlay.overTitle');
      els.overlayText.textContent = newRecord
        ? T('jump.overRecord', { score: score })
        : T('jump.overText', { score: score, best: best });
    }
  }

  function syncControls() {
    if (state === 'idle') {
      els.primaryBtn.textContent = T('btn.start');
      els.primaryBtn.disabled = false;
      setOverlay('idle');
    } else if (state === 'running') {
      els.primaryBtn.textContent = T('jump.playing');
      els.primaryBtn.disabled = true;
      setOverlay(null);
    } else {
      els.primaryBtn.textContent = T('btn.again');
      els.primaryBtn.disabled = false;
      setOverlay('over');
    }
    updateStats();
  }

  /* ------------------------------ 流程 ------------------------------ */
  function stopCharge() {
    charging = false;
    setSquash(1, 1);
  }

  function resetGame() {
    stopCharge();
    jump = null;
    falling = null;
    els.platforms.innerHTML = '';
    all = [];
    toneIndex = 0;
    lastAxis = null;
    score = 0;
    combo = 0;
    newRecord = false;
    power = 0;

    cur = createPlatform(0, 0);
    cur.el.classList.add('is-current');
    player.x = cur.x;
    player.z = cur.z;
    player.y = H;
    spawnNext();

    setSpin(0);
    setSquash(1, 1);
    renderPlayer();
    updateCamera();
    updateStats();
  }

  function start() {
    if (state === 'running') return;
    resetGame();
    state = 'running';
    syncControls();
    FP.sfx.tap();
    FP.announce(T('jump.annStart'));
  }

  function restart() {
    stopCharge();
    jump = null;
    falling = null;
    resetGame();
    state = 'running';
    syncControls();
    FP.sfx.tap();
    FP.announce(T('jump.annRestart'));
  }

  function startCharge() {
    if (state !== 'running' || jump || falling || charging) return;
    charging = true;
    power = 0;
    chargeStart = performance.now();
  }

  function releaseCharge() {
    if (!charging) return;
    charging = false;
    var p = Math.min(1, Math.max(0, (performance.now() - chargeStart) / CHARGE_MS));
    power = p;
    doJump(p);
  }

  function doJump(p) {
    var dist = MIN_JUMP + p * (MAX_JUMP - MIN_JUMP);
    var dx = next.x - cur.x;
    var dz = next.z - cur.z;
    var len = Math.hypot(dx, dz) || 1;
    var dirX = dx / len;
    var dirZ = dz / len;
    var spinDir = dx !== 0 ? (dx < 0 ? -1 : 1) : dz < 0 ? 1 : -1;

    jump = {
      start: performance.now(),
      dur: 380 + dist * 0.9,
      fromX: player.x,
      fromZ: player.z,
      dirX: dirX,
      dirZ: dirZ,
      dist: dist,
      height: 58 + dist * 0.34,
      spinDir: spinDir
    };
    setSquash(1, 1);
    FP.sfx.tap();
  }

  function finishJump(now) {
    jump = null;
    setSpin(0);
    setSquash(1, 1);

    var landX = player.x;
    var landZ = player.z;
    var dxn = Math.abs(landX - next.x);
    var dzn = Math.abs(landZ - next.z);
    var dxc = Math.abs(landX - cur.x);
    var dzc = Math.abs(landZ - cur.z);
    var onNext = dxn <= S / 2 && dzn <= S / 2;
    var onCur = dxc <= S / 2 && dzc <= S / 2;

    if (onNext) {
      var perfect = dxn <= PERFECT_RADIUS && dzn <= PERFECT_RADIUS;
      var gained = perfect ? 2 : 1;
      if (perfect) combo += 1;
      else combo = 0;
      score += gained;
      if (score > best) {
        best = score;
        newRecord = true;
        FP.best.submit(SLUG, score);
      }
      player.y = H;
      renderPlayer();
      cur = next;
      spawnNext();
      updateCamera();
      updateStats();
      showFloat(perfect ? T('jump.perfect') : T('jump.plusOne'));
      if (perfect) FP.sfx.eat();
      else FP.sfx.drop();
      FP.announce(perfect ? T('jump.annPerfect', { score: score }) : T('jump.annLand', { score: score }));
      return;
    }

    if (onCur) {
      player.x = cur.x;
      player.z = cur.z;
      player.y = H;
      renderPlayer();
      combo = 0;
      updateStats();
      FP.sfx.drop();
      FP.announce(T('jump.annStay'));
      return;
    }

    combo = 0;
    updateStats();
    falling = { start: now, y0: player.y };
    FP.sfx.over();
    FP.announce(T('jump.annOver', { score: score }));
  }

  function gameOver() {
    state = 'over';
    syncControls();
    FP.announce(
      newRecord ? T('jump.annOverRecord', { score: score }) : T('jump.annOver', { score: score })
    );
  }

  /* ------------------------------ 主循环 ------------------------------ */
  function tick(now) {
    if (charging) {
      var p = Math.min(1, Math.max(0, (now - chargeStart) / CHARGE_MS));
      power = p;
      setSquash(1 + p * 0.18, 1 - p * 0.28);
    }

    if (jump) {
      var t = Math.min(1, (now - jump.start) / jump.dur);
      var d = jump.dist * t;
      player.x = jump.fromX + jump.dirX * d;
      player.z = jump.fromZ + jump.dirZ * d;
      player.y = H + jump.height * 4 * t * (1 - t);
      setSpin(jump.spinDir * 360 * t);
      renderPlayer();
      if (t >= 1) finishJump(now);
    }

    if (falling) {
      var ft = (now - falling.start) / 620;
      player.y = falling.y0 - 320 * ft * ft - 40 * ft;
      renderPlayer();
      if (ft >= 1) {
        falling = null;
        gameOver();
      }
    }

    window.requestAnimationFrame(tick);
  }

  /* ------------------------------ 输入 ------------------------------ */
  els.viewport.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try {
      els.viewport.setPointerCapture(e.pointerId);
    } catch (err) {
      /* 忽略不支持的指针捕获 */
    }
    if (state === 'idle') start();
    if (state === 'running') startCharge();
  });

  els.viewport.addEventListener('pointerup', function () {
    if (state === 'running') releaseCharge();
  });

  els.viewport.addEventListener('pointercancel', function () {
    stopCharge();
  });

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    var key = e.key.toLowerCase();
    var nativeControl = tag === 'BUTTON' || tag === 'A';

    if (key === ' ' || key === 'spacebar') {
      if (nativeControl) return;
      e.preventDefault();
      if (e.repeat) return;
      if (state === 'idle' || state === 'over') {
        start();
        return;
      }
      if (state === 'running') startCharge();
      return;
    }
    if (key === 'r') {
      e.preventDefault();
      restart();
    }
  });

  document.addEventListener('keyup', function (e) {
    var key = e.key.toLowerCase();
    if (key === ' ' || key === 'spacebar') {
      if (state === 'running') releaseCharge();
    }
  });

  els.primaryBtn.addEventListener('click', function () {
    if (state === 'idle' || state === 'over') start();
    els.primaryBtn.blur();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stopCharge();
  });

  window.addEventListener('frontplay:langchange', function () {
    syncControls();
  });

  /* ------------------------------ 启动 ------------------------------ */
  resetGame();
  state = 'idle';
  syncControls();
  renderPlayer();
  window.requestAnimationFrame(tick);
})();

/* ==========================================================================
   跳一跳（Three.js 等距场景）
   平台与棋子均为真实 3D 方块，带方向光阴影；蓄力压扁 → 起跳拉伸 → 抛物线 → 落地回弹
   ========================================================================== */
import * as THREE from '../../shared/vendor/three.module.min.js';

(function () {
  'use strict';

  var FP = window.FrontPlay;
  var SLUG = 'jump';

  /* 世界单位 */
  var S = 2.4;
  var H = 1.0;
  var PIECE_W = 1.0;
  var PIECE_H = 1.2;
  var GAP_MIN = 2.6;
  var GAP_MAX = 4.4;
  var MIN_JUMP = 1.1;
  var MAX_JUMP = 5.4;
  var PERFECT_RADIUS = 0.35;
  var CHARGE_MS = 1100;
  var TONES = [1, 2, 3, 4, 5, 6];
  var CAM_OFFSET = new THREE.Vector3(8.5, 11, 8.5);
  var LIGHT_DIR = new THREE.Vector3(6, 12, 5);
  var CAM_HEIGHT = 0.6;
  var HALF_VIEW = 5.2;
  var FACE_GAIN = [0.72, 0.86, 1.08, 0.5, 1.0, 0.62];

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
    scene: document.getElementById('scene'),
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

  /* ------------------------------ 状态 ------------------------------ */
  var state = 'idle'; // idle | running | over
  var all = [];
  var cur = null;
  var next = null;
  var player = { x: 0, y: 0, z: 0 }; // y 为离平台顶面的高度
  var squashX = 1;
  var squashY = 1;
  var score = 0;
  var combo = 0;
  var best = FP.best.get(SLUG, 0);
  var newRecord = false;
  var power = 0;
  var charging = false;
  var chargeStart = 0;
  var jump = null;
  var falling = null;
  var landAnim = null;
  var toneIndex = 0;
  var lastAxis = null;

  /* ------------------------------ Three.js ------------------------------ */
  var renderer = null;
  var scene = null;
  var camera = null;
  var camFocus = null;
  var camTarget = null;
  var sun = null;
  var hemi = null;
  var platformGeo = null;
  var pieceGeo = null;
  var pieceMesh = null;
  var pieceMat = null;
  var platformMats = {};
  var lastTime = 0;

  function hexColor(name, fallback) {
    return new THREE.Color(FP.cssVar(name, fallback));
  }

  function buildPlatformMats(tone) {
    var base = hexColor('--tone-' + tone, '#c2410c');
    return FACE_GAIN.map(function (gain) {
      return new THREE.MeshStandardMaterial({
        color: base.clone().multiplyScalar(gain),
        roughness: 0.62,
        metalness: 0.02
      });
    });
  }

  function refreshColors() {
    TONES.forEach(function (tone) {
      if (!platformMats[tone]) return;
      var base = hexColor('--tone-' + tone, '#c2410c');
      platformMats[tone].forEach(function (mat, i) {
        mat.color.copy(base).multiplyScalar(FACE_GAIN[i]);
      });
    });
    if (pieceMat) pieceMat.color.copy(hexColor('--accent', '#b4430e'));
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (hemi) hemi.intensity = dark ? 0.95 : 1.3;
    if (sun) sun.intensity = dark ? 2.7 : 2.4;
  }

  function initThree() {
    var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    renderer = new THREE.WebGLRenderer({
      canvas: els.scene,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    scene = new THREE.Scene();
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    camFocus = new THREE.Vector3(0, CAM_HEIGHT, 0);
    camTarget = new THREE.Vector3(0, CAM_HEIGHT, 0);

    hemi = new THREE.HemisphereLight(0xffffff, 0x8a8578, 1.3);
    scene.add(hemi);

    sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.copy(LIGHT_DIR);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 40;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);
    scene.add(sun.target);

    platformGeo = new THREE.BoxGeometry(S, H, S);
    pieceGeo = new THREE.BoxGeometry(PIECE_W, PIECE_H, PIECE_W);
    pieceMat = new THREE.MeshStandardMaterial({ color: 0xb4430e, roughness: 0.48, metalness: 0.04 });
    pieceMesh = new THREE.Mesh(pieceGeo, pieceMat);
    pieceMesh.castShadow = true;
    pieceMesh.receiveShadow = true;
    scene.add(pieceMesh);

    refreshColors();
    resize();
  }

  function resize() {
    if (!renderer) return;
    var w = els.viewport.clientWidth;
    var h = els.viewport.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    var aspect = w / h;
    var halfH = HALF_VIEW;
    var halfW = halfH * aspect;
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();
  }

  function updateCamera(dt) {
    var k = 1 - Math.exp(-7 * dt);
    camFocus.lerp(camTarget, k);
    camera.position.copy(camFocus).add(CAM_OFFSET);
    camera.lookAt(camFocus);
    sun.position.copy(camFocus).add(LIGHT_DIR);
    sun.target.position.copy(camFocus);
    sun.target.updateMatrixWorld();
  }

  function applyPiece() {
    pieceMesh.position.set(player.x, H + player.y + (PIECE_H * squashY) / 2, player.z);
    pieceMesh.scale.set(squashX, squashY, squashX);
  }

  /* ------------------------------ 平台 ------------------------------ */
  function toneFor() {
    var tone = TONES[toneIndex % TONES.length];
    toneIndex += 1;
    return tone;
  }

  function createPlatform(x, z) {
    var tone = toneFor();
    if (!platformMats[tone]) platformMats[tone] = buildPlatformMats(tone);
    var mesh = new THREE.Mesh(platformGeo, platformMats[tone]);
    mesh.position.set(x, H / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    var platform = { x: x, z: z, tone: tone, mesh: mesh };
    all.push(platform);
    return platform;
  }

  function trimPlatforms() {
    while (all.length > 4) {
      var old = all.shift();
      scene.remove(old.mesh);
    }
  }

  function spawnNext() {
    var useX = Math.random() < 0.5;
    if (lastAxis !== null && Math.random() < 0.75) useX = lastAxis === 'z';
    lastAxis = useX ? 'x' : 'z';
    var dist = GAP_MIN + Math.random() * (GAP_MAX - GAP_MIN);
    var nx = cur.x + (useX ? -dist : 0);
    var nz = cur.z + (useX ? 0 : -dist);
    next = createPlatform(nx, nz);
    trimPlatforms();
  }

  /* ------------------------------ 界面 ------------------------------ */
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
    squashX = 1;
    squashY = 1;
  }

  function resetGame() {
    stopCharge();
    jump = null;
    falling = null;
    landAnim = null;

    for (var i = 0; i < all.length; i++) scene.remove(all[i].mesh);
    all = [];
    toneIndex = 0;
    lastAxis = null;
    score = 0;
    combo = 0;
    newRecord = false;
    power = 0;

    cur = createPlatform(0, 0);
    player.x = 0;
    player.y = 0;
    player.z = 0;
    spawnNext();

    camFocus.set(0, CAM_HEIGHT, 0);
    camTarget.set(0, CAM_HEIGHT, 0);
    squashX = 1;
    squashY = 1;
    applyPiece();
    updateCamera(0.016);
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

    landAnim = null;
    jump = {
      start: performance.now(),
      dur: 380 + dist * 62,
      fromX: player.x,
      fromZ: player.z,
      dirX: dx / len,
      dirZ: dz / len,
      dist: dist,
      height: 1.5 + dist * 0.34
    };
    FP.sfx.tap();
  }

  function finishJump(now) {
    jump = null;
    landAnim = { start: now };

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
      player.y = 0;
      cur = next;
      spawnNext();
      camTarget.set(player.x, CAM_HEIGHT, player.z);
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
      player.y = 0;
      combo = 0;
      updateStats();
      FP.sfx.drop();
      FP.announce(T('jump.annStay'));
      return;
    }

    combo = 0;
    updateStats();
    landAnim = null;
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
    if (!lastTime) lastTime = now;
    var dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (charging) {
      var p = Math.min(1, Math.max(0, (now - chargeStart) / CHARGE_MS));
      power = p;
      squashX = 1 + p * 0.16;
      squashY = 1 - p * 0.26;
    }

    if (jump) {
      var t = Math.min(1, (now - jump.start) / jump.dur);
      var d = jump.dist * t;
      player.x = jump.fromX + jump.dirX * d;
      player.z = jump.fromZ + jump.dirZ * d;
      player.y = jump.height * 4 * t * (1 - t);

      if (t < 0.18) {
        var k = 1 - t / 0.18;
        squashX = 1 - 0.07 * k;
        squashY = 1 + 0.14 * k;
      } else if (!landAnim) {
        squashX = 1;
        squashY = 1;
      }

      if (t >= 1) finishJump(now);
    }

    if (landAnim) {
      var lt = (now - landAnim.start) / 190;
      if (lt >= 1) {
        landAnim = null;
        squashX = 1;
        squashY = 1;
      } else {
        var remain = 1 - lt;
        var amp = remain * remain;
        squashX = 1 + 0.14 * amp;
        squashY = 1 - 0.24 * amp;
      }
    }

    if (falling) {
      var ft = (now - falling.start) / 650;
      player.y = falling.y0 - 5.5 * ft * ft - 0.8 * ft;
      if (ft >= 1) {
        falling = null;
        gameOver();
      }
    }

    applyPiece();
    updateCamera(dt);
    renderer.render(scene, camera);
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

  window.addEventListener('frontplay:themechange', function () {
    refreshColors();
  });

  window.addEventListener('frontplay:langchange', function () {
    syncControls();
  });

  window.addEventListener('resize', resize);
  if (window.ResizeObserver) {
    new ResizeObserver(resize).observe(els.viewport);
  }

  /* ------------------------------ 启动 ------------------------------ */
  initThree();
  resetGame();
  state = 'idle';
  syncControls();
  window.requestAnimationFrame(tick);

  /* 只读调试入口，供自动化测试读取当前平台与落点 */
  window.__hopDebug = function () {
    return {
      cur: { x: cur.x, z: cur.z },
      next: { x: next.x, z: next.z },
      player: { x: player.x, y: player.y, z: player.z },
      score: score
    };
  };
})();

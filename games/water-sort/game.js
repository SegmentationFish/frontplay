/* ==========================================================================
   倒水（Three.js 场景）
   圆柱玻璃瓶 + 分段液体 + 倒水动画（抬起、倾斜、液流、液面变化、复位）
   逻辑：随机生成局面并用求解器验证可解；撤销、提示、逐关递增
   ========================================================================== */
import * as THREE from '../../shared/vendor/three.module.min.js';

(function () {
  'use strict';

  var FP = window.FrontPlay;
  var CAP = 4;
  var LETTERS = 'ABCDEFGH';
  var MAX_LEVEL = 99;
  var COLOR_NAMES = {
    zh: ['橙红', '蓝', '绿', '黄', '紫', '青', '玫红', '橄榄'],
    en: ['Orange', 'Blue', 'Green', 'Yellow', 'Purple', 'Teal', 'Rose', 'Olive']
  };

  /* 3D 尺寸（世界单位） */
  var R = 0.55;
  var LIQ_R = 0.5;
  var BOTTLE_H = 3.0;
  var SEG_H = 0.64;
  var BASE_Y = 0.16;
  var SPACING_X = 1.75;
  var SPACING_Z = 7.6;
  var POUR_MS = 760;
  var POUR_SPLIT_A = 0.28;
  var POUR_SPLIT_B = 0.72;
  var POUR_TILT = (62 * Math.PI) / 180;
  var POUR_LIFT = 3.55;
  var POUR_SIDE = 2.9;
  var ZOOM_EXTRA = 1.96;

  FP.i18n.register({
    zh: {
      'water.pageTitle': '倒水 · FrontPlay',
      'water.title': '倒水',
      'water.tagline': '把同色液体倒进同一只瓶子。',
      'water.skip': '跳到游戏',
      'water.note': '点击瓶子倒水，拖动空白处旋转视角。',
      'water.winKicker': '第 {level} 关完成',
      'water.winTitle': '全部归位',
      'water.winText': '用了 {moves} 步。',
      'water.bottle': '瓶子 {n}：{colors}{fromBottom}',
      'water.bottleEmpty': '瓶子 {n}：空瓶',
      'water.fromBottom': '（从底到顶）',
      'water.annEmpty': '空瓶',
      'water.annSelected': '已选中瓶子 {n}',
      'water.annDeselected': '已取消选中',
      'water.annCantPour': '无法倒入',
      'water.annPoured': '已倒入，步数 {moves}',
      'water.annUndo': '已撤销',
      'water.annRestart': '已重新开始',
      'water.annNoHint': '当前局面没有找到提示',
      'water.annHint': '提示：把瓶子 {from} 倒入瓶子 {to}',
      'water.annWin': '第 {level} 关完成，用了 {moves} 步',
      'water.annLevel': '第 {level} 关',
      'water.helpPick': '选中瓶子，再点另一只倒入',
      'water.helpRule': '只能倒同色，或倒入空瓶',
      'water.helpKeys': '撤销 / 提示 / 重新开始',
      'water.keyClick': '点击',
      'water.keyRule': '规则'
    },
    en: {
      'water.pageTitle': 'Water Sort · FrontPlay',
      'water.title': 'Water Sort',
      'water.tagline': 'Pour matching colors into one bottle.',
      'water.skip': 'Skip to game',
      'water.note': 'Tap a bottle to pour. Drag to rotate the view.',
      'water.winKicker': 'Level {level} clear',
      'water.winTitle': 'All sorted',
      'water.winText': '{moves} moves.',
      'water.bottle': 'Bottle {n}: {colors}{fromBottom}',
      'water.bottleEmpty': 'Bottle {n}: empty',
      'water.fromBottom': ' (bottom to top)',
      'water.annEmpty': 'Empty bottle',
      'water.annSelected': 'Bottle {n} selected',
      'water.annDeselected': 'Selection cleared',
      'water.annCantPour': 'Cannot pour there',
      'water.annPoured': 'Poured, {moves} moves',
      'water.annUndo': 'Undone',
      'water.annRestart': 'Restarted',
      'water.annNoHint': 'No hint found for this position',
      'water.annHint': 'Hint: pour bottle {from} into bottle {to}',
      'water.annWin': 'Level {level} clear in {moves} moves',
      'water.annLevel': 'Level {level}',
      'water.helpPick': 'Select a bottle, then another to pour',
      'water.helpRule': 'Pour only onto the same color or an empty bottle',
      'water.helpKeys': 'Undo / Hint / Restart',
      'water.keyClick': 'Tap',
      'water.keyRule': 'Rule'
    }
  });

  function T(key, vars) {
    return FP.i18n.t(key, vars);
  }

  function isEn() {
    return FP.i18n.lang() === 'en';
  }

  function colorName(index) {
    var names = COLOR_NAMES[isEn() ? 'en' : 'zh'] || COLOR_NAMES.zh;
    return names[index] || String(index);
  }

  var els = {
    stage: document.getElementById('stage'),
    box: document.getElementById('scene-box'),
    scene: document.getElementById('scene'),
    layer: document.getElementById('bottles-layer'),
    overlay: document.getElementById('overlay'),
    overlayKicker: document.getElementById('overlay-kicker'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayText: document.getElementById('overlay-text'),
    nextBtn: document.getElementById('next-btn'),
    level: document.getElementById('level'),
    moves: document.getElementById('moves'),
    sorted: document.getElementById('sorted'),
    undoBtn: document.getElementById('undo-btn'),
    hintBtn: document.getElementById('hint-btn'),
    restartBtn: document.getElementById('restart-btn')
  };

  /* ------------------------------ 逻辑状态 ------------------------------ */
  var level = 1;
  var colors = 3;
  var bottles = [];
  var initial = null;
  var history = [];
  var moves = 0;
  var selected = null;
  var hint = null;
  var hintPath = null;
  var hintTimer = null;
  var state = 'playing'; // playing | won
  var pendingWin = false;
  var animating = false;
  var pourAnim = null;

  /* ------------------------------ 3D 状态 ------------------------------ */
  var renderer = null;
  var scene = null;
  var camera = null;
  var hemi = null;
  var sun = null;
  var shadowPlane = null;
  var glassGeo = null;
  var liquidGeo = null;
  var ringGeo = null;
  var bottomRingGeo = null;
  var hintRingGeo = null;
  var streamMesh = null;
  var streamMat = null;
  var glassMat = null;
  var rimMat = null;
  var bottleGroups = [];
  var bottleSlots = [];
  var hintRings = [];
  var lifts = [];
  var buttons = [];
  var toneColors = {};
  var layout = { cols: 5, rows: 2 };
  var layoutDirty = true;
  var camAngle = 0;
  var camAngleTarget = 0;
  var camPitch = 0.42;
  var camPitchTarget = 0.42;
  var ringTime = 0;
  var lastTime = 0;
  var needsRender = true;
  var hintShown = false;
  var zoom = 0;
  var zoomTarget = 0;

  /* 拖动旋转视角 */
  var press = null;
  var suppressClickUntil = 0;

  /* ------------------------------ 工具 ------------------------------ */
  function clone(list) {
    return list.map(function (b) {
      return b.slice();
    });
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  /* 通关：每只瓶子要么空，要么装满且只有一种颜色 */
  function isSolved(list) {
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (!b.length) continue;
      if (b.length !== CAP) return false;
      for (var k = 1; k < b.length; k++) {
        if (b[k] !== b[0]) return false;
      }
    }
    return true;
  }

  function canPour(list, fromIdx, toIdx) {
    if (fromIdx === toIdx) return false;
    var from = list[fromIdx];
    var to = list[toIdx];
    if (!from.length || to.length >= CAP) return false;
    if (to.length && to[to.length - 1] !== from[from.length - 1]) return false;
    return true;
  }

  function applyMove(list, fromIdx, toIdx) {
    var next = clone(list);
    var from = next[fromIdx];
    var to = next[toIdx];
    var color = from[from.length - 1];
    while (from.length && from[from.length - 1] === color && to.length < CAP) {
      to.push(from.pop());
    }
    return next;
  }

  function generateMoves(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var from = list[i];
      if (!from.length) continue;
      var top = from[from.length - 1];
      var runLen = 0;
      for (var k = from.length - 1; k >= 0 && from[k] === top; k--) runLen += 1;
      var sourceIsUniform = runLen === from.length;

      for (var j = 0; j < list.length; j++) {
        if (i === j) continue;
        var to = list[j];
        if (to.length >= CAP) continue;
        if (!to.length) {
          if (sourceIsUniform) continue;
          out.push([i, j, runLen, 0]);
        } else if (to[to.length - 1] === top) {
          out.push([i, j, runLen, to.length]);
        }
      }
    }
    out.sort(function (a, b) {
      var aFull = a[3] + a[2] >= CAP ? 1 : 0;
      var bFull = b[3] + b[2] >= CAP ? 1 : 0;
      if (aFull !== bFull) return bFull - aFull;
      return b[3] - a[3];
    });
    return out;
  }

  /* 深度优先求解，返回移动序列；无解或超出节点上限返回 null */
  function solvePath(start, limit) {
    var seen = new Set();
    var nodes = 0;
    var path = [];

    function keyOf(list) {
      var parts = new Array(list.length);
      for (var i = 0; i < list.length; i++) parts[i] = list[i].join('');
      parts.sort();
      return parts.join('|');
    }

    function dfs(list) {
      if (isSolved(list)) return true;
      nodes += 1;
      if (nodes > limit) return false;
      var key = keyOf(list);
      if (seen.has(key)) return false;
      seen.add(key);

      var options = generateMoves(list);
      for (var i = 0; i < options.length; i++) {
        var fromIdx = options[i][0];
        var toIdx = options[i][1];
        path.push([fromIdx, toIdx]);
        if (dfs(applyMove(list, fromIdx, toIdx))) return true;
        path.pop();
      }
      return false;
    }

    return dfs(start) ? path.slice() : null;
  }

  /* ------------------------------ 关卡生成 ------------------------------ */
  function colorsFor(lvl) {
    return Math.min(8, 2 + lvl);
  }

  function generateLevel(lvl) {
    var count = colorsFor(lvl);
    var last = null;
    for (var attempt = 0; attempt < 20; attempt++) {
      var pool = [];
      for (var c = 0; c < count; c++) {
        for (var k = 0; k < CAP; k++) pool.push(c);
      }
      shuffle(pool);
      var list = [];
      for (var i = 0; i < count; i++) {
        list.push(pool.slice(i * CAP, (i + 1) * CAP));
      }
      list.push([], []);
      last = list;
      if (isSolved(list)) continue;
      var path = solvePath(list, 40000);
      if (path && path.length) return { bottles: list, colors: count };
    }
    return { bottles: last, colors: count };
  }

  /* ------------------------------ Three.js 初始化 ------------------------------ */
  function buildGlassGeometry() {
    var pts = [];
    pts.push(new THREE.Vector2(0.001, 0));
    pts.push(new THREE.Vector2(R - 0.14, 0));
    for (var i = 1; i <= 6; i++) {
      var a = (i / 6) * (Math.PI / 2);
      pts.push(new THREE.Vector2(R - 0.14 + Math.sin(a) * 0.14, 0.14 - Math.cos(a) * 0.14));
    }
    pts.push(new THREE.Vector2(R, 0.62));
    pts.push(new THREE.Vector2(R, BOTTLE_H));
    return new THREE.LatheGeometry(pts, 44);
  }

  function initScene() {
    var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    renderer = new THREE.WebGLRenderer({
      canvas: els.scene,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
    renderer.shadowMap.enabled = !coarse;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;

    scene = new THREE.Scene();
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);

    hemi = new THREE.HemisphereLight(0xffffff, 0x8a8578, 1.15);
    scene.add(hemi);

    sun = new THREE.DirectionalLight(0xffffff, 2.1);
    sun.position.set(4, 9, 5);
    sun.castShadow = !coarse;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -8;
    sun.shadow.camera.right = 8;
    sun.shadow.camera.top = 8;
    sun.shadow.camera.bottom = -8;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 30;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    scene.add(sun.target);

    shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.ShadowMaterial({ opacity: 0.16 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    glassGeo = buildGlassGeometry();
    liquidGeo = new THREE.CylinderGeometry(LIQ_R, LIQ_R, SEG_H, 28);
    ringGeo = new THREE.TorusGeometry(R + 0.004, 0.03, 10, 48);
    bottomRingGeo = new THREE.TorusGeometry(R - 0.05, 0.022, 8, 44);
    hintRingGeo = new THREE.RingGeometry(0.66, 0.78, 48);

    glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.16,
      roughness: 0.06,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    rimMat = new THREE.MeshStandardMaterial({ color: 0xaea89a, roughness: 0.45, metalness: 0.1 });

    streamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
    streamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 12), streamMat);
    streamMesh.visible = false;
    scene.add(streamMesh);

    refreshColors();
  }

  /* 按当前视角计算正交相机范围，保证旋转时瓶子不出框 */
  function applyCameraBounds() {
    var w = els.box.clientWidth;
    var h = els.box.clientHeight;
    if (!w || !h) return;
    var aspect = w / h;
    var cols = layout.cols;
    var rows = layout.rows;
    var maxX = ((cols - 1) * SPACING_X) / 2 + 0.9;
    var maxZ = ((rows - 1) * SPACING_Z) / 2 + 0.9;
    var sa = Math.abs(Math.sin(camAngle));
    var ca = Math.abs(Math.cos(camAngle));
    var sp = Math.sin(camPitch);
    var cp = Math.cos(camPitch);
    var needHalfW = maxX * ca + maxZ * sa;
    var needHalfH =
      maxX * sa * sp + maxZ * ca * sp + 1.6 * cp + 0.25 + zoom * ZOOM_EXTRA * cp * 1.15;
    var halfW = Math.max(needHalfW, needHalfH * aspect);
    var halfH = halfW / aspect;
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();
  }

  function fitCamera() {
    if (!renderer) return;
    var w = els.box.clientWidth;
    var h = els.box.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    applyCameraBounds();
    layoutDirty = true;
  }

  function updateZoom(dt) {
    var k = 1 - Math.exp(-10 * dt);
    if (Math.abs(zoomTarget - zoom) < 0.002) {
      if (zoom !== zoomTarget) {
        zoom = zoomTarget;
        return true;
      }
      return false;
    }
    zoom += (zoomTarget - zoom) * k;
    return true;
  }

  function updateCamera(dt) {
    var k = 1 - Math.exp(-9 * dt);
    var prevAngle = camAngle;
    var prevPitch = camPitch;
    camAngle += (camAngleTarget - camAngle) * k;
    camPitch += (camPitchTarget - camPitch) * k;
    if (Math.abs(camAngleTarget - camAngle) < 0.0003) camAngle = camAngleTarget;
    if (Math.abs(camPitchTarget - camPitch) < 0.0003) camPitch = camPitchTarget;
    var changed = Math.abs(prevAngle - camAngle) > 0.0002 || Math.abs(prevPitch - camPitch) > 0.0002;
    if (changed) {
      applyCameraBounds();
      layoutDirty = true;
    }

    var dist = 30;
    var tx = 0;
    var ty = 1.4;
    var tz = 0;
    var cp = Math.cos(camPitch);
    camera.position.set(
      tx + Math.sin(camAngle) * cp * dist,
      ty + Math.sin(camPitch) * dist,
      tz + Math.cos(camAngle) * cp * dist
    );
    camera.lookAt(tx, ty, tz);
    return changed;
  }

  /* ------------------------------ 颜色 ------------------------------ */
  function toneColor(index) {
    if (!toneColors[index]) {
      toneColors[index] = new THREE.Color(FP.cssVar('--tone-' + (index + 1), '#c2410c'));
    }
    return toneColors[index];
  }

  function refreshColors() {
    toneColors = {};
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (rimMat) rimMat.color.set(FP.cssVar(dark ? '--ink-3' : '--line-strong', '#aea89a'));
    if (glassMat) {
      glassMat.color.set(dark ? '#b9c9d9' : '#ffffff');
      glassMat.opacity = dark ? 0.13 : 0.16;
    }
    if (hemi) hemi.intensity = dark ? 0.9 : 1.15;
    if (sun) sun.intensity = dark ? 2.4 : 2.1;
    var accent = FP.cssVar('--accent', '#b4430e');
    hintRings.forEach(function (ring) {
      ring.material.color.set(accent);
    });
    needsRender = true;
    if (!animating) renderAllVisuals();
  }

  /* ------------------------------ 瓶子构建 ------------------------------ */
  function buildBottles() {
    for (var g = 0; g < bottleGroups.length; g++) scene.remove(bottleGroups[g]);
    bottleGroups = [];
    bottleSlots = [];
    hintRings = [];
    lifts = [];

    var n = bottles.length;
    var cols = Math.min(5, n);
    var rows = Math.ceil(n / cols);
    layout = { cols: cols, rows: rows };
    els.box.classList.toggle('is-two-rows', rows > 1);

    for (var i = 0; i < n; i++) {
      var col = i % cols;
      var row = Math.floor(i / cols);
      var x = (col - (cols - 1) / 2) * SPACING_X;
      var z = (row - (rows - 1) / 2) * SPACING_Z;

      var group = new THREE.Group();
      group.position.set(x, 0, z);
      group.userData = { index: i, baseX: x, baseZ: z };

      var glass = new THREE.Mesh(glassGeo, glassMat);
      glass.renderOrder = 2;
      group.add(glass);

      var topRing = new THREE.Mesh(ringGeo, rimMat);
      topRing.rotation.x = Math.PI / 2;
      topRing.position.y = BOTTLE_H;
      group.add(topRing);

      var bottomRing = new THREE.Mesh(bottomRingGeo, rimMat);
      bottomRing.rotation.x = Math.PI / 2;
      bottomRing.position.y = 0.035;
      group.add(bottomRing);

      var slots = [];
      for (var k = 0; k < CAP; k++) {
        var mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.02 });
        var liq = new THREE.Mesh(liquidGeo, mat);
        liq.castShadow = true;
        liq.visible = false;
        group.add(liq);
        slots.push(liq);
      }
      bottleSlots.push(slots);

      var ring = new THREE.Mesh(
        hintRingGeo,
        new THREE.MeshBasicMaterial({
          color: 0xb4430e,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02;
      ring.visible = false;
      group.add(ring);
      hintRings.push(ring);

      scene.add(group);
      bottleGroups.push(group);
      lifts.push(0);
    }

    renderAllVisuals();
    buildButtons();
    fitCamera();
    layoutDirty = true;
    needsRender = true;
  }

  /* partial: function(k, len) -> 该段高度比例 0..1 */
  function setBottleVisual(index, levels, partial) {
    var slots = bottleSlots[index];
    if (!slots) return;
    for (var k = 0; k < CAP; k++) {
      var mesh = slots[k];
      if (k >= levels.length) {
        mesh.visible = false;
        continue;
      }
      mesh.material.color.copy(toneColor(levels[k]));
      var s = partial ? partial(k, levels.length) : 1;
      s = Math.max(0, Math.min(1, s));
      if (s <= 0.001) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      mesh.scale.set(1, s, 1);
      mesh.position.y = BASE_Y + k * SEG_H + (SEG_H * s) / 2;
    }
  }

  function renderAllVisuals() {
    for (var i = 0; i < bottles.length; i++) {
      setBottleVisual(i, bottles[i]);
    }
  }

  /* ------------------------------ 按钮层 ------------------------------ */
  function bottleLabel(levels, index) {
    var n = index + 1;
    if (!levels.length) return T('water.bottleEmpty', { n: n });
    var sep = isEn() ? ', ' : '、';
    var names = levels.map(function (c) {
      return colorName(c);
    });
    return T('water.bottle', {
      n: n,
      colors: names.join(sep),
      fromBottom: T('water.fromBottom')
    });
  }

  function buildButtons() {
    els.layer.innerHTML = '';
    buttons = [];
    for (var i = 0; i < bottles.length; i++) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bottle-hit';
      btn.dataset.index = String(i);
      btn.innerHTML = '<span class="bottle-meta" aria-hidden="true"></span>';
      els.layer.appendChild(btn);
      buttons.push(btn);
    }
    updateButtons();
    layoutDirty = true;
  }

  function updateButtons() {
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      btn.setAttribute('aria-pressed', selected === i ? 'true' : 'false');
      btn.classList.toggle('is-selected', selected === i);
      btn.classList.toggle('is-hint-from', !!hint && hint[0] === i);
      btn.classList.toggle('is-hint-to', !!hint && hint[1] === i);
      btn.setAttribute('aria-label', bottleLabel(bottles[i], i));
      var meta = btn.querySelector('.bottle-meta');
      var top = bottles[i].length ? bottles[i][bottles[i].length - 1] : -1;
      if (top >= 0) {
        meta.innerHTML =
          '<span class="bottle-tag" style="--c: var(--tone-' + (top + 1) + ')">' +
          LETTERS[top] + '</span><span class="bottle-no">' + (i + 1) + '</span>';
      } else {
        meta.innerHTML =
          '<span class="bottle-tag is-empty"></span><span class="bottle-no">' + (i + 1) + '</span>';
      }
    }
  }

  function layoutButtons() {
    var w = els.box.clientWidth;
    var h = els.box.clientHeight;
    if (!w || !h) return;
    var twoRows = layout.rows > 1;

    /* 两行布局时按行间距限制按钮高度，避免上下两行按钮重叠误触 */
    var gapPx = Infinity;
    if (twoRows) {
      var g0 = new THREE.Vector3(0, 0, -SPACING_Z / 2).project(camera);
      var g1 = new THREE.Vector3(0, 0, SPACING_Z / 2).project(camera);
      gapPx = Math.abs((-g1.y * 0.5 + 0.5 - (-g0.y * 0.5 + 0.5)) * h);
    }

    for (var i = 0; i < bottleGroups.length; i++) {
      var g = bottleGroups[i];
      var bx = g.userData.baseX;
      var bz = g.userData.baseZ;
      var top = new THREE.Vector3(bx, BOTTLE_H + 0.1, bz).project(camera);
      var bot = new THREE.Vector3(bx, 0, bz).project(camera);
      var left = new THREE.Vector3(bx - 0.62, 1.5, bz).project(camera);
      var right = new THREE.Vector3(bx + 0.62, 1.5, bz).project(camera);

      var ty = (-top.y * 0.5 + 0.5) * h;
      var by = (-bot.y * 0.5 + 0.5) * h;
      var lx = (left.x * 0.5 + 0.5) * w;
      var rx = (right.x * 0.5 + 0.5) * w;
      var sx = (lx + rx) / 2;

      var bw = Math.max(44, Math.abs(rx - lx) + 10);
      var bh = Math.max(44, by - ty + 10);
      if (twoRows) bh = Math.min(bh, Math.max(44, gapPx * 0.86));

      var btn = buttons[i];
      if (!btn) continue;
      btn.style.left = (sx - bw / 2).toFixed(1) + 'px';
      btn.style.top = (by - bh + 4).toFixed(1) + 'px';
      btn.style.width = bw.toFixed(1) + 'px';
      btn.style.height = bh.toFixed(1) + 'px';
    }
  }

  /* ------------------------------ 统计与覆盖层 ------------------------------ */
  function sortedCount() {
    var count = 0;
    for (var i = 0; i < bottles.length; i++) {
      var b = bottles[i];
      if (b.length !== CAP) continue;
      var same = true;
      for (var k = 1; k < b.length; k++) {
        if (b[k] !== b[0]) {
          same = false;
          break;
        }
      }
      if (same) count += 1;
    }
    return count;
  }

  function updateStats() {
    els.level.textContent = String(level);
    els.moves.textContent = String(moves);
    els.sorted.textContent = sortedCount() + ' / ' + colors;
    els.undoBtn.disabled = state !== 'playing' || history.length === 0 || animating;
    els.hintBtn.disabled = state !== 'playing' || animating;
  }

  function showWinOverlay() {
    els.overlayKicker.textContent = T('water.winKicker', { level: level });
    els.overlayTitle.textContent = T('water.winTitle');
    els.overlayText.textContent = T('water.winText', { moves: moves });
  }

  /* ------------------------------ 倒水动画 ------------------------------ */
  function startPourAnim(fromIdx, toIdx, moved, color, prevFrom, prevTo, newTo) {
    var fromGroup = bottleGroups[fromIdx];
    var toGroup = bottleGroups[toIdx];
    var side = fromGroup.userData.baseX <= toGroup.userData.baseX ? -1 : 1;

    pourAnim = {
      from: fromIdx,
      to: toIdx,
      moved: moved,
      color: color,
      prevFrom: prevFrom,
      prevTo: prevTo,
      newTo: newTo,
      start: performance.now(),
      side: side,
      fromBase: new THREE.Vector3(fromGroup.userData.baseX, 0, fromGroup.userData.baseZ),
      hover: new THREE.Vector3(
        toGroup.userData.baseX + side * POUR_SIDE,
        POUR_LIFT,
        toGroup.userData.baseZ + 0.1
      ),
      tilt: side * POUR_TILT,
      finalized: false
    };
    animating = true;
    zoomTarget = 1;
    els.layer.classList.add('is-busy');
    setBottleVisual(fromIdx, prevFrom);
    setBottleVisual(toIdx, prevTo);
    streamMesh.visible = false;
    updateStats();
  }

  function updatePourAnim(now) {
    if (!pourAnim) return false;
    var u = Math.min(1, (now - pourAnim.start) / POUR_MS);
    var fromGroup = bottleGroups[pourAnim.from];
    var toGroup = bottleGroups[pourAnim.to];
    var base = pourAnim.fromBase;
    var hover = pourAnim.hover;
    var tilt = pourAnim.tilt;

    function lerp(a, b, t) {
      return a + (b - a) * t;
    }
    function easeOut(t) {
      return 1 - Math.pow(1 - t, 3);
    }
    function easeInOut(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    if (u < POUR_SPLIT_A) {
      var a = easeOut(u / POUR_SPLIT_A);
      fromGroup.position.set(lerp(base.x, hover.x, a), lerp(0, hover.y, a), lerp(base.z, hover.z, a));
      fromGroup.rotation.z = tilt * a;
      streamMesh.visible = false;
    } else if (u < POUR_SPLIT_B) {
      var b = (u - POUR_SPLIT_A) / (POUR_SPLIT_B - POUR_SPLIT_A);
      fromGroup.position.set(hover.x, hover.y + Math.sin(b * Math.PI) * 0.04, hover.z);
      fromGroup.rotation.z = tilt;

      var poured = pourAnim.moved * b;
      var prevFrom = pourAnim.prevFrom;
      var prevTo = pourAnim.prevTo;
      var newTo = pourAnim.newTo;
      var movedCount = pourAnim.moved;

      setBottleVisual(pourAnim.from, prevFrom, function (k, len) {
        var j = len - 1 - k;
        if (j < movedCount) return poured - j;
        return 1;
      });

      var oldLen = prevTo.length;
      setBottleVisual(pourAnim.to, newTo, function (k) {
        if (k >= oldLen) return poured - (k - oldLen);
        return 1;
      });

      streamMesh.visible = true;
      streamMat.color.copy(toneColor(pourAnim.color));
      streamMat.opacity = Math.min(1, b * 7, (1 - b) * 7) * 0.95;

      var mouth = new THREE.Vector3(
        fromGroup.position.x - Math.sin(fromGroup.rotation.z) * BOTTLE_H,
        fromGroup.position.y + Math.cos(fromGroup.rotation.z) * BOTTLE_H,
        fromGroup.position.z
      );
      var targetPoint = new THREE.Vector3(
        toGroup.position.x,
        BOTTLE_H - 0.02,
        toGroup.position.z
      );
      var mid = mouth.clone().add(targetPoint).multiplyScalar(0.5);
      var len = mouth.distanceTo(targetPoint);
      streamMesh.position.copy(mid);
      streamMesh.scale.set(1, len, 1);
      streamMesh.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        targetPoint.clone().sub(mouth).normalize()
      );
    } else {
      var c = easeInOut((u - POUR_SPLIT_B) / (1 - POUR_SPLIT_B));
      fromGroup.position.set(lerp(hover.x, base.x, c), lerp(hover.y, 0, c), lerp(hover.z, base.z, c));
      fromGroup.rotation.z = tilt * (1 - c);
      streamMesh.visible = false;
      if (!pourAnim.finalized) {
        pourAnim.finalized = true;
        setBottleVisual(pourAnim.from, bottles[pourAnim.from]);
        setBottleVisual(pourAnim.to, bottles[pourAnim.to]);
      }
    }

    if (u >= 1) {
      fromGroup.position.set(base.x, 0, base.z);
      fromGroup.rotation.z = 0;
      streamMesh.visible = false;
      pourAnim = null;
      animating = false;
      els.layer.classList.remove('is-busy');
      layoutDirty = true;
      updateStats();
      if (pendingWin) {
        pendingWin = false;
        win();
      }
    }
    return true;
  }

  /* ------------------------------ 流程 ------------------------------ */
  function clearHintTimer() {
    window.clearTimeout(hintTimer);
    hintTimer = null;
  }

  function resetToInitial() {
    clearHintTimer();
    animating = false;
    pourAnim = null;
    pendingWin = false;
    zoom = 0;
    zoomTarget = 0;
    if (streamMesh) streamMesh.visible = false;
    els.layer.classList.remove('is-busy');

    bottles = clone(initial.bottles);
    history = [];
    moves = 0;
    selected = null;
    hint = null;
    hintPath = null;
    state = 'playing';
    els.overlay.hidden = true;
    buildBottles();
    updateStats();
  }

  function startLevel(lvl) {
    level = Math.max(1, Math.min(MAX_LEVEL, lvl));
    initial = generateLevel(level);
    colors = initial.colors;
    resetToInitial();
  }

  function win() {
    state = 'won';
    clearHintTimer();
    hint = null;
    hintPath = null;
    selected = null;
    FP.store.set('water-sort:level', level + 1);
    FP.sfx.win();
    showWinOverlay();
    els.overlay.hidden = false;
    renderAllVisuals();
    updateButtons();
    updateStats();
    els.nextBtn.focus({ preventScroll: true });
    FP.announce(T('water.annWin', { level: level, moves: moves }));
  }

  function nextLevel() {
    FP.sfx.tap();
    startLevel(level + 1);
    FP.announce(T('water.annLevel', { level: level }));
    if (buttons[0]) buttons[0].focus({ preventScroll: true });
  }

  function restart() {
    if (animating) return;
    FP.sfx.tap();
    resetToInitial();
    FP.announce(T('water.annRestart'));
  }

  function undo() {
    if (state !== 'playing' || !history.length || animating) return;
    clearHintTimer();
    var prev = history.pop();
    bottles = prev.bottles;
    moves = prev.moves;
    selected = null;
    hint = null;
    hintPath = null;
    renderAllVisuals();
    updateButtons();
    updateStats();
    FP.sfx.tap();
    FP.announce(T('water.annUndo'));
  }

  function hintAction() {
    if (state !== 'playing' || animating) return;
    if (!hintPath || !hintPath.length) {
      hintPath = solvePath(bottles, 160000);
    }
    if (!hintPath || !hintPath.length) {
      hint = null;
      hintPath = null;
      FP.announce(T('water.annNoHint'));
      return;
    }
    clearHintTimer();
    hint = hintPath[0];
    selected = null;
    updateButtons();
    FP.sfx.tap();
    FP.announce(T('water.annHint', { from: hint[0] + 1, to: hint[1] + 1 }));
    hintTimer = window.setTimeout(function () {
      hint = null;
      updateButtons();
    }, 2800);
  }

  function pour(fromIdx, toIdx) {
    clearHintTimer();
    hint = null;
    if (hintPath && hintPath.length && hintPath[0][0] === fromIdx && hintPath[0][1] === toIdx) {
      hintPath.shift();
      if (!hintPath.length) hintPath = null;
    } else {
      hintPath = null;
    }

    var prevBottles = clone(bottles);
    history.push({ bottles: clone(bottles), moves: moves });
    var from = bottles[fromIdx];
    var to = bottles[toIdx];
    var color = from[from.length - 1];
    var moved = 0;
    while (from.length && from[from.length - 1] === color && to.length < CAP) {
      to.push(from.pop());
      moved += 1;
    }
    moves += 1;
    selected = null;
    updateButtons();
    updateStats();
    startPourAnim(fromIdx, toIdx, moved, color, prevBottles[fromIdx], prevBottles[toIdx], bottles[toIdx]);
    FP.sfx.drop();
    if (isSolved(bottles)) {
      pendingWin = true;
    } else {
      FP.announce(T('water.annPoured', { moves: moves }));
    }
  }

  function handleBottle(index) {
    if (state !== 'playing' || animating) return;
    clearHintTimer();
    hint = null;

    if (selected === null) {
      if (!bottles[index].length) {
        updateButtons();
        FP.announce(T('water.annEmpty'));
        return;
      }
      selected = index;
      FP.sfx.tap();
      updateButtons();
      FP.announce(T('water.annSelected', { n: index + 1 }));
      return;
    }

    if (selected === index) {
      selected = null;
      FP.sfx.tap();
      updateButtons();
      FP.announce(T('water.annDeselected'));
      return;
    }

    if (canPour(bottles, selected, index)) {
      pour(selected, index);
      return;
    }

    if (bottles[index].length) {
      selected = index;
      FP.sfx.tap();
      updateButtons();
      FP.announce(T('water.annSelected', { n: index + 1 }));
    } else {
      selected = null;
      updateButtons();
      FP.announce(T('water.annCantPour'));
    }
  }

  /* ------------------------------ 主循环 ------------------------------ */
  function updateLifts(dt) {
    var k = 1 - Math.exp(-12 * dt);
    var changed = false;
    for (var i = 0; i < bottleGroups.length; i++) {
      if (pourAnim && pourAnim.from === i) continue;
      var target = selected === i ? 0.32 : 0;
      if (Math.abs(target - lifts[i]) < 0.002) {
        if (lifts[i] !== target) {
          lifts[i] = target;
          changed = true;
        }
      } else {
        lifts[i] += (target - lifts[i]) * k;
        changed = true;
      }
      bottleGroups[i].position.y = lifts[i];
    }
    return changed;
  }

  function updateHintRings(dt) {
    ringTime += dt;
    var pulse = 0.5 + 0.5 * Math.sin(ringTime * 5);
    var anyOn = false;
    for (var i = 0; i < hintRings.length; i++) {
      var ring = hintRings[i];
      var on = !!hint && (hint[0] === i || hint[1] === i) && !animating;
      ring.visible = on;
      if (on) {
        anyOn = true;
        var s = 1 + pulse * 0.1;
        ring.scale.set(s, s, 1);
        ring.material.opacity = 0.45 + 0.45 * pulse;
      }
    }
    var changed = anyOn !== hintShown || anyOn;
    hintShown = anyOn;
    return changed;
  }

  function tick(now) {
    if (!lastTime) lastTime = now;
    var dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    var active = updateCamera(dt);
    if (updateZoom(dt)) {
      applyCameraBounds();
      layoutDirty = true;
      active = true;
    }
    if (updateLifts(dt)) active = true;
    if (updatePourAnim(now)) active = true;
    if (updateHintRings(dt)) active = true;

    if (layoutDirty) {
      camera.updateMatrixWorld();
      layoutButtons();
      layoutDirty = false;
      active = true;
    }

    /* 静止时不重绘，降低手机 GPU 负载 */
    if (active || needsRender) {
      renderer.render(scene, camera);
      needsRender = false;
    }
    window.requestAnimationFrame(tick);
  }

  /* ------------------------------ 事件 ------------------------------ */
  els.layer.addEventListener('click', function (e) {
    if (Date.now() < suppressClickUntil) return;
    var btn = e.target.closest ? e.target.closest('[data-index]') : null;
    if (!btn) return;
    handleBottle(Number(btn.getAttribute('data-index')));
  });

  /* 拖动旋转视角（从任意位置开始，移动超过阈值才视为旋转） */
  els.box.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (state !== 'playing') return;
    if (e.target.closest && e.target.closest('.overlay-card')) return;
    press = { x: e.clientX, y: e.clientY, angle: camAngleTarget, pitch: camPitchTarget, moved: false };
  });

  els.box.addEventListener('pointermove', function (e) {
    if (!press) return;
    var dx = e.clientX - press.x;
    var dy = e.clientY - press.y;
    if (!press.moved && Math.abs(dx) + Math.abs(dy) < 7) return;
    press.moved = true;
    suppressClickUntil = Date.now() + 250;
    camAngleTarget = clamp(press.angle + dx * 0.005, -0.6, 0.6);
    camPitchTarget = clamp(press.pitch + dy * 0.003, 0.24, 0.62);
    layoutDirty = true;
  });

  function endPress() {
    press = null;
  }

  els.box.addEventListener('pointerup', endPress);
  els.box.addEventListener('pointercancel', endPress);

  els.undoBtn.addEventListener('click', undo);
  els.hintBtn.addEventListener('click', hintAction);
  els.restartBtn.addEventListener('click', restart);
  els.nextBtn.addEventListener('click', nextLevel);

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    var key = e.key.toLowerCase();

    if (key === 'escape' && selected !== null && state === 'playing' && !animating) {
      selected = null;
      updateButtons();
      FP.announce(T('water.annDeselected'));
      return;
    }
    if (key === 'u') {
      e.preventDefault();
      undo();
    } else if (key === 'h') {
      e.preventDefault();
      hintAction();
    } else if (key === 'r') {
      e.preventDefault();
      restart();
    }
  });

  window.addEventListener('frontplay:themechange', function () {
    refreshColors();
  });

  window.addEventListener('frontplay:langchange', function () {
    updateButtons();
    if (state === 'won') showWinOverlay();
  });

  window.addEventListener('resize', fitCamera);
  if (window.ResizeObserver) {
    new ResizeObserver(fitCamera).observe(els.box);
  }

  /* ------------------------------ 启动 ------------------------------ */
  initScene();
  var saved = Number(FP.store.get('water-sort:level', 1));
  if (!isFinite(saved) || saved < 1) saved = 1;
  startLevel(Math.min(MAX_LEVEL, Math.floor(saved)));
  window.requestAnimationFrame(tick);
})();

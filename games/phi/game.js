import * as THREE from '../../shared/vendor/three.module.min.js';

(function () {
  'use strict';

  var FP = window.FrontPlay;
  FP.i18n.register({
    zh: {
      'crowd.pageTitle': '人群冲刺 · FrontPlay', 'crowd.title': '人群冲刺', 'crowd.tagline': '选对数字通道，带领队伍冲到终点。',
      'crowd.people': '队伍人数', 'crowd.progress': '冲刺进度', 'crowd.best': '最高人数', 'crowd.readyKicker': '准备冲刺', 'crowd.readyTitle': '带领蓝色队伍前进',
      'crowd.readyText': '道路会不断向前延伸，选择数字门让队伍变得更多。', 'crowd.help': '使用 ← / →、A / D，或点击道路下方按钮选择通道。', 'crowd.noCanvas': '你的浏览器不支持 Canvas。',
      'crowd.winKicker': '战斗胜利', 'crowd.loseKicker': '战斗失败', 'crowd.winTitle': '蓝队获胜！', 'crowd.loseTitle': '红队获胜',
      'crowd.winText': '你的 {blue} 人击败了 {red} 人。', 'crowd.loseText': '你的 {blue} 人输给了 {red} 人。', 'crowd.again': '再冲一次', 'crowd.gate': '选择 {op}',
      'crowd.add': '队伍增加 {value}', 'crowd.sub': '队伍减少 {value}', 'crowd.mul': '队伍乘以 {value}', 'crowd.div': '队伍除以 {value}', 'crowd.battle': '前方战斗！'
    },
    en: {
      'crowd.pageTitle': 'Crowd Rush · FrontPlay', 'crowd.title': 'Crowd Rush', 'crowd.tagline': 'Choose the right gates and lead your crowd to the finish.',
      'crowd.people': 'Crowd', 'crowd.progress': 'Progress', 'crowd.best': 'Best crowd', 'crowd.readyKicker': 'Ready to rush', 'crowd.readyTitle': 'Lead the blue crowd',
      'crowd.readyText': 'The road keeps moving. Pick number gates to grow your crowd.', 'crowd.help': 'Use ← / →, A / D, or tap the buttons below the road.', 'crowd.noCanvas': 'Canvas is not supported.',
      'crowd.winKicker': 'Battle won', 'crowd.loseKicker': 'Battle lost', 'crowd.winTitle': 'Blue team wins!', 'crowd.loseTitle': 'Red team wins',
      'crowd.winText': 'Your {blue} people defeated {red}.', 'crowd.loseText': 'Your {blue} people lost to {red}.', 'crowd.again': 'Rush again', 'crowd.gate': 'Choose {op}',
      'crowd.add': 'Crowd +{value}', 'crowd.sub': 'Crowd -{value}', 'crowd.mul': 'Crowd ×{value}', 'crowd.div': 'Crowd ÷{value}', 'crowd.battle': 'Battle ahead!'
    }
  });

  function T(key, vars) { return FP.i18n.t(key, vars); }
  var els = {
    canvas: document.getElementById('crowd-canvas'), stage: document.getElementById('crowd-stage'), overlay: document.getElementById('crowd-overlay'),
    overlayKicker: document.getElementById('overlay-kicker'), overlayTitle: document.getElementById('overlay-title'), overlayText: document.getElementById('overlay-text'),
    start: document.getElementById('start-btn'), people: document.getElementById('people-count'), best: document.getElementById('best-count'), progress: document.getElementById('progress-fill'), toast: document.getElementById('crowd-toast'),
    leftGate: document.getElementById('left-gate'), rightGate: document.getElementById('right-gate')
  };
  var laneButtons = Array.prototype.slice.call(document.querySelectorAll('.lane-button'));

  var renderer = new THREE.WebGLRenderer({ canvas: els.canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fd3ef);
  scene.fog = new THREE.Fog(0x9fd3ef, 40, 150);
  var camera = new THREE.PerspectiveCamera(46, 1, 0.1, 180);
  camera.position.set(0, 5.5, 11);
  var hemi = new THREE.HemisphereLight(0xe7f5ff, 0x80654b, 2.2);
  scene.add(hemi);
  var sun = new THREE.DirectionalLight(0xfff1d1, 3.2);
  sun.position.set(-12, 22, 14); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -30; sun.shadow.camera.right = 30; sun.shadow.camera.top = 35; sun.shadow.camera.bottom = -25; scene.add(sun);
  var world = new THREE.Group(); scene.add(world);
  var road = new THREE.Group(); var scenery = new THREE.Group(); var gatesGroup = new THREE.Group(); world.add(road, scenery, gatesGroup);
  var crowdGroup = new THREE.Group(); scene.add(crowdGroup);
  var enemyGroup = new THREE.Group(); scene.add(enemyGroup);
  var state = 'ready';
  var people = 10; var enemy = 48; var best = Number(FP.store.get('best:phi-rush', 10)) || 10; var progress = 0; var selectedLane = 0; var gateCursor = 0; var gates = []; var last = performance.now(); var battleTime = 0; var rngSeed = 1234; var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var blueMat = new THREE.MeshStandardMaterial({ color: 0x2777dc, roughness: .74 }); var blueHeadMat = new THREE.MeshStandardMaterial({ color: 0x9ccfff, roughness: .66 }); var redMat = new THREE.MeshStandardMaterial({ color: 0xd84f57, roughness: .74 }); var redHeadMat = new THREE.MeshStandardMaterial({ color: 0xffafb0, roughness: .66 });
  var roadMatA = new THREE.MeshStandardMaterial({ color: 0xddd7c7, roughness: 1 }); var roadMatB = new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 1 }); var grassMat = new THREE.MeshStandardMaterial({ color: 0x74ad78, roughness: 1 });
  // 新增材质：道路标记
  var lineMat = new THREE.MeshBasicMaterial({ color: 0xfff1d1 });
  // 新增材质：花朵和小石头
  var flowerMats = [new THREE.MeshBasicMaterial({ color: 0xff7eb6 }), new THREE.MeshBasicMaterial({ color: 0x7afcff }), new THREE.MeshBasicMaterial({ color: 0xfffe66 }), new THREE.MeshBasicMaterial({ color: 0xffffff })];
  var stoneMats = [new THREE.MeshBasicMaterial({ color: 0xcccccc }), new THREE.MeshBasicMaterial({ color: 0x999999 }), new THREE.MeshBasicMaterial({ color: 0x777777 })];
  // 新增材质：发光效果
  var glowBlueMat = new THREE.MeshBasicMaterial({ color: 0x2777dc, transparent: true, opacity: 0.3 });
  var glowRedMat = new THREE.MeshBasicMaterial({ color: 0xd84f57, transparent: true, opacity: 0.3 });
  var box = new THREE.BoxGeometry(1, 1, 1); var smallBox = new THREE.BoxGeometry(.36, .56, .34); var headBox = new THREE.BoxGeometry(.32, .32, .32);
  function random() { rngSeed = (rngSeed * 9301 + 49297) % 233280; return rngSeed / 233280; }
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function fit() { var r = els.canvas.getBoundingClientRect(); renderer.setSize(Math.max(320, r.width), Math.max(260, r.width * 2 / 3), false); camera.aspect = r.width / (r.width * 2 / 3); camera.updateProjectionMatrix(); }
  function updateHud() { els.people.textContent = String(people); els.best.textContent = String(best); els.progress.style.width = Math.round(clamp(progress / 100, 0, 1) * 100) + '%'; }
  function clearGroup(group) { while (group.children.length) group.remove(group.children[group.children.length - 1]); }
  var tileGeo = new THREE.BoxGeometry(16, .35, 6), grassGeo = new THREE.BoxGeometry(7, .25, 6);
  var dashGeo = new THREE.BoxGeometry(.26, .04, 1.9), edgeGeo = new THREE.BoxGeometry(.16, .04, 6);
  function makeRoad() {
    while (road.children.length) road.remove(road.children[0]);
    for (var i = 0; i < 28; i++) { var tile = new THREE.Mesh(tileGeo, i % 2 ? roadMatA : roadMatB); tile.position.set(0, -.28, -i * 6); tile.receiveShadow = true; road.add(tile); }
    for (var j = 0; j < 28; j++) { [-11, 11].forEach(function (x) { var side = new THREE.Mesh(grassGeo, grassMat); side.position.set(x, -.34, -j * 6); side.receiveShadow = true; road.add(side); }); }
    // 道路标线：中间虚线 + 两侧实线边线 + 向前箭头
    for (var k = 0; k < 28; k++) {
      var zc = -k * 6;
      var dash = new THREE.Mesh(dashGeo, lineMat); dash.position.set(0, -.1, zc); road.add(dash);
      [-5.5, 5.5].forEach(function (x) { var edge = new THREE.Mesh(edgeGeo, lineMat); edge.position.set(x, -.1, zc); road.add(edge); });
      if (k % 2 === 0) { // 每两块砖放一个箭头，增强前进感
        [-3.2, 3.2].forEach(function (x) {
          var chevron = new THREE.Group();
          var left = new THREE.Mesh(new THREE.BoxGeometry(1.1, .04, .28), lineMat);
          var right = left.clone();
          left.position.set(-.42, 0, .2); left.rotation.y = .62;
          right.position.set(.42, 0, .2); right.rotation.y = -.62;
          chevron.add(left, right);
          chevron.position.set(x, -.1, zc - 1.1);
          road.add(chevron);
        });
      }
    }
  }
  function makeScenery() {
    while (scenery.children.length) scenery.remove(scenery.children[0]);
    var trunkGeo = new THREE.BoxGeometry(.35, 1.8, .35), leafGeo = new THREE.BoxGeometry(1.7, 1.7, 1.7);
    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b5c3b });
    var leafMatA = new THREE.MeshStandardMaterial({ color: 0x4d9962 }), leafMatB = new THREE.MeshStandardMaterial({ color: 0x6bb47b });
    for (var i = 0; i < 36; i++) {
      var side = i % 2 ? 1 : -1; var prop = new THREE.Group();
      var trunk = new THREE.Mesh(trunkGeo, trunkMat);
      var top = new THREE.Mesh(leafGeo, i % 3 ? leafMatA : leafMatB);
      trunk.position.y = .7; top.position.y = 1.9; top.castShadow = true;
      prop.add(trunk, top);
      prop.position.set(side * (13 + random() * 3), 0, -i * 5 - random() * 4);
      prop.rotation.y = random();
      scenery.add(prop);
    }
    // 草地点缀：花朵与石子，让两侧不再空旷
    var flowerGeo = new THREE.BoxGeometry(.16, .16, .16), stemGeo = new THREE.BoxGeometry(.06, .3, .06);
    var stemMat = new THREE.MeshBasicMaterial({ color: 0x4a8f55 });
    var pebbleGeo = new THREE.BoxGeometry(.22, .12, .18);
    for (var f = 0; f < 90; f++) {
      var grassSide = f % 2 ? 1 : -1;
      var gx = grassSide * (8.2 + random() * 5.6);
      var gz = -random() * 168;
      if (f % 3 === 0) {
        var pebble = new THREE.Mesh(pebbleGeo, stoneMats[f % stoneMats.length]);
        pebble.position.set(gx, -.19, gz); pebble.rotation.y = random() * 3;
        scenery.add(pebble);
      } else {
        var bloom = new THREE.Group();
        var stem = new THREE.Mesh(stemGeo, stemMat);
        var head = new THREE.Mesh(flowerGeo, flowerMats[f % flowerMats.length]);
        stem.position.y = .12; head.position.y = .32;
        bloom.add(stem, head);
        bloom.position.set(gx, -.19, gz);
        bloom.scale.setScalar(.8 + random() * .6);
        scenery.add(bloom);
      }
    }
  }
  function textTexture(text, color) {
    var c = document.createElement('canvas'); c.width = 256; c.height = 128;
    var x = c.getContext('2d');
    x.clearRect(0, 0, c.width, c.height);
    // 外发光效果
    x.shadowColor = color; x.shadowBlur = 22;
    x.fillStyle = 'rgba(255,255,255,.97)';
    x.beginPath(); x.roundRect(10, 10, 236, 108, 22); x.fill();
    x.shadowBlur = 0;
    x.strokeStyle = color; x.lineWidth = 9; x.stroke();
    // 顶部高光，让牌子有厚度感
    var grad = x.createLinearGradient(0, 10, 0, 60);
    grad.addColorStop(0, 'rgba(255,255,255,.9)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = grad; x.beginPath(); x.roundRect(12, 12, 232, 46, 18); x.fill();
    x.fillStyle = '#202a38'; x.font = 'bold 66px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 128, 68);
    var tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    return tex;
  }
  function makeGate(op, index, lane) {
    var g = new THREE.Group();
    var x = lane ? 3.2 : -3.2;
    var color = lane ? 0xd84f57 : 0x2777dc;
    var postMat = new THREE.MeshStandardMaterial({ color: color, roughness: .62, emissive: color, emissiveIntensity: .18 });
    var postA = new THREE.Mesh(new THREE.BoxGeometry(.3, 3.6, .3), postMat);
    var postB = postA.clone();
    postA.position.set(x - 1.9, 1.65, 0); postB.position.set(x + 1.9, 1.65, 0);
    var top = new THREE.Mesh(new THREE.BoxGeometry(4.1, .25, .35), postMat);
    top.position.set(x, 3.35, 0);
    // 门槛发光条：玩家将要穿过的位置
    var threshold = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.1), new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: .22, side: THREE.DoubleSide }));
    threshold.rotation.x = -Math.PI / 2; threshold.position.set(x, .02, 0);
    var sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(op[0] + op[1], lane ? '#d84f57' : '#2777dc'), transparent: true, depthTest: false }));
    sign.scale.set(2.9, 1.45, 1); sign.position.set(x, 4.35, 0);
    // 立柱顶端的小球，指示通道颜色
    var capGeo = new THREE.SphereGeometry(.2, 12, 10);
    var capMat = new THREE.MeshBasicMaterial({ color: lane ? 0xff8f96 : 0x8bc4ff });
    var capA = new THREE.Mesh(capGeo, capMat); var capB = new THREE.Mesh(capGeo, capMat);
    capA.position.set(x - 1.9, 3.6, 0); capB.position.set(x + 1.9, 3.6, 0);
    g.add(postA, postB, top, threshold, sign, capA, capB);
    g.userData.op = op; g.userData.lane = lane; g.userData.threshold = threshold; g.userData.sign = sign;
    return g;
  }
  function makeGateSet(index) { var ops = [['+', 8 + Math.floor(random() * 13)], ['-', 3 + Math.floor(random() * 8)], ['×', random() > .45 ? 2 : 3], ['÷', 2]]; var a = ops[Math.floor(random() * ops.length)]; var b = ops[Math.floor(random() * ops.length)]; while (a[0] === b[0] && a[1] === b[1]) b = ops[Math.floor(random() * ops.length)]; return { group: new THREE.Group(), ops: [a, b], resolved: false }; }
  function buildGates() { gates.forEach(function (g) { gatesGroup.remove(g.group); }); gates = []; for (var i = 0; i < 6; i++) { var set = makeGateSet(i); set.group.add(makeGate(set.ops[0], i, 0), makeGate(set.ops[1], i, 1)); set.group.position.z = -24 - i * 26; set.group.userData.index = i; gates.push(set); gatesGroup.add(set.group); } updateGateUi(); }
  var armGeo = new THREE.BoxGeometry(.11, .3, .11);
  function makePerson(mat, headMat, i) {
    var g = new THREE.Group();
    var body = new THREE.Mesh(smallBox, mat);
    var head = new THREE.Mesh(headBox, headMat);
    body.position.y = .44; head.position.y = .92;
    body.castShadow = true; head.castShadow = true;
    var armA = new THREE.Mesh(armGeo, mat); var armB = new THREE.Mesh(armGeo, mat);
    armA.position.set(-.22, .58, 0); armB.position.set(.22, .58, 0);
    g.add(body, head, armA, armB);
    g.userData.phase = i * .63;
    g.userData.baseY = 0;
    g.userData.armA = armA; g.userData.armB = armB;
    return g;
  }
  function rebuildCrowd(group, count, mat, headMat) { clearGroup(group); var visible = Math.min(90, count); for (var i = 0; i < visible; i++) { var p = makePerson(mat, headMat, i); var row = Math.floor(i / 10); var col = i % 10; p.position.set((col - 4.5) * .48 + (row % 2) * .12, 0, -row * .42); group.add(p); } if (count > visible) { group.userData.extra = count - visible; } else group.userData.extra = 0; }
  function setCrowdPositions() { if (state === 'running' || state === 'ready') { crowdGroup.position.x = 0; crowdGroup.position.z = 1.1; enemyGroup.visible = false; } }
  function rebuildCrowds() { rebuildCrowd(crowdGroup, people, blueMat, blueHeadMat); rebuildCrowd(enemyGroup, enemy, redMat, redHeadMat); setCrowdPositions(); }
  function updateGateUi() {
    if (!gates[gateCursor]) { els.leftGate.textContent = '—'; els.rightGate.textContent = '—'; return; }
    els.leftGate.textContent = gates[gateCursor].ops[0][0] + gates[gateCursor].ops[0][1];
    els.rightGate.textContent = gates[gateCursor].ops[1][0] + gates[gateCursor].ops[1][1];
    laneButtons.forEach(function (b, i) { b.classList.toggle('is-selected', i === selectedLane); });
  }
  function updateGateHighlight() {
    var current = gates[gateCursor];
    if (!current || !current.group) return;
    var pulse = Math.sin(performance.now() * .006) * .12 + .26;
    current.group.children.forEach(function (gate) {
      var selected = gate.userData.lane === selectedLane;
      var threshold = gate.userData.threshold;
      var sign = gate.userData.sign;
      if (threshold) threshold.material.opacity = selected ? pulse : .14;
      if (sign) {
        var k = selected ? 1 + pulse * .16 : 1;
        sign.scale.set(2.9 * k, 1.45 * k, 1);
      }
    });
  }
  function showToast(text) { els.toast.textContent = text; els.toast.classList.remove('show'); void els.toast.offsetWidth; els.toast.classList.add('show'); }
  function applyOp(op) { if (op[0] === '+') people += op[1]; else if (op[0] === '-') people -= op[1]; else if (op[0] === '×') people *= op[1]; else people = Math.floor(people / op[1]); people = Math.max(1, Math.floor(people)); rebuildCrowd(crowdGroup, people, blueMat, blueHeadMat); updateHud(); }
  function chooseLane(lane) {
    if (state !== 'running') return;
    selectedLane = lane;
    updateGateUi();
    var op = gates[gateCursor] && gates[gateCursor].ops[lane];
    if (op) {
      showToast(T('crowd.gate', { op: op[0] + op[1] }));
      // 选中时爆发小粒子
      spawnBurst(lane ? 3.2 : -3.2, 1.8, -24 - gateCursor * 26, lane ? 0xd84f57 : 0x2777dc, reduced ? 6 : 12, 2.4);
    }
    FP.sfx.tap();
  }
  function start() {
    state = 'running'; progress = 0; gateCursor = 0; selectedLane = 0; people = 10;
    enemy = 42 + Math.floor(random() * 28);
    rngSeed = Date.now() % 100000; battleTime = 0; clashTimer = 0; battleRoomShook = false; cameraShake = 0;
    els.overlay.hidden = true;
    clearParticles(); pulseRings.forEach(function (r) { scene.remove(r); r.geometry.dispose(); r.material.dispose(); }); pulseRings.length = 0;
    makeRoad(); makeScenery(); buildGates(); rebuildCrowds(); updateHud();
    spawnBurst(0, 1.8, 1.1, 0x2777dc, reduced ? 8 : 16, 2.8);
    last = performance.now();
  }
  function beginBattle() { state = 'battle'; battleTime = 0; progress = 100; enemyGroup.visible = true; crowdGroup.position.x = -4.2; enemyGroup.position.x = 4.2; crowdGroup.position.z = -1; enemyGroup.position.z = -1; rebuildCrowds(); showToast(T('crowd.battle')); FP.sfx.over(); }
  function showResult() { state = 'result'; els.overlay.hidden = false; var won = people >= enemy; els.overlayKicker.textContent = T(won ? 'crowd.winKicker' : 'crowd.loseKicker'); els.overlayTitle.textContent = T(won ? 'crowd.winTitle' : 'crowd.loseTitle'); els.overlayText.textContent = T(won ? 'crowd.winText' : 'crowd.loseText', { blue: people, red: enemy }); els.start.textContent = T('crowd.again'); if (people > best) { best = people; FP.store.set('best:phi-rush', best); updateHud(); } if (won) FP.sfx.win(); }
  /* ---------------------- 粒子与特效系统 ---------------------- */
  var visualScale = 1;
  var particleGeo = new THREE.BoxGeometry(.13, .13, .13);
  var particles = []; var burstPool = [];
  function spawnBurst(x, y, z, color, amount, power) {
    if (reduced) amount = Math.min(amount, 6);
    if (typeof visualScale === 'number' && visualScale < 1) amount = Math.max(2, Math.round(amount * visualScale));
    for (var i = 0; i < amount; i++) {
      var mesh = burstPool.pop() || new THREE.Mesh(particleGeo, new THREE.MeshBasicMaterial({ color: color }));
      mesh.material.color.setHex(color);
      mesh.visible = true;
      mesh.position.set(x, y, z);
      var angle = random() * Math.PI * 2, up = .5 + random() * 1.4, spread = (power || 3) * (.6 + random() * .8);
      mesh.userData.vel = new THREE.Vector3(Math.cos(angle) * spread, up * (power || 3) * .55, Math.sin(angle) * spread);
      mesh.userData.life = 0; mesh.userData.maxLife = .5 + random() * .5;
      mesh.userData.spin = (random() - .5) * .3;
      mesh.scale.setScalar(.7 + random() * .9);
      scene.add(mesh); particles.push(mesh);
    }
  }
  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.userData.life += dt;
      var t = p.userData.life / p.userData.maxLife;
      if (t >= 1) { scene.remove(p); particles.splice(i, 1); burstPool.push(p); continue; }
      var vel = p.userData.vel;
      vel.y -= 9.5 * dt;
      p.position.x += vel.x * dt; p.position.y += vel.y * dt; p.position.z += vel.z * dt;
      p.rotation.x += p.userData.spin; p.rotation.y += p.userData.spin;
      p.scale.setScalar(Math.max(.02, (1 - t) * (0.7 + p.userData.maxLife)));
      p.material.opacity = 1 - t; p.material.transparent = true;
    }
  }
  function clearParticles() { particles.forEach(function (p) { scene.remove(p); burstPool.push(p); }); particles.length = 0; }

  /* 队伍上方的飘浮彩旗 / 欢呼点缀 */
  var cheerGroup = new THREE.Group(); scene.add(cheerGroup); cheerGroup.visible = false;
  function buildCheer() {
    clearGroup(cheerGroup);
    var flagMat = [new THREE.MeshBasicMaterial({ color: 0x2777dc, side: THREE.DoubleSide }), new THREE.MeshBasicMaterial({ color: 0x9ccfff, side: THREE.DoubleSide })];
    for (var i = 0; i < 5; i++) {
      var pole = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.6, .05), new THREE.MeshStandardMaterial({ color: 0x8b5c3b }));
      var flag = new THREE.Mesh(new THREE.PlaneGeometry(.75, .5), flagMat[i % 2]);
      pole.position.set(0, .8, 0); flag.position.set(.38, 1.35, 0);
      var holder = new THREE.Group(); holder.add(pole, flag);
      holder.userData.phase = i * 1.1;
      holder.position.set((i - 2) * 2.6, 0, 0);
      cheerGroup.add(holder);
    }
  }
  buildCheer();
  function updateCheer(now) {
    var won = people >= enemy;
    // 只有获胜方的队伍才举旗欢呼
    cheerGroup.visible = (state === 'battle' || state === 'result') && won;
    if (!cheerGroup.visible) return;
    var target = crowdGroup.position;
    cheerGroup.position.x += (target.x - cheerGroup.position.x) * .18;
    cheerGroup.position.z += ((target.z - .9) - cheerGroup.position.z) * .18;
    cheerGroup.children.forEach(function (h) {
      h.rotation.z = reduced ? 0 : Math.sin(now * .009 + h.userData.phase) * .14;
      h.position.y = reduced ? 0 : Math.abs(Math.sin(now * .006 + h.userData.phase)) * .32;
    });
  }

  /* 通道到达时的发光脉冲 */
  var pulseRings = [];
  function spawnGatePulse(lane, color) {
    var ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.75, 24), new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: .85, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(lane ? 3.2 : -3.2, .05, -1.6);
    ring.userData.life = 0;
    scene.add(ring); pulseRings.push(ring);
    spawnBurst(lane ? 3.2 : -3.2, 1.2, -1.6, color, 14, 3.4);
  }
  function updatePulseRings(dt) {
    for (var i = pulseRings.length - 1; i >= 0; i--) {
      var r = pulseRings[i];
      r.userData.life += dt;
      var t = r.userData.life / .65;
      if (t >= 1) { scene.remove(r); r.geometry.dispose(); r.material.dispose(); pulseRings.splice(i, 1); continue; }
      r.scale.setScalar(1 + t * 2.4);
      r.material.opacity = (1 - t) * .85;
    }
  }
  function animateCrowd(group, now, hopScale, isWinner) {
    var cheer = state === 'battle' || state === 'result';
    group.children.forEach(function (p) {
      var phase = p.userData.phase;
      var hop = reduced ? 0 : Math.abs(Math.sin(now * .006 + phase));
      p.position.y = hop * .12 * hopScale;
      p.rotation.z = reduced ? 0 : Math.sin(now * .01 + phase) * .04;
      // 手臂摆动：行进时小幅前后摆，欢呼时高举挥动
      if (p.userData.armA && p.userData.armB) {
        if (cheer && isWinner) {
          p.userData.armA.rotation.x = -2.15 + Math.sin(now * .014 + phase) * .55;
          p.userData.armB.rotation.x = -2.15 + Math.cos(now * .014 + phase) * .55;
        } else if (cheer && !isWinner) {
          // 战败方：垂头丧气，手臂垂下
          p.userData.armA.rotation.x = 1.5 + Math.sin(now * .005 + phase) * .1;
          p.userData.armB.rotation.x = 1.5 + Math.cos(now * .005 + phase) * .1;
        } else {
          var swing = reduced ? 0 : Math.sin(now * .012 + phase) * .5;
          p.userData.armA.rotation.x = swing;
          p.userData.armB.rotation.x = -swing;
        }
      }
    });
  }
  function updateAnimation(dt, now) {
    animateCrowd(crowdGroup, now, state === 'running' ? 1 : 2.2, people >= enemy);
    animateCrowd(enemyGroup, now, state === 'running' ? 1 : 2.2, enemy > people);
  }
  function moveWorld(dt) { var speed = reduced ? 5 : 8; road.children.forEach(function (tile) { tile.position.z += speed * dt; if (tile.position.z > 8) tile.position.z -= 168; }); scenery.children.forEach(function (prop) { prop.position.z += speed * dt; if (prop.position.z > 10) prop.position.z -= 190; }); gates.forEach(function (set) { set.group.position.z += speed * dt; }); }
  function resolveGates() {
    var current = gates[gateCursor];
    if (!current || current.resolved) return;
    if (current.group.position.z > 1.5) {
      current.resolved = true;
      var op = current.ops[selectedLane];
      applyOp(op);
      spawnGatePulse(selectedLane, selectedLane === 0 ? 0x2777dc : 0xd84f57);
      showToast(T('crowd.gate', { op: op[0] + op[1] }));
      FP.sfx.eat();
      gateCursor += 1;
      updateGateUi();
      if (gateCursor >= gates.length) window.setTimeout(beginBattle, 700);
    }
  }
  var clashTimer = 0;
  function battle(dt) {
    battleTime += dt;
    var t = clamp(battleTime / 2.6, 0, 1);
    var eased = t * t * (3 - 2 * t);
    crowdGroup.position.x = -4.2 + eased * 2.8;
    enemyGroup.position.x = 4.2 - eased * 2.8;
    camera.position.x = Math.sin(battleTime * 5) * .12;
    // 两军接触瞬间与冲击过程中的喇叭式粒子爆发
    clashTimer -= dt;
    if (clashTimer <= 0 && battleTime < 2.2) {
      clashTimer = .28;
      spawnBurst((random() - .5) * 1.6, 1.1, -1, random() > .5 ? 0x2777dc : 0xd84f57, 8, 2.6);
    }
    if (!battleRoomShook && battleTime > 1.15) { battleRoomShook = true; cameraShake = 1; FP.sfx.drop(); }
    if (battleTime > 2.7) { showCelebration(); showResult(); }
  }
  var battleRoomShook = false, cameraShake = 0;
  function showCelebration() {
    var won = people >= enemy;
    var color = won ? 0x2777dc : 0xd84f57;
    var spots = won ? [[-2.5, 2.2, -1], [2.5, 2.2, -1], [0, 2.8, -2]] : [[0, 2.2, -1]];
    spots.forEach(function (s) { spawnBurst(s[0], s[1], s[2], color, reduced ? 10 : 26, 5.2); });
    if (won) { spawnBurst(0, 3.2, -1.5, 0xffe066, reduced ? 8 : 22, 5.8); }
  }
  var lastFpsCheck = 0, fpsSamples = [60], fpsAvg = 60;
  function measureFps(now) {
    if (now - lastFpsCheck < 2000) return;
    lastFpsCheck = now;
    if (fpsSamples.length >= 10) fpsSamples.shift();
    var dt = (now - last) * 1000;
    var fps = dt > 0 ? Math.min(1000 / dt, 120) : 60;
    fpsSamples.push(fps);
    var sum = fpsSamples.reduce(function (a, b) { return a + b; }, 0);
    fpsAvg = sum / fpsSamples.length;
    if (fpsAvg < 35) visualScale = .55;
    else if (fpsAvg < 50) visualScale = .75;
    else visualScale = 1;
    // 在低性能设备上自动减少粒子数、关闭非关键特效
    if (visualScale < .8) {
      reduced = true; // 自动归入简化动画模式
      if (particles.length > 40) { particles.slice(40).forEach(function (p) { scene.remove(p); burstPool.push(p); }); particles.length = 40; }
    }
  }
  function draw(now, dt) {
    measureFps(now);
    if (state === 'running') { moveWorld(dt); resolveGates(); progress = clamp((gateCursor / gates.length) * 100 + (gates[gateCursor] ? clamp((gates[gateCursor].group.position.z + 24 + gateCursor * 26) / 26, 0, 1) * (100 / gates.length) : 0), 0, 100); updateHud(); updateGateHighlight(); }
    else if (state === 'battle') battle(dt);
    setCrowdPositions();
    var bob = reduced ? 0 : Math.sin(now * .004) * .08;
    if (state === 'running') { camera.position.x += (Math.sin(now * .0012) * .2 - camera.position.x) * .04; camera.position.y += (5.5 + bob - camera.position.y) * .04; camera.lookAt(0, 1.3, -8); }
    else if (state === 'battle' || state === 'result') { camera.position.y += (5.1 - camera.position.y) * .04; camera.lookAt(0, 1.4, -1); }
    // 战斗冲击时的镜头抖动，随时间衰减
    if (cameraShake > 0) {
      cameraShake = Math.max(0, cameraShake - dt * 1.8);
      var amp = cameraShake * .22;
      camera.position.x += (random() - .5) * amp;
      camera.position.y += (random() - .5) * amp;
      camera.position.z += (random() - .5) * amp * .6;
    }
    updateAnimation(dt, now);
    updateCheer(now);
    updateParticles(dt);
    updatePulseRings(dt);
    renderer.render(scene, camera);
  }
  function loop(now) { var dt = Math.min(.05, (now - last) / 1000); last = now; draw(now, dt); window.requestAnimationFrame(loop); }

  laneButtons.forEach(function (b, i) { b.addEventListener('click', function () { chooseLane(i); }); });
  els.start.addEventListener('click', start);
  document.addEventListener('keydown', function (e) { var k = e.key.toLowerCase(); if (e.key === 'ArrowLeft' || k === 'a') { e.preventDefault(); chooseLane(0); } else if (e.key === 'ArrowRight' || k === 'd') { e.preventDefault(); chooseLane(1); } else if (e.key === ' ' && state !== 'running') { e.preventDefault(); start(); } });
  window.addEventListener('resize', fit);
  window.addEventListener('frontplay:themechange', function () { });
  window.addEventListener('frontplay:langchange', function () { if (state === 'ready') { els.overlayKicker.textContent = T('crowd.readyKicker'); els.overlayTitle.textContent = T('crowd.readyTitle'); els.overlayText.textContent = T('crowd.readyText'); els.start.textContent = T('btn.start'); } else if (state === 'result') showResult(); });

  fit(); makeRoad(); makeScenery(); buildGates(); rebuildCrowds(); updateHud(); updateGateUi(); loop(performance.now());
})();
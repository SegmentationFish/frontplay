/* ==========================================================================
   点点连方格
   轮流在两点之间画线，连成方格的玩家得分并继续画；支持对电脑与双人同屏
   ========================================================================== */
(function () {
  'use strict';

  var FP = window.FrontPlay;
  var SLUG = 'dots';

  FP.i18n.register({
    zh: {
      'dots.pageTitle': '点点连方格 · FrontPlay',
      'dots.title': '点点连方格',
      'dots.tagline': '轮流画线，谁连出更多方格谁获胜。',
      'dots.skip': '跳到游戏',
      'dots.note': '已画好的边不可重复；连成最后一个方格的玩家得分，并可继续画。',
      'dots.statBoxes': '剩余方格',
      'dots.sizeSmall': '小 2×2',
      'dots.sizeMedium': '中 3×3',
      'dots.sizeLarge': '大 4×4',
      'dots.modeAi': '对电脑',
      'dots.modeDuo': '双人同屏',
      'dots.helpDraw': '画线',
      'dots.helpTab': '选择某条边',
      'dots.helpRestart': '重新开始',
      'dots.keyClick': '点击',
      'dots.you': '你',
      'dots.cpu': '电脑',
      'dots.blue': '蓝方',
      'dots.red': '红方',
      'dots.turnYou': '轮到你画线',
      'dots.turnCpu': '电脑思考中…',
      'dots.turnBlue': '蓝方画线',
      'dots.turnRed': '红方画线',
      'dots.winKicker': '本局结束',
      'dots.winTitle': '你赢了',
      'dots.loseTitle': '电脑获胜',
      'dots.drawTitle': '平局',
      'dots.blueWinTitle': '蓝方获胜',
      'dots.redWinTitle': '红方获胜',
      'dots.resultText': '你 <strong>{a}</strong> : <strong>{b}</strong> 电脑',
      'dots.resultDuo': '蓝方 <strong>{a}</strong> : <strong>{b}</strong> 红方',
      'dots.newBest': '刷新了最佳记录。',
      'dots.annScore': '{name} 连成一个方格，得分 {score}',
      'dots.annTurn': '轮到{name}画线',
      'dots.annWin': '{name} 获胜，比分 {a} 比 {b}',
      'dots.annDraw': '平局，比分 {a} 比 {b}',
      'dots.annRestart': '重新开始',
      'dots.edgeH': '横线，第 {r} 行第 {c} 条',
      'dots.edgeV': '竖线，第 {r} 列第 {c} 条',
      'dots.edgeDrawn': '已画'
    },
    en: {
      'dots.pageTitle': 'Dots & Boxes · FrontPlay',
      'dots.title': 'Dots & Boxes',
      'dots.tagline': 'Take turns drawing lines; complete more boxes to win.',
      'dots.skip': 'Skip to game',
      'dots.note': 'A drawn edge stays drawn. Completing a box scores a point and you draw again.',
      'dots.statBoxes': 'Boxes left',
      'dots.sizeSmall': 'Small 2×2',
      'dots.sizeMedium': 'Medium 3×3',
      'dots.sizeLarge': 'Large 4×4',
      'dots.modeAi': 'Vs CPU',
      'dots.modeDuo': 'Two players',
      'dots.helpDraw': 'Draw a line',
      'dots.helpTab': 'Pick an edge',
      'dots.helpRestart': 'Restart',
      'dots.keyClick': 'Click',
      'dots.you': 'You',
      'dots.cpu': 'CPU',
      'dots.blue': 'Blue',
      'dots.red': 'Red',
      'dots.turnYou': 'Your turn',
      'dots.turnCpu': 'CPU is thinking…',
      'dots.turnBlue': 'Blue to draw',
      'dots.turnRed': 'Red to draw',
      'dots.winKicker': 'Round over',
      'dots.winTitle': 'You win',
      'dots.loseTitle': 'CPU wins',
      'dots.drawTitle': 'A draw',
      'dots.blueWinTitle': 'Blue wins',
      'dots.redWinTitle': 'Red wins',
      'dots.resultText': 'You <strong>{a}</strong> : <strong>{b}</strong> CPU',
      'dots.resultDuo': 'Blue <strong>{a}</strong> : <strong>{b}</strong> Red',
      'dots.newBest': 'New personal best.',
      'dots.annScore': '{name} completed a box, score {score}',
      'dots.annTurn': '{name} to draw',
      'dots.annWin': '{name} wins, {a} to {b}',
      'dots.annDraw': 'A draw, {a} to {b}',
      'dots.annRestart': 'Restart',
      'dots.edgeH': 'Horizontal line, row {r}, number {c}',
      'dots.edgeV': 'Vertical line, column {r}, number {c}',
      'dots.edgeDrawn': 'drawn'
    }
  });

  function T(key, vars) {
    return FP.i18n.t(key, vars);
  }

  var U = 100; /* 一格的坐标单位 */
  var PAD = 44; /* viewBox 内边距 */
  var AI_DELAY = 430;

  var SIZES = { small: 2, medium: 3, large: 4 };

  var svg = document.getElementById('board');
  var overlay = document.getElementById('overlay');
  var overlayKicker = document.getElementById('overlay-kicker');
  var overlayTitle = document.getElementById('overlay-title');
  var overlayText = document.getElementById('overlay-text');
  var overlayBtn = document.getElementById('overlay-btn');
  var scoreAEl = document.getElementById('score-a');
  var scoreBEl = document.getElementById('score-b');
  var nameAEl = document.getElementById('name-a');
  var nameBEl = document.getElementById('name-b');
  var sideA = document.getElementById('side-a');
  var sideB = document.getElementById('side-b');
  var turnNote = document.getElementById('turn-note');
  var boxesLeftEl = document.getElementById('boxes-left');
  var bestEl = document.getElementById('best');
  var restartBtn = document.getElementById('restart-btn');
  var sizeButtons = Array.prototype.slice.call(document.querySelectorAll('[data-size]'));
  var modeButtons = Array.prototype.slice.call(document.querySelectorAll('[data-mode]'));

  var size = 'small';
  var mode = 'ai';
  var span = 2; /* 每边方格数 */
  var edges = [];
  var edgeMap = {};
  var boxes = [];
  var scores = { a: 0, b: 0 };
  var turn = 'a';
  var finished = false;
  var aiTimer = null;
  var freshTimer = null;

  /* ------------------------------ 工具 ------------------------------ */
  function name(player) {
    if (mode === 'ai') return player === 'a' ? T('dots.you') : T('dots.cpu');
    return player === 'a' ? T('dots.blue') : T('dots.red');
  }

  function svgEl(tag, attrs) {
    var node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        node.setAttribute(key, attrs[key]);
      });
    }
    return node;
  }

  function edgeId(kind, r, c) {
    return kind + r + '_' + c;
  }

  /* ------------------------------ 建盘 ------------------------------ */
  function buildBoard() {
    span = SIZES[size] || 2;
    svg.setAttribute(
      'viewBox',
      -PAD + ' ' + -PAD + ' ' + (span * U + PAD * 2) + ' ' + (span * U + PAD * 2)
    );
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    var gBoxes = svgEl('g');
    var gDots = svgEl('g');
    var gEdges = svgEl('g');

    edges = [];
    edgeMap = {};
    boxes = [];

    /* 方格 */
    for (var r = 0; r < span; r++) {
      for (var c = 0; c < span; c++) {
        var rect = svgEl('rect', {
          x: c * U,
          y: r * U,
          width: U,
          height: U,
          class: 'box'
        });
        var mark = svgEl('text', {
          x: c * U + U / 2,
          y: r * U + U / 2,
          class: 'box-mark',
          'font-size': '34'
        });
        mark.textContent = '';
        gBoxes.appendChild(rect);
        gBoxes.appendChild(mark);
        boxes.push({
          r: r,
          c: c,
          rect: rect,
          mark: mark,
          owner: null,
          edges: [
            edgeId('h', r, c),
            edgeId('h', r + 1, c),
            edgeId('v', r, c),
            edgeId('v', r, c + 1)
          ]
        });
      }
    }

    /* 边 */
    function addEdge(kind, r, c, x1, y1, x2, y2) {
      var id = edgeId(kind, r, c);
      var group = svgEl('g', { class: 'edge-group', tabindex: '0', role: 'button' });
      var line = svgEl('line', { x1: x1, y1: y1, x2: x2, y2: y2, class: 'edge' });
      var hit = svgEl('line', { x1: x1, y1: y1, x2: x2, y2: y2, class: 'edge-hit' });
      group.appendChild(line);
      group.appendChild(hit);

      var edge = { id: id, kind: kind, r: r, c: c, group: group, line: line, drawn: false, owner: null, boxes: [] };

      group.addEventListener('click', function () {
        onEdgeActivate(edge);
      });
      group.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          onEdgeActivate(edge);
        }
      });

      gEdges.appendChild(group);
      edges.push(edge);
      edgeMap[id] = edge;
      paintEdgeLabel(edge);
      return edge;
    }

    for (var hr = 0; hr <= span; hr++) {
      for (var hc = 0; hc < span; hc++) {
        addEdge('h', hr, hc, hc * U, hr * U, (hc + 1) * U, hr * U);
      }
    }
    for (var vr = 0; vr < span; vr++) {
      for (var vc = 0; vc <= span; vc++) {
        addEdge('v', vr, vc, vc * U, vr * U, vc * U, (vr + 1) * U);
      }
    }

    /* 点（画在边之下、命中区之上会被盖住，因此放在边之前） */
    for (var dr = 0; dr <= span; dr++) {
      for (var dc = 0; dc <= span; dc++) {
        gDots.appendChild(svgEl('circle', { cx: dc * U, cy: dr * U, r: 7, class: 'dot' }));
      }
    }

    svg.appendChild(gBoxes);
    svg.appendChild(gDots);
    svg.appendChild(gEdges);

    /* 补全边与方格的关联 */
    boxes.forEach(function (box) {
      box.edges.forEach(function (id) {
        var edge = edgeMap[id];
        if (edge) edge.boxes.push(box);
      });
    });
  }

  function paintEdgeLabel(edge) {
    var text =
      edge.kind === 'h'
        ? T('dots.edgeH', { r: edge.r + 1, c: edge.c + 1 })
        : T('dots.edgeV', { r: edge.r + 1, c: edge.c + 1 });
    if (edge.drawn) text += '，' + T('dots.edgeDrawn');
    edge.group.setAttribute('aria-label', text);
  }

  /* ------------------------------ 计分与状态 ------------------------------ */
  function boxesLeft() {
    return boxes.filter(function (box) {
      return !box.owner;
    }).length;
  }

  function paintScores() {
    scoreAEl.textContent = String(scores.a);
    scoreBEl.textContent = String(scores.b);
    boxesLeftEl.textContent = String(boxesLeft());
    nameAEl.textContent = mode === 'ai' ? T('dots.you') : T('dots.blue');
    nameBEl.textContent = mode === 'ai' ? T('dots.cpu') : T('dots.red');
    sideA.classList.toggle('is-active', !finished && turn === 'a');
    sideB.classList.toggle('is-active', !finished && turn === 'b');
  }

  function paintTurn() {
    if (finished) return;
    var text;
    if (turn === 'a') text = mode === 'ai' ? T('dots.turnYou') : T('dots.turnBlue');
    else text = mode === 'ai' ? T('dots.turnCpu') : T('dots.turnRed');
    turnNote.textContent = text;
    paintScores();
  }

  function readBest() {
    var value = FP.store.get('best:' + SLUG, null);
    return typeof value === 'number' && isFinite(value) ? value : null;
  }

  function paintBest() {
    var value = readBest();
    bestEl.textContent = value === null ? '—' : String(value);
  }

  function submitBest() {
    var value = readBest();
    if (value === null || scores.a > value) {
      FP.store.set('best:' + SLUG, scores.a);
      paintBest();
      return true;
    }
    return false;
  }

  /* ------------------------------ 走子 ------------------------------ */
  function completeBox(box, player) {
    box.owner = player;
    box.rect.classList.add(player === 'a' ? 'is-claimed-a' : 'is-claimed-b');
    box.mark.textContent = player === 'a' ? 'A' : 'B';
    box.mark.classList.toggle('is-other', player === 'b');
    box.rect.classList.add('is-fresh');
    if (freshTimer) window.clearTimeout(freshTimer);
    freshTimer = window.setTimeout(function () {
      box.rect.classList.remove('is-fresh');
      freshTimer = null;
    }, 380);
    scores[player] += 1;
  }

  function playMove(edge, player) {
    if (!edge || edge.drawn || finished) return 0;

    edge.drawn = true;
    edge.owner = player;
    edge.line.classList.add('is-drawn');
    edge.line.classList.toggle('is-other', player === 'b');
    edge.group.classList.add('is-locked');
    paintEdgeLabel(edge);

    var claimed = 0;
    edge.boxes.forEach(function (box) {
      if (box.owner) return;
      var complete = box.edges.every(function (id) {
        var e = edgeMap[id];
        return e && e.drawn;
      });
      if (complete) {
        completeBox(box, player);
        claimed += 1;
      }
    });

    paintScores();

    if (claimed > 0) {
      FP.sfx.eat();
      FP.announce(T('dots.annScore', { name: name(player), score: scores[player] }));
    } else {
      FP.sfx.tap();
    }

    if (boxesLeft() === 0) {
      finish();
      return claimed;
    }

    if (claimed === 0) {
      turn = player === 'a' ? 'b' : 'a';
      paintTurn();
      if (turn === 'b' && mode === 'ai') scheduleAi();
      else if (mode === 'duo' || turn === 'a') FP.announce(T('dots.annTurn', { name: name(turn) }));
    } else if (player === 'b' && mode === 'ai') {
      scheduleAi();
    }

    return claimed;
  }

  function onEdgeActivate(edge) {
    if (finished) return;
    if (mode === 'ai' && turn !== 'a') return;
    if (edge.drawn) return;
    playMove(edge, turn);
  }

  /* ------------------------------ 电脑对手 ------------------------------ */
  function boxFill(box) {
    var count = 0;
    box.edges.forEach(function (id) {
      var e = edgeMap[id];
      if (e && e.drawn) count += 1;
    });
    return count;
  }

  function chainCost(edge) {
    var cost = 0;
    edge.boxes.forEach(function (box) {
      if (box.owner) return;
      if (boxFill(box) + 1 === 3) cost += 1;
    });
    return cost;
  }

  function chooseAiEdge() {
    var candidates = edges.filter(function (e) {
      return !e.drawn;
    });
    if (!candidates.length) return null;

    var completes = [];
    var safe = [];
    var risky = [];

    candidates.forEach(function (edge) {
      var willComplete = false;
      var willOpen = false;
      edge.boxes.forEach(function (box) {
        if (box.owner) return;
        var fill = boxFill(box);
        if (fill === 3) willComplete = true;
        else if (fill === 2) willOpen = true;
      });
      if (willComplete) completes.push(edge);
      else if (willOpen) risky.push(edge);
      else safe.push(edge);
    });

    function pickRandom(list) {
      return list[Math.floor(Math.random() * list.length)];
    }

    if (completes.length) return pickRandom(completes);
    if (safe.length) return pickRandom(safe);

    risky.sort(function (a, b) {
      return chainCost(a) - chainCost(b);
    });
    var best = chainCost(risky[0]);
    return pickRandom(
      risky.filter(function (e) {
        return chainCost(e) === best;
      })
    );
  }

  function scheduleAi() {
    if (finished) return;
    if (aiTimer) window.clearTimeout(aiTimer);
    paintTurn();
    aiTimer = window.setTimeout(function () {
      aiTimer = null;
      if (finished || turn !== 'b') return;
      var edge = chooseAiEdge();
      if (!edge) return;
      playMove(edge, 'b');
      if (edge.drawn) edge.group.focus({ preventScroll: true });
    }, AI_DELAY);
  }

  /* ------------------------------ 结束与重置 ------------------------------ */
  function finish() {
    finished = true;
    if (aiTimer) {
      window.clearTimeout(aiTimer);
      aiTimer = null;
    }
    paintScores();
    turnNote.textContent = '';

    var isBest = mode === 'ai' ? submitBest() : false;
    var a = scores.a;
    var b = scores.b;
    var title;
    if (a === b) title = T('dots.drawTitle');
    else if (mode === 'ai') title = a > b ? T('dots.winTitle') : T('dots.loseTitle');
    else title = a > b ? T('dots.blueWinTitle') : T('dots.redWinTitle');

    overlay.hidden = false;
    overlayKicker.textContent = T('dots.winKicker');
    overlayTitle.textContent = title;
    overlayText.innerHTML =
      T(mode === 'ai' ? 'dots.resultText' : 'dots.resultDuo', { a: a, b: b }) +
      (isBest ? ' ' + T('dots.newBest') : '');
    overlayBtn.textContent = T('btn.again');

    if (a === b) FP.announce(T('dots.annDraw', { a: a, b: b }));
    else FP.announce(T('dots.annWin', { name: name(a > b ? 'a' : 'b'), a: a, b: b }));

    if (a === b) FP.sfx.clear();
    else if (mode === 'ai' && a < b) FP.sfx.over();
    else FP.sfx.win();
  }

  function reset() {
    if (aiTimer) {
      window.clearTimeout(aiTimer);
      aiTimer = null;
    }
    if (freshTimer) {
      window.clearTimeout(freshTimer);
      freshTimer = null;
    }
    scores = { a: 0, b: 0 };
    turn = 'a';
    finished = false;
    overlay.hidden = true;
    buildBoard();
    paintScores();
    paintTurn();
    paintBest();
    if (mode === 'ai' && turn === 'a') {
      /* 玩家先手，无需调度 */
    }
    var first = svg.querySelector('.edge-group');
    if (first) first.focus({ preventScroll: true });
  }

  function setSize(next) {
    if (!SIZES[next] || next === size) return;
    size = next;
    sizeButtons.forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-size') === size ? 'true' : 'false');
    });
    reset();
    FP.sfx.tap();
  }

  function setMode(next) {
    if ((next !== 'ai' && next !== 'duo') || next === mode) return;
    mode = next;
    modeButtons.forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-mode') === mode ? 'true' : 'false');
    });
    reset();
    FP.sfx.tap();
  }

  /* ------------------------------ 事件 ------------------------------ */
  restartBtn.addEventListener('click', function () {
    reset();
    FP.sfx.tap();
    FP.announce(T('dots.annRestart'));
    restartBtn.blur();
  });

  overlayBtn.addEventListener('click', function () {
    reset();
    FP.sfx.tap();
    overlayBtn.blur();
  });

  sizeButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setSize(btn.getAttribute('data-size'));
      btn.blur();
    });
  });

  modeButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setMode(btn.getAttribute('data-mode'));
      btn.blur();
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key.toLowerCase() !== 'r') return;
    e.preventDefault();
    reset();
    FP.sfx.tap();
    FP.announce(T('dots.annRestart'));
  });

  window.addEventListener('frontplay:langchange', function () {
    edges.forEach(paintEdgeLabel);
    paintScores();
    paintTurn();
    if (finished) {
      var a = scores.a;
      var b = scores.b;
      var title;
      if (a === b) title = T('dots.drawTitle');
      else if (mode === 'ai') title = a > b ? T('dots.winTitle') : T('dots.loseTitle');
      else title = a > b ? T('dots.blueWinTitle') : T('dots.redWinTitle');
      overlayTitle.textContent = title;
      overlayText.innerHTML = T(mode === 'ai' ? 'dots.resultText' : 'dots.resultDuo', { a: a, b: b });
      overlayBtn.textContent = T('btn.again');
    }
  });

  /* ------------------------------ 启动 ------------------------------ */
  reset();
})();

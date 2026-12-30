/* ==========================================================================
   倒水
   随机生成局面并用求解器验证可解；点击选瓶与倒水；撤销、提示、逐关递增
   ========================================================================== */
(function () {
  'use strict';

  var FP = window.FrontPlay;
  var CAP = 4;
  var LETTERS = 'ABCDEFGH';
  var NAMES = ['橙红', '蓝', '绿', '黄', '紫', '青', '玫红', '橄榄'];
  var MAX_LEVEL = 99;

  var els = {
    bottles: document.getElementById('bottles'),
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

  /* ------------------------------ 工具 ------------------------------ */
  function clone(list) {
    return list.map(function (b) {
      return b.slice();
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

  /* ------------------------------ 渲染 ------------------------------ */
  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function bottleLabel(levels) {
    if (!levels.length) return '空瓶';
    return levels
      .map(function (c) {
        return NAMES[c] || String(c);
      })
      .join('、') + '（从底到顶）';
  }

  function renderBottles(prevLengths, focusIndex) {
    var html = '';
    for (var i = 0; i < bottles.length; i++) {
      var levels = bottles[i];
      var classes = ['bottle'];
      if (selected === i) classes.push('is-selected');
      if (hint && hint[0] === i) classes.push('is-hint-from');
      if (hint && hint[1] === i) classes.push('is-hint-to');

      var prevLen = prevLengths ? prevLengths[i] : -1;
      html +=
        '<button class="' + classes.join(' ') + '" type="button" data-index="' + i + '"' +
        ' aria-pressed="' + (selected === i ? 'true' : 'false') + '"' +
        ' aria-label="瓶子 ' + (i + 1) + '：' + esc(bottleLabel(levels)) + '">';
      html += '<span class="bottle-glass" aria-hidden="true">';
      for (var k = 0; k < levels.length; k++) {
        var isNew = prevLen >= 0 && k >= prevLen;
        html +=
          '<span class="liquid' + (isNew ? ' is-new' : '') + '" style="background: var(--tone-' + (levels[k] + 1) + ')">' +
          '<span class="liquid-tag">' + LETTERS[levels[k]] + '</span>' +
          '</span>';
      }
      html += '</span><span class="bottle-no" aria-hidden="true">' + (i + 1) + '</span></button>';
    }
    els.bottles.innerHTML = html;

    if (typeof focusIndex === 'number' && els.bottles.children[focusIndex]) {
      els.bottles.children[focusIndex].focus({ preventScroll: true });
    }
  }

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
    els.undoBtn.disabled = state !== 'playing' || history.length === 0;
    els.hintBtn.disabled = state !== 'playing';
  }

  /* ------------------------------ 流程 ------------------------------ */
  function clearHintTimer() {
    window.clearTimeout(hintTimer);
    hintTimer = null;
  }

  function resetToInitial() {
    clearHintTimer();
    bottles = clone(initial.bottles);
    history = [];
    moves = 0;
    selected = null;
    hint = null;
    hintPath = null;
    state = 'playing';
    els.overlay.hidden = true;
    renderBottles();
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
    els.overlayKicker.textContent = '第 ' + level + ' 关完成';
    els.overlayTitle.textContent = '全部归位';
    els.overlayText.textContent = '用了 ' + moves + ' 步。';
    els.overlay.hidden = false;
    renderBottles();
    updateStats();
    els.nextBtn.focus({ preventScroll: true });
    FP.announce('第 ' + level + ' 关完成，用了 ' + moves + ' 步');
  }

  function nextLevel() {
    FP.sfx.tap();
    startLevel(level + 1);
    FP.announce('第 ' + level + ' 关');
    var first = els.bottles.querySelector('.bottle');
    if (first) first.focus({ preventScroll: true });
  }

  function restart() {
    FP.sfx.tap();
    resetToInitial();
    FP.announce('已重新开始');
  }

  function undo() {
    if (state !== 'playing' || !history.length) return;
    clearHintTimer();
    var prev = history.pop();
    bottles = prev.bottles;
    moves = prev.moves;
    selected = null;
    hint = null;
    hintPath = null;
    renderBottles();
    updateStats();
    FP.sfx.tap();
    FP.announce('已撤销');
  }

  function hintAction() {
    if (state !== 'playing') return;
    if (!hintPath || !hintPath.length) {
      hintPath = solvePath(bottles, 160000);
    }
    if (!hintPath || !hintPath.length) {
      hint = null;
      hintPath = null;
      renderBottles();
      FP.announce('当前局面没有找到提示');
      return;
    }
    clearHintTimer();
    hint = hintPath[0];
    selected = null;
    renderBottles();
    FP.sfx.tap();
    FP.announce('提示：把瓶子 ' + (hint[0] + 1) + ' 倒入瓶子 ' + (hint[1] + 1));
    hintTimer = window.setTimeout(function () {
      hint = null;
      if (state === 'playing') renderBottles();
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
    var prevLengths = bottles.map(function (b) {
      return b.length;
    });
    history.push({ bottles: clone(bottles), moves: moves });
    var from = bottles[fromIdx];
    var to = bottles[toIdx];
    var color = from[from.length - 1];
    while (from.length && from[from.length - 1] === color && to.length < CAP) {
      to.push(from.pop());
    }
    moves += 1;
    selected = null;
    renderBottles(prevLengths, fromIdx);
    updateStats();
    FP.sfx.drop();
    if (isSolved(bottles)) {
      win();
    } else {
      FP.announce('已倒入，步数 ' + moves);
    }
  }

  function handleBottle(index) {
    if (state !== 'playing') return;
    clearHintTimer();
    hint = null;

    if (selected === null) {
      if (!bottles[index].length) {
        renderBottles(null, index);
        FP.announce('空瓶');
        return;
      }
      selected = index;
      FP.sfx.tap();
      renderBottles(null, index);
      FP.announce('已选中瓶子 ' + (index + 1));
      return;
    }

    if (selected === index) {
      selected = null;
      FP.sfx.tap();
      renderBottles(null, index);
      FP.announce('已取消选中');
      return;
    }

    if (canPour(bottles, selected, index)) {
      pour(selected, index);
      return;
    }

    if (bottles[index].length) {
      selected = index;
      FP.sfx.tap();
      renderBottles(null, index);
      FP.announce('已选中瓶子 ' + (index + 1));
    } else {
      selected = null;
      renderBottles(null, index);
      FP.announce('无法倒入');
    }
  }

  /* ------------------------------ 事件 ------------------------------ */
  els.bottles.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-index]') : null;
    if (!btn) return;
    handleBottle(Number(btn.getAttribute('data-index')));
  });

  els.undoBtn.addEventListener('click', undo);
  els.hintBtn.addEventListener('click', hintAction);
  els.restartBtn.addEventListener('click', restart);
  els.nextBtn.addEventListener('click', nextLevel);

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    var key = e.key.toLowerCase();

    if (key === 'escape' && selected !== null && state === 'playing') {
      selected = null;
      renderBottles();
      FP.announce('已取消选中');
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

  /* ------------------------------ 启动 ------------------------------ */
  var saved = Number(FP.store.get('water-sort:level', 1));
  if (!isFinite(saved) || saved < 1) saved = 1;
  startLevel(Math.min(MAX_LEVEL, Math.floor(saved)));
})();

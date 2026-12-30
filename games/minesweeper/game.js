/* ==========================================================================
   扫雷
   三档难度，首次点击安全，洪水展开，右键/长按/标旗模式，键盘 roving tabindex
   ========================================================================== */
(function () {
  'use strict';

  var FP = window.FrontPlay;

  FP.i18n.register({
    zh: {
      'mine.pageTitle': '扫雷 · FrontPlay',
      'mine.title': '扫雷',
      'mine.tagline': '翻开所有安全格，避开地雷。',
      'mine.skip': '跳到游戏',
      'mine.note': '左键翻开，右键或长按标旗；点已翻开的数字可快速展开周围。',
      'mine.easy': '初级',
      'mine.medium': '中级',
      'mine.hard': '高级',
      'mine.statusIdle': '点击任意格开始',
      'mine.statusPlaying': '进行中',
      'mine.statusWon': '全部排除',
      'mine.statusLost': '踩到雷了',
      'mine.bestTimeValue': '{s} 秒',
      'mine.helpReveal': '翻开格子',
      'mine.helpFlag': '标旗',
      'mine.helpMove': '移动焦点',
      'mine.keyClick': '点击',
      'mine.keyRight': '右键',
      'mine.cell': '第 {r} 行第 {c} 列',
      'mine.cellFlagged': '，已标旗',
      'mine.cellWrong': '，错误标旗',
      'mine.cellMine': '，地雷',
      'mine.cellAdj': '，周围 {n} 颗雷',
      'mine.cellBlank': '，空白',
      'mine.cellHidden': '，未翻开',
      'mine.annNew': '新的一局，{diff}',
      'mine.annFlag': '第 {r} 行第 {c} 列已标旗',
      'mine.annUnflag': '第 {r} 行第 {c} 列取消标旗',
      'mine.annLose': '踩到雷了，游戏结束',
      'mine.annWin': '胜利，用时 {s} 秒',
      'mine.annWinRecord': '胜利，用时 {s} 秒，新纪录',
      'mine.annDiff': '难度：{diff}',
      'mine.annFlagOn': '标旗模式已开启',
      'mine.annFlagOff': '标旗模式已关闭'
    },
    en: {
      'mine.pageTitle': 'Minesweeper · FrontPlay',
      'mine.title': 'Minesweeper',
      'mine.tagline': 'Reveal every safe cell, avoid the mines.',
      'mine.skip': 'Skip to game',
      'mine.note': 'Left click reveals, right click or long press flags. Click a number to clear around it.',
      'mine.easy': 'Easy',
      'mine.medium': 'Medium',
      'mine.hard': 'Hard',
      'mine.statusIdle': 'Click any cell to start',
      'mine.statusPlaying': 'In progress',
      'mine.statusWon': 'All cleared',
      'mine.statusLost': 'Hit a mine',
      'mine.bestTimeValue': '{s} s',
      'mine.helpReveal': 'Reveal',
      'mine.helpFlag': 'Flag',
      'mine.helpMove': 'Move focus',
      'mine.keyClick': 'Click',
      'mine.keyRight': 'Right click',
      'mine.cell': 'Row {r}, column {c}',
      'mine.cellFlagged': ', flagged',
      'mine.cellWrong': ', wrong flag',
      'mine.cellMine': ', mine',
      'mine.cellAdj': ', {n} mines around',
      'mine.cellBlank': ', blank',
      'mine.cellHidden': ', hidden',
      'mine.annNew': 'New game, {diff}',
      'mine.annFlag': 'Flagged row {r}, column {c}',
      'mine.annUnflag': 'Unflagged row {r}, column {c}',
      'mine.annLose': 'Hit a mine. Game over',
      'mine.annWin': 'Cleared in {s} seconds',
      'mine.annWinRecord': 'Cleared in {s} seconds, new record',
      'mine.annDiff': 'Difficulty: {diff}',
      'mine.annFlagOn': 'Flag mode on',
      'mine.annFlagOff': 'Flag mode off'
    }
  });

  function T(key, vars) {
    return FP.i18n.t(key, vars);
  }

  var DIFFS = {
    easy: { labelKey: 'mine.easy', rows: 9, cols: 9, mines: 10 },
    medium: { labelKey: 'mine.medium', rows: 16, cols: 16, mines: 40 },
    hard: { labelKey: 'mine.hard', rows: 16, cols: 30, mines: 99 }
  };

  var FLAG_SVG =
    '<svg class="cell-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 21V4"/><path d="M7 5h10l-2.5 3.5L17 12H7"/></svg>';
  var MINE_SVG =
    '<svg class="cell-icon is-solid" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.6"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" fill="none"/></svg>';

  var els = {
    stage: document.getElementById('stage'),
    board: document.getElementById('board'),
    minesLeft: document.getElementById('mines-left'),
    statusText: document.getElementById('status-text'),
    timer: document.getElementById('timer'),
    best: document.getElementById('best'),
    progress: document.getElementById('progress'),
    restartBtn: document.getElementById('restart-btn'),
    flagBtn: document.getElementById('flag-btn'),
    diffBtns: document.querySelectorAll('[data-diff]')
  };

  var difficulty = 'easy';
  var rows = 9;
  var cols = 9;
  var mines = 10;
  var board = [];
  var state = 'idle'; // idle | playing | won | lost
  var flags = 0;
  var revealedCount = 0;
  var timerSec = 0;
  var timerId = null;
  var cursor = { r: 0, c: 0 };
  var hitR = -1;
  var hitC = -1;
  var flagMode = false;
  var pressTimer = null;
  var suppressClickUntil = 0;

  /* ------------------------------ 工具 ------------------------------ */
  function idx(r, c) {
    return r * cols + c;
  }

  function cellAt(r, c) {
    return board[idx(r, c)];
  }

  function neighbors(r, c) {
    var out = [];
    for (var dr = -1; dr <= 1; dr++) {
      for (var dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        var nr = r + dr;
        var nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push({ r: nr, c: nc });
      }
    }
    return out;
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

  function cellEl(r, c) {
    return els.board.children[idx(r, c)];
  }

  function bestKey() {
    return 'minesweeper:best:' + difficulty;
  }

  /* ------------------------------ 雷区生成 ------------------------------ */
  function placeMines(safeR, safeC) {
    var total = rows * cols;
    var forbidden = {};
    var around = neighbors(safeR, safeC);
    around.push({ r: safeR, c: safeC });

    if (mines > total - around.length) {
      around = [{ r: safeR, c: safeC }];
    }
    around.forEach(function (p) {
      forbidden[idx(p.r, p.c)] = true;
    });

    var pool = [];
    for (var i = 0; i < total; i++) {
      if (!forbidden[i]) pool.push(i);
    }
    shuffle(pool);
    for (var k = 0; k < mines && k < pool.length; k++) {
      board[pool[k]].mine = true;
    }

    for (var rr = 0; rr < rows; rr++) {
      for (var cc = 0; cc < cols; cc++) {
        var cell = cellAt(rr, cc);
        if (cell.mine) continue;
        var count = 0;
        neighbors(rr, cc).forEach(function (n) {
          if (cellAt(n.r, n.c).mine) count += 1;
        });
        cell.adj = count;
      }
    }
  }

  /* ------------------------------ 渲染 ------------------------------ */
  function paintCell(r, c) {
    var el = cellEl(r, c);
    if (!el) return;
    var cell = cellAt(r, c);
    var cls = 'ms-cell';
    var content = '';
    var label = T('mine.cell', { r: r + 1, c: c + 1 });
    var num = '';

    if (state === 'lost' && cell.mine && !cell.flagged) {
      cls += ' is-revealed is-mine';
      if (r === hitR && c === hitC) cls += ' is-hit';
      content = MINE_SVG;
      label += T('mine.cellMine');
    } else if (state === 'lost' && !cell.mine && cell.flagged) {
      cls += ' is-revealed is-wrong is-flag';
      content = FLAG_SVG;
      label += T('mine.cellWrong');
    } else if (cell.revealed) {
      cls += ' is-revealed';
      if (cell.mine) {
        cls += ' is-mine';
        content = MINE_SVG;
        label += T('mine.cellMine');
      } else if (cell.adj > 0) {
        cls += ' is-num';
        content = String(cell.adj);
        num = String(cell.adj);
        label += T('mine.cellAdj', { n: cell.adj });
      } else {
        label += T('mine.cellBlank');
      }
    } else if (cell.flagged) {
      cls += ' is-flag';
      content = FLAG_SVG;
      label += T('mine.cellFlagged');
    } else {
      label += T('mine.cellHidden');
    }

    el.className = cls;
    el.innerHTML = content;
    if (num) el.dataset.n = num;
    else delete el.dataset.n;
    el.setAttribute('aria-label', label);
    el.tabIndex = r === cursor.r && c === cursor.c ? 0 : -1;
  }

  function renderAll() {
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) paintCell(r, c);
    }
  }

  function buildDom() {
    var frag = document.createDocumentFragment();
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ms-cell';
        btn.dataset.r = String(r);
        btn.dataset.c = String(c);
        btn.tabIndex = -1;
        frag.appendChild(btn);
      }
    }
    els.board.innerHTML = '';
    els.board.appendChild(frag);
    els.board.style.setProperty('--cols', String(cols));
  }

  function fitBoard() {
    var avail = els.stage.clientWidth || 360;
    var gap = 2;
    var cell = Math.floor((Math.min(avail, 740) - 18 - gap * (cols - 1)) / cols);
    cell = Math.max(28, Math.min(38, cell));
    els.board.style.setProperty('--cell', cell + 'px');
    els.board.style.setProperty('--gap', gap + 'px');
  }

  function updateHud() {
    els.minesLeft.textContent = String(Math.max(0, mines - flags));
    els.timer.textContent = String(timerSec);
  }

  function updateStats() {
    var best = FP.store.get(bestKey(), null);
    els.best.textContent = typeof best === 'number' ? T('mine.bestTimeValue', { s: best }) : '—';
    var safeTotal = rows * cols - mines;
    var percent = safeTotal > 0 ? Math.round((revealedCount / safeTotal) * 100) : 0;
    els.progress.textContent = percent + '%';
  }

  function updateStatus() {
    if (state === 'idle') els.statusText.textContent = T('mine.statusIdle');
    else if (state === 'playing') els.statusText.textContent = T('mine.statusPlaying');
    else if (state === 'won') els.statusText.textContent = T('mine.statusWon');
    else els.statusText.textContent = T('mine.statusLost');
  }

  function updateDiffButtons() {
    for (var i = 0; i < els.diffBtns.length; i++) {
      var btn = els.diffBtns[i];
      btn.setAttribute('aria-pressed', btn.dataset.diff === difficulty ? 'true' : 'false');
    }
  }

  function updateFlagButton() {
    els.flagBtn.setAttribute('aria-pressed', flagMode ? 'true' : 'false');
    els.flagBtn.textContent = flagMode ? T('btn.flagModeOn') : T('btn.flagMode');
  }

  /* ------------------------------ 计时 ------------------------------ */
  function startTimer() {
    stopTimer();
    timerId = window.setInterval(function () {
      timerSec = Math.min(999, timerSec + 1);
      els.timer.textContent = String(timerSec);
    }, 1000);
  }

  function stopTimer() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  /* ------------------------------ 游戏逻辑 ------------------------------ */
  function newGame() {
    stopTimer();
    var diff = DIFFS[difficulty];
    rows = diff.rows;
    cols = diff.cols;
    mines = diff.mines;
    board = [];
    for (var i = 0; i < rows * cols; i++) {
      board.push({ mine: false, adj: 0, revealed: false, flagged: false });
    }
    state = 'idle';
    flags = 0;
    revealedCount = 0;
    timerSec = 0;
    hitR = -1;
    hitC = -1;
    cursor = { r: Math.floor(rows / 2), c: Math.floor(cols / 2) };
    updateStatus();
    buildDom();
    fitBoard();
    renderAll();
    updateHud();
    updateStats();
    updateFlagButton();
  }

  function floodReveal(r, c) {
    var stack = [[r, c]];
    while (stack.length) {
      var cur = stack.pop();
      var rr = cur[0];
      var cc = cur[1];
      var cell = cellAt(rr, cc);
      if (cell.revealed || cell.flagged || cell.mine) continue;
      cell.revealed = true;
      revealedCount += 1;
      if (cell.adj === 0) {
        neighbors(rr, cc).forEach(function (n) {
          var t = cellAt(n.r, n.c);
          if (!t.revealed && !t.flagged && !t.mine) stack.push([n.r, n.c]);
        });
      }
    }
  }

  function lose(r, c) {
    hitR = r;
    hitC = c;
    state = 'lost';
    stopTimer();
    updateStatus();
    renderAll();
    updateHud();
    updateStats();
    FP.sfx.over();
    FP.announce(T('mine.annLose'));
  }

  function checkWin() {
    if (state !== 'playing') return;
    if (revealedCount < rows * cols - mines) return;

    state = 'won';
    stopTimer();
    for (var i = 0; i < board.length; i++) {
      if (board[i].mine && !board[i].flagged) {
        board[i].flagged = true;
        flags += 1;
      }
    }
    updateStatus();
    renderAll();
    updateHud();
    updateStats();

    var prev = FP.store.get(bestKey(), null);
    var isRecord = typeof prev !== 'number' || timerSec < prev;
    if (isRecord) {
      FP.store.set(bestKey(), timerSec);
      updateStats();
    }
    FP.sfx.win();
    FP.announce(
      T(isRecord ? 'mine.annWinRecord' : 'mine.annWin', { s: timerSec })
    );
  }

  function chord(r, c) {
    var cell = cellAt(r, c);
    if (!cell.revealed || cell.adj === 0 || state !== 'playing') return;
    var around = neighbors(r, c);
    var flagged = 0;
    around.forEach(function (n) {
      if (cellAt(n.r, n.c).flagged) flagged += 1;
    });
    if (flagged !== cell.adj) return;

    var hit = null;
    around.forEach(function (n) {
      var t = cellAt(n.r, n.c);
      if (t.revealed || t.flagged) return;
      if (t.mine) {
        if (!hit) hit = n;
        return;
      }
      floodReveal(n.r, n.c);
    });

    if (hit) {
      lose(hit.r, hit.c);
      return;
    }
    renderAll();
    checkWin();
    updateHud();
  }

  function handlePrimary(r, c) {
    if (state === 'won' || state === 'lost') return;
    var cell = cellAt(r, c);
    if (cell.flagged) return;

    if (cell.revealed) {
      chord(r, c);
      return;
    }

    if (state === 'idle') {
      placeMines(r, c);
      state = 'playing';
      startTimer();
      updateStatus();
      FP.sfx.tap();
    }

    if (cell.mine) {
      lose(r, c);
      return;
    }

    floodReveal(r, c);
    renderAll();
    updateHud();
    checkWin();
    if (state === 'playing') updateStats();
  }

  function toggleFlag(r, c) {
    if (state === 'won' || state === 'lost') return;
    var cell = cellAt(r, c);
    if (cell.revealed) return;
    cell.flagged = !cell.flagged;
    flags += cell.flagged ? 1 : -1;
    paintCell(r, c);
    updateHud();
    FP.sfx.tap();
    FP.announce(T(cell.flagged ? 'mine.annFlag' : 'mine.annUnflag', { r: r + 1, c: c + 1 }));
  }

  function setFlagMode(on) {
    flagMode = !!on;
    updateFlagButton();
    FP.announce(T(flagMode ? 'mine.annFlagOn' : 'mine.annFlagOff'));
  }

  function focusCell(r, c) {
    cursor = { r: r, c: c };
    var cells = els.board.children;
    for (var i = 0; i < cells.length; i++) cells[i].tabIndex = -1;
    var el = cellEl(r, c);
    if (el) {
      el.tabIndex = 0;
      el.focus();
    }
  }

  /* ------------------------------ 事件 ------------------------------ */
  els.board.addEventListener('click', function (e) {
    if (Date.now() < suppressClickUntil) return;
    var btn = e.target.closest ? e.target.closest('.ms-cell') : null;
    if (!btn) return;
    var r = Number(btn.dataset.r);
    var c = Number(btn.dataset.c);
    cursor = { r: r, c: c };
    if (flagMode || e.shiftKey) {
      toggleFlag(r, c);
    } else {
      handlePrimary(r, c);
    }
  });

  els.board.addEventListener('contextmenu', function (e) {
    var btn = e.target.closest ? e.target.closest('.ms-cell') : null;
    if (!btn) return;
    e.preventDefault();
    if (Date.now() < suppressClickUntil) return;
    toggleFlag(Number(btn.dataset.r), Number(btn.dataset.c));
  });

  els.board.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse') return;
    var btn = e.target.closest ? e.target.closest('.ms-cell') : null;
    if (!btn) return;
    var r = Number(btn.dataset.r);
    var c = Number(btn.dataset.c);
    if (pressTimer) window.clearTimeout(pressTimer);
    pressTimer = window.setTimeout(function () {
      pressTimer = null;
      suppressClickUntil = Date.now() + 900;
      toggleFlag(r, c);
    }, 500);
  });

  ['pointerup', 'pointercancel', 'pointermove', 'pointerleave'].forEach(function (type) {
    els.board.addEventListener(type, function () {
      if (pressTimer) {
        window.clearTimeout(pressTimer);
        pressTimer = null;
      }
    });
  });

  els.board.addEventListener('keydown', function (e) {
    var btn = e.target.closest ? e.target.closest('.ms-cell') : null;
    if (!btn) return;
    var r = Number(btn.dataset.r);
    var c = Number(btn.dataset.c);
    var key = e.key;

    if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') {
      e.preventDefault();
      if (key === 'ArrowUp') r = Math.max(0, r - 1);
      else if (key === 'ArrowDown') r = Math.min(rows - 1, r + 1);
      else if (key === 'ArrowLeft') c = Math.max(0, c - 1);
      else c = Math.min(cols - 1, c + 1);
      focusCell(r, c);
      return;
    }
    if (key === 'Enter' || key === ' ') {
      e.preventDefault();
      if (e.shiftKey) toggleFlag(r, c);
      else handlePrimary(r, c);
      return;
    }
    if (key === 'f' || key === 'F') {
      e.preventDefault();
      toggleFlag(r, c);
    }
  });

  els.restartBtn.addEventListener('click', function () {
    newGame();
    FP.sfx.tap();
    FP.announce(T('mine.annNew', { diff: T(DIFFS[difficulty].labelKey) }));
  });

  els.flagBtn.addEventListener('click', function () {
    setFlagMode(!flagMode);
    FP.sfx.tap();
  });

  for (var i = 0; i < els.diffBtns.length; i++) {
    els.diffBtns[i].addEventListener('click', function (e) {
      var diff = e.currentTarget.dataset.diff;
      if (!DIFFS[diff] || diff === difficulty) return;
      difficulty = diff;
      FP.store.set('minesweeper:difficulty', difficulty);
      updateDiffButtons();
      newGame();
      FP.sfx.tap();
      FP.announce(T('mine.annDiff', { diff: T(DIFFS[difficulty].labelKey) }));
    });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'playing') stopTimer();
    else if (!document.hidden && state === 'playing' && timerId === null) startTimer();
  });

  window.addEventListener('frontplay:langchange', function () {
    renderAll();
    updateStatus();
    updateStats();
    updateFlagButton();
  });

  window.addEventListener('resize', fitBoard);
  if (window.ResizeObserver) {
    new ResizeObserver(fitBoard).observe(els.stage);
  }

  /* ------------------------------ 启动 ------------------------------ */
  var savedDiff = FP.store.get('minesweeper:difficulty', 'easy');
  if (!DIFFS[savedDiff]) savedDiff = 'easy';
  difficulty = savedDiff;
  updateDiffButtons();
  newGame();
})();

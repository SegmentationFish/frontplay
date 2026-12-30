/* ==========================================================================
   音游（Phigros 风格）
   判定线可移动 / 旋转，音符沿判定线法线方向下落；Tap 与 Hold 两种音符。
   配乐用 Web Audio 程序化合成，谱面从同一份节拍数据生成，因此天然对齐。
   ========================================================================== */
(function () {
  'use strict';

  var FP = window.FrontPlay;
  var SLUG = 'rhythm';

  FP.i18n.register({
    zh: {
      'rhythm.pageTitle': '音游 · FrontPlay',
      'rhythm.title': '音游',
      'rhythm.tagline': '判定线会移动，音符自由下落。',
      'rhythm.skip': '跳到游戏',
      'rhythm.noCanvas': '你的浏览器不支持 Canvas，无法运行这个游戏。',
      'rhythm.note': '音符接触判定线时按键；长条要按住到末尾。也可以直接点按画布上的音符。',
      'rhythm.accuracy': '准确率',
      'rhythm.statCombo': '连击',
      'rhythm.easy': '简单',
      'rhythm.medium': '普通',
      'rhythm.speedSlow': '慢',
      'rhythm.speedNormal': '正常',
      'rhythm.speedFast': '快',
      'rhythm.helpLanes': '四条轨道',
      'rhythm.helpPointer': '点击音符',
      'rhythm.keyClick': '点按画面',
      'rhythm.helpPause': '暂停 / 继续',
      'rhythm.helpRestart': '重新开始',
      'rhythm.readyKicker': '准备开始',
      'rhythm.readyTitle': '跟随节奏',
      'rhythm.readyText': '音符到达判定线时按下对应轨道；长条按住到末尾。',
      'rhythm.startBtn': '开始游戏',
      'rhythm.pausedKicker': '已暂停',
      'rhythm.pausedTitle': '暂停中',
      'rhythm.pausedText': '当前分数 {score}，连击 {combo}。',
      'rhythm.resumeBtn': '继续游戏',
      'rhythm.doneKicker': '演奏结束',
      'rhythm.doneTitle': '成绩 {rank}',
      'rhythm.doneText': '得分 <strong>{score}</strong>，准确率 <strong>{acc}</strong>，最大连击 <strong>{combo}</strong>。',
      'rhythm.newBest': '刷新了最高分。',
      'rhythm.againBtn': '再来一局',
      'rhythm.annDone': '演奏结束，得分 {score}，准确率 {acc}',
      'rhythm.annStart': '开始演奏',
      'rhythm.annPaused': '已暂停',
      'rhythm.annResumed': '继续演奏',
      'rhythm.annRestart': '重新开始'
    },
    en: {
      'rhythm.pageTitle': 'Rhythm Game · FrontPlay',
      'rhythm.title': 'Rhythm',
      'rhythm.tagline': 'The judgement line moves; notes fall freely.',
      'rhythm.skip': 'Skip to game',
      'rhythm.noCanvas': 'Your browser does not support Canvas, so this game cannot run.',
      'rhythm.note': 'Hit notes as they reach the line; hold long notes to their end. You can also tap notes on the canvas.',
      'rhythm.accuracy': 'Accuracy',
      'rhythm.statCombo': 'Combo',
      'rhythm.easy': 'Easy',
      'rhythm.medium': 'Normal',
      'rhythm.speedSlow': 'Slow',
      'rhythm.speedNormal': 'Normal',
      'rhythm.speedFast': 'Fast',
      'rhythm.helpLanes': 'Four lanes',
      'rhythm.helpPointer': 'Tap a note',
      'rhythm.keyClick': 'Tap the canvas',
      'rhythm.helpPause': 'Pause / resume',
      'rhythm.helpRestart': 'Restart',
      'rhythm.readyKicker': 'Ready',
      'rhythm.readyTitle': 'Follow the rhythm',
      'rhythm.readyText': 'Press the lane key as a note reaches the line; hold long notes to the end.',
      'rhythm.startBtn': 'Start',
      'rhythm.pausedKicker': 'Paused',
      'rhythm.pausedTitle': 'Paused',
      'rhythm.pausedText': 'Score {score}, combo {combo}.',
      'rhythm.resumeBtn': 'Resume',
      'rhythm.doneKicker': 'Finished',
      'rhythm.doneTitle': 'Rank {rank}',
      'rhythm.doneText': 'Score <strong>{score}</strong>, accuracy <strong>{acc}</strong>, best combo <strong>{combo}</strong>.',
      'rhythm.newBest': 'New high score.',
      'rhythm.againBtn': 'Play again',
      'rhythm.annDone': 'Finished with {score} points, {acc} accuracy',
      'rhythm.annStart': 'Started',
      'rhythm.annPaused': 'Paused',
      'rhythm.annResumed': 'Resumed',
      'rhythm.annRestart': 'Restart'
    }
  });

  function T(key, vars) {
    return FP.i18n.t(key, vars);
  }

  /* ------------------------------ 乐曲参数 ------------------------------ */
  var BPM = 132;
  var BEAT = 60000 / BPM;
  var BAR = BEAT * 4;
  var STEP = BEAT / 2; /* 八分音符 */
  var TOTAL_BARS = 24;
  var SONG_MS = TOTAL_BARS * BAR;
  var TAIL_MS = 1400;
  var LEAD_IN = 2200;

  var LANES = 4;
  var BASE_PX_PER_MS = 0.40;
  var WINDOWS = { perfect: 62, good: 124, bad: 195 };

  var LANE_TONES = ['--tone-2', '--tone-3', '--tone-4', '--tone-5'];
  var LANE_KEYS = { d: 0, f: 1, j: 2, k: 3 };

  /* ------------------------------ 确定性随机 ------------------------------ */
  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  /* ------------------------------ 谱面与配乐 ------------------------------ */
  var PENTATONIC = [69, 72, 74, 76, 79, 81];
  var ROOTS = [45, 41, 48, 43]; /* Am - F - C - G */
  var RHYTHMS = [
    [0, 2, 4, 6],
    [0, 2, 3, 6],
    [0, 1, 4, 6],
    [0, 2, 4, 5],
    [0, 3, 4, 6],
    [0, 2, 5, 7],
    [0, 1, 3, 5],
    [0, 2, 4, 6]
  ];

  function sectionOf(bar) {
    if (bar < 4) return 'intro';
    if (bar < 12) return 'a';
    if (bar < 20) return 'b';
    return 'outro';
  }

  function lineForBar(bar) {
    if (bar < 8) return 0;
    if (bar < 14) return 1;
    if (bar < 20) return 2;
    return 0;
  }

  var song = { events: [], notes: [], lines: [], melody: [] };

  function buildSong() {
    var rnd = mulberry32(0x5eed17);
    var events = [];
    var melody = [];
    var pitchIdx = 2;
    var lane = 1;
    var lastRhythm = null;

    for (var b = 0; b < TOTAL_BARS; b++) {
      var barT = b * BAR;
      var section = sectionOf(b);
      var root = ROOTS[b % ROOTS.length];

      /* ---- 鼓组 ---- */
      events.push({ t: barT + STEP * 0, kind: 'kick' });
      events.push({ t: barT + STEP * 4, kind: 'kick' });
      if (section !== 'intro' && b % 4 === 2) events.push({ t: barT + STEP * 3, kind: 'kick' });
      if (section === 'b' && b % 4 === 1) events.push({ t: barT + STEP * 7, kind: 'kick' });

      if (b >= 2) {
        events.push({ t: barT + STEP * 2, kind: 'snare' });
        events.push({ t: barT + STEP * 6, kind: 'snare' });
        if (section === 'b' && b % 4 === 3) {
          events.push({ t: barT + STEP * 7, kind: 'snare', soft: true });
        }
      }

      for (var h = 0; h < 8; h++) {
        if (section === 'intro' && h % 2 === 1) continue;
        events.push({ t: barT + STEP * h, kind: 'hat', accent: h % 2 === 0 });
      }

      /* ---- 低音 ---- */
      if (section !== 'intro') {
        var bassSteps = [0, 3, 4, 6];
        for (var bs = 0; bs < bassSteps.length; bs++) {
          var st = bassSteps[bs];
          var offset = st === 4 ? 7 : st === 6 ? 12 : 0;
          events.push({ t: barT + STEP * st, kind: 'bass', midi: root + offset, dur: STEP * 0.9 });
        }
      }

      /* ---- 和声长音（B 段） ---- */
      if (section === 'b') {
        [0, 3, 7].forEach(function (iv) {
          events.push({ t: barT, kind: 'pad', midi: root + 24 + iv, dur: BAR * 0.95 });
        });
      }

      /* ---- 主旋律 ---- */
      if (section !== 'intro') {
        var rhythm = RHYTHMS[Math.floor(rnd() * RHYTHMS.length)];
        if (lastRhythm && rhythm === lastRhythm) rhythm = RHYTHMS[(b + 2) % RHYTHMS.length];
        lastRhythm = rhythm;
        if (section === 'outro') rhythm = [0, 4];

        rhythm.forEach(function (slot) {
          var move = Math.floor(rnd() * 5) - 2;
          pitchIdx = Math.max(0, Math.min(PENTATONIC.length - 1, pitchIdx + move));
          var midi = PENTATONIC[pitchIdx];
          events.push({ t: barT + STEP * slot, kind: 'lead', midi: midi, dur: STEP * 1.4 });
          melody.push({ bar: b, slot: slot, t: barT + STEP * slot, midi: midi });
        });

        /* 每两小节来一个上行小句，给听觉一点起伏 */
        if (section === 'b' && b % 2 === 1) {
          for (var k = 5; k <= 7; k++) {
            var m2 = PENTATONIC[Math.min(PENTATONIC.length - 1, pitchIdx + (k - 5))];
            events.push({ t: barT + STEP * k, kind: 'lead', midi: m2, dur: STEP * 0.7, echo: true });
          }
        }
      }
    }

    events.sort(function (p, q) {
      return p.t - q.t;
    });

    /* ---- 判定线关键帧 ---- */
    var lines = [
      {
        id: 0,
        visibleFrom: -Infinity,
        keys: [
          { t: 0, x: 0.5, y: 0.78, a: 0 },
          { t: SONG_MS, x: 0.5, y: 0.78, a: 0 }
        ]
      },
      {
        id: 1,
        visibleFrom: 7.4 * BAR,
        keys: [
          { t: 7.4 * BAR, x: 0.5, y: 0.94, a: 0 },
          { t: 8.6 * BAR, x: 0.5, y: 0.4, a: 7 },
          { t: 10.5 * BAR, x: 0.46, y: 0.46, a: -9 },
          { t: 12.5 * BAR, x: 0.55, y: 0.36, a: 9 },
          { t: 13.6 * BAR, x: 0.5, y: 0.42, a: 0 },
          { t: SONG_MS, x: 0.5, y: 0.42, a: 0 }
        ]
      },
      {
        id: 2,
        visibleFrom: 13.4 * BAR,
        keys: [
          { t: 13.4 * BAR, x: 0.5, y: 0.94, a: 0 },
          { t: 14.6 * BAR, x: 0.5, y: 0.6, a: -6 },
          { t: 16.5 * BAR, x: 0.44, y: 0.65, a: 11 },
          { t: 18.5 * BAR, x: 0.57, y: 0.56, a: -7 },
          { t: 19.6 * BAR, x: 0.5, y: 0.6, a: 0 },
          { t: SONG_MS, x: 0.5, y: 0.6, a: 0 }
        ]
      }
    ];

    return { events: events, melody: melody, lines: lines };
  }

  /* ------------------------------ 谱面生成 ------------------------------ */
  function buildChart(difficulty) {
    var rnd = mulberry32(difficulty === 'hard' ? 0xc0ffee : 0xbeef21);
    var notes = [];
    var lane = 1;

    function nextLane() {
      var r = rnd();
      if (r < 0.42) return lane;
      if (r < 0.74) lane = Math.min(LANES - 1, lane + 1);
      else lane = Math.max(0, lane - 1);
      return lane;
    }

    var byBar = {};
    song.melody.forEach(function (m) {
      if (!byBar[m.bar]) byBar[m.bar] = [];
      byBar[m.bar].push(m);
    });

    Object.keys(byBar)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      })
      .forEach(function (bar) {
        var items = byBar[bar].sort(function (a, b) {
          return a.slot - b.slot;
        });

        if (difficulty === 'easy') {
          items = items.filter(function (m) {
            return m.slot % 2 === 0;
          });
          if (!items.length) items = [byBar[bar][0]];
        }

        var line = lineForBar(bar);

        items.forEach(function (m, i) {
          var isLast = i === items.length - 1;
          var hold = isLast && (difficulty === 'hard' ? bar % 4 === 3 : bar % 8 === 6);
          notes.push({
            t: m.t,
            lane: nextLane(),
            line: line,
            type: hold ? 'hold' : 'tap',
            dur: hold ? STEP * 2 : 0,
            judged: false,
            holding: false,
            grade: null
          });
        });
      });

    notes.sort(function (a, b) {
      return a.t - b.t;
    });
    return notes;
  }

  /* ------------------------------ 音频引擎 ------------------------------ */
  var audio = {
    ctx: null,
    master: null,
    noise: null,
    bus: null,
    startCtx: 0,
    ready: false
  };

  function ensureAudio() {
    if (audio.ready) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      audio.ctx = new AC();
    } catch (err) {
      return false;
    }
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = FP.isMuted() ? 0 : 1;
    audio.master.connect(audio.ctx.destination);

    var len = Math.floor(audio.ctx.sampleRate * 0.5);
    var buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    audio.noise = buf;

    audio.ready = true;
    return true;
  }

  function env(node, t, peak, attack, decay) {
    var g = node.gain;
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  function voiceKick(bus, t) {
    var ctx = audio.ctx;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.12);
    env(g, t, 0.9, 0.006, 0.26);
    osc.connect(g);
    g.connect(bus);
    osc.start(t);
    osc.stop(t + 0.36);
  }

  function noiseHit(bus, t, peak, dur, hp, type) {
    var ctx = audio.ctx;
    var src = ctx.createBufferSource();
    src.buffer = audio.noise;
    var filt = ctx.createBiquadFilter();
    filt.type = type || 'highpass';
    filt.frequency.value = hp;
    var g = ctx.createGain();
    env(g, t, peak, 0.004, dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(bus);
    src.start(t);
    src.stop(t + dur + 0.08);
  }

  function voiceBass(bus, t, midi, dur) {
    var ctx = audio.ctx;
    var osc = ctx.createOscillator();
    var filt = ctx.createBiquadFilter();
    var g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(midi), t);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(520, t);
    filt.frequency.exponentialRampToValueAtTime(240, t + dur);
    env(g, t, 0.24, 0.012, dur / 1000);
    osc.connect(filt);
    filt.connect(g);
    g.connect(bus);
    osc.start(t);
    osc.stop(t + dur / 1000 + 0.1);
  }

  function voiceLead(bus, t, midi, dur, pan, echo) {
    var ctx = audio.ctx;
    var g = ctx.createGain();
    var osc = ctx.createOscillator();
    var osc2 = ctx.createOscillator();
    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(midiToFreq(midi), t);
    osc2.frequency.setValueAtTime(midiToFreq(midi) * 2.004, t);
    var g2 = ctx.createGain();
    g2.gain.value = 0.35;
    env(g, t, echo ? 0.1 : 0.19, 0.008, dur / 1000);
    var dest = g;
    if (ctx.createStereoPanner) {
      var panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      panner.connect(bus);
      dest.connect(panner);
    } else {
      dest.connect(bus);
    }
    osc.connect(g);
    osc2.connect(g2);
    g2.connect(g);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur / 1000 + 0.12);
    osc2.stop(t + dur / 1000 + 0.12);
  }

  function voicePad(bus, t, midi, dur) {
    var ctx = audio.ctx;
    var osc = ctx.createOscillator();
    var osc2 = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = 'sine';
    osc2.type = 'sine';
    osc.frequency.value = midiToFreq(midi);
    osc2.frequency.value = midiToFreq(midi) * 1.005;
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1500;
    var peak = 0.045;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur / 1000);
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(bus);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur / 1000 + 0.1);
    osc2.stop(t + dur / 1000 + 0.1);
  }

  function scheduleSong() {
    var ctx = audio.ctx;
    audio.bus = ctx.createGain();
    audio.bus.gain.value = 0.85;
    audio.bus.connect(audio.master);

    var base = ctx.currentTime + 0.12;
    audio.startCtx = base;
    var bus = audio.bus;

    song.events.forEach(function (ev) {
      var t = base + (LEAD_IN + ev.t) / 1000;
      if (ev.kind === 'kick') voiceKick(bus, t);
      else if (ev.kind === 'snare') noiseHit(bus, t, ev.soft ? 0.16 : 0.3, ev.soft ? 0.07 : 0.13, 1400);
      else if (ev.kind === 'hat') noiseHit(bus, t, ev.accent ? 0.1 : 0.055, 0.035, 7200);
      else if (ev.kind === 'bass') voiceBass(bus, t, ev.midi, ev.dur);
      else if (ev.kind === 'pad') voicePad(bus, t, ev.midi, ev.dur);
      else if (ev.kind === 'lead') {
        var pan = 0;
        voiceLead(bus, t, ev.midi, ev.dur, ev.echo ? 0.35 : 0, ev.echo);
      }
    });
  }

  function stopSong() {
    if (audio.bus) {
      try {
        audio.bus.disconnect();
      } catch (err) {
        /* 忽略 */
      }
      audio.bus = null;
    }
  }

  /* ------------------------------ DOM ------------------------------ */
  var canvas = document.getElementById('canvas');
  var ctx2d = canvas.getContext('2d');
  var wrap = document.getElementById('board-wrap');
  var overlay = document.getElementById('overlay');
  var overlayKicker = document.getElementById('overlay-kicker');
  var overlayTitle = document.getElementById('overlay-title');
  var overlayText = document.getElementById('overlay-text');
  var overlayBtn = document.getElementById('overlay-btn');
  var hintEl = document.getElementById('judge-hint');
  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var accEl = document.getElementById('accuracy');
  var comboEl = document.getElementById('combo');
  var pauseBtn = document.getElementById('pause-btn');
  var restartBtn = document.getElementById('restart-btn');
  var chartButtons = Array.prototype.slice.call(document.querySelectorAll('[data-chart]'));
  var speedButtons = Array.prototype.slice.call(document.querySelectorAll('[data-speed]'));

  /* ------------------------------ 状态 ------------------------------ */
  var state = 'ready'; /* ready | playing | paused | done */
  var difficulty = 'easy';
  var speed = 1;
  var notes = [];
  var W = 800;
  var H = 600;
  var dpr = 1;
  var rafId = null;
  var hintTimer = null;
  var fallbackT0 = 0;
  var fallbackPausedAt = 0;

  var score = 0;
  var combo = 0;
  var maxCombo = 0;
  var accSum = 0;
  var judgedCount = 0;
  var totalNotes = 0;
  var lineFlash = [0, 0, 0];
  var keyDown = {};
  var pointerHold = {};
  var colors = {};

  /* ------------------------------ 颜色 ------------------------------ */
  function refreshColors() {
    colors = {
      line: FP.cssVar('--ink', '#1d1c19'),
      lineSoft: FP.cssVar('--line-strong', '#aea89a'),
      board: FP.cssVar('--board', '#e7e4da'),
      canvas: FP.cssVar('--canvas', '#f2f0e9'),
      surface: FP.cssVar('--surface', '#fbfaf6'),
      accent: FP.cssVar('--accent', '#b4430e'),
      ink: FP.cssVar('--ink', '#1d1c19'),
      ink3: FP.cssVar('--ink-3', '#6b675e'),
      tones: LANE_TONES.map(function (name) {
        return FP.cssVar(name, '#c2410c');
      })
    };
  }

  /* ------------------------------ 尺寸 ------------------------------ */
  function resize() {
    var rect = canvas.getBoundingClientRect();
    var nextW = Math.max(280, Math.round(rect.width));
    var nextH = Math.max(210, Math.round((rect.width * 3) / 4));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = nextW;
    H = nextH;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.height = H + 'px';
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (state === 'ready') draw(-LEAD_IN);
  }

  /* ------------------------------ 时间 ------------------------------ */
  function clockMs() {
    if (audio.ready && audio.ctx && state === 'playing') {
      return (audio.ctx.currentTime - audio.startCtx) * 1000 - LEAD_IN;
    }
    return fallbackNow() - LEAD_IN;
  }

  function fallbackNow() {
    if (!fallbackT0) return 0;
    if (state === 'paused') return fallbackPausedAt;
    return performance.now() - fallbackT0;
  }

  /* ------------------------------ 几何 ------------------------------ */
  function lineState(line, ms) {
    var keys = line.keys;
    if (ms <= keys[0].t) return keys[0];
    for (var i = 0; i < keys.length - 1; i++) {
      var a = keys[i];
      var b = keys[i + 1];
      if (ms >= a.t && ms <= b.t) {
        var k = b.t === a.t ? 0 : (ms - a.t) / (b.t - a.t);
        var e = k * k * (3 - 2 * k);
        return {
          t: ms,
          x: a.x + (b.x - a.x) * e,
          y: a.y + (b.y - a.y) * e,
          a: a.a + (b.a - a.a) * e
        };
      }
    }
    return keys[keys.length - 1];
  }

  function geometry(st) {
    var ang = (st.a * Math.PI) / 180;
    return {
      cx: st.x * W,
      cy: st.y * H,
      ang: ang,
      ax: Math.cos(ang),
      ay: Math.sin(ang),
      nx: -Math.sin(ang),
      ny: Math.cos(ang),
      halfLen: W * 0.36
    };
  }

  function laneOffset(g, lane) {
    var u = (lane + 0.5) / LANES - 0.5;
    return u * 2 * g.halfLen;
  }

  function noteScreen(note, g, dist) {
    var off = laneOffset(g, note.lane);
    return {
      x: g.cx + g.ax * off - g.nx * dist,
      y: g.cy + g.ay * off - g.ny * dist
    };
  }

  function laneWidth(g) {
    return (2 * g.halfLen) / LANES;
  }

  /* ------------------------------ 绘制 ------------------------------ */
  function roundRect(c, x, y, w, h, r) {
    var radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + radius, y);
    c.lineTo(x + w - radius, y);
    c.quadraticCurveTo(x + w, y, x + w, y + radius);
    c.lineTo(x + w, y + h - radius);
    c.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    c.lineTo(x + radius, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - radius);
    c.lineTo(x, y + radius);
    c.quadraticCurveTo(x, y, x + radius, y);
    c.closePath();
  }

  function drawBackground(c) {
    var grad = c.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, colors.surface);
    grad.addColorStop(1, colors.board);
    c.fillStyle = grad;
    c.fillRect(0, 0, W, H);

    /* 极淡的节拍网格，帮助找节奏 */
    c.save();
    c.globalAlpha = 0.12;
    c.strokeStyle = colors.lineSoft;
    c.lineWidth = 1;
    for (var i = 1; i < 8; i++) {
      var y = (H / 8) * i;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(W, y);
      c.stroke();
    }
    c.restore();
  }

  function drawLine(c, line, ms) {
    if (ms < line.visibleFrom) return;
    var st = lineState(line, ms);
    var g = geometry(st);
    var fade = Math.min(1, Math.max(0, (ms - line.visibleFrom) / 420));
    var active = lineForBar(Math.floor(ms / BAR)) === line.id ? 1 : 0.55;

    var beatPhase = ((ms % BEAT) + BEAT) % BEAT / BEAT;
    var pulse = Math.exp(-beatPhase * 7);
    var thickness = 4 + 5 * pulse + (lineFlash[line.id] || 0) * 8;

    c.save();
    c.globalAlpha = fade * active;
    c.translate(g.cx, g.cy);
    c.rotate(g.ang);

    /* 交织的光带 */
    var glow = c.createLinearGradient(-g.halfLen, 0, g.halfLen, 0);
    glow.addColorStop(0, 'rgba(0,0,0,0)');
    glow.addColorStop(0.5, colors.tones[0]);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = fade * active * 0.22;
    c.fillStyle = glow;
    roundRect(c, -g.halfLen, -thickness, g.halfLen * 2, thickness * 2, thickness);
    c.fill();

    c.globalAlpha = fade * active;
    c.fillStyle = colors.line;
    roundRect(c, -g.halfLen, -thickness / 2, g.halfLen * 2, thickness, thickness / 2);
    c.fill();

    /* 轨道刻度 */
    c.globalAlpha = fade * active * 0.5;
    c.fillStyle = colors.surface;
    var lw = laneWidth(g);
    for (var i = 1; i < LANES; i++) {
      var x = -g.halfLen + lw * i;
      roundRect(c, x - 1, -thickness / 2, 2, thickness, 1);
      c.fill();
    }

    /* 端点 */
    c.globalAlpha = fade * active;
    c.fillStyle = colors.accent;
    [-1, 1].forEach(function (sign) {
      c.beginPath();
      c.arc(sign * g.halfLen, 0, 5 + pulse * 2, 0, Math.PI * 2);
      c.fill();
    });

    c.restore();
  }

  function drawNote(c, note, g, ms, pxPerMs) {
    var dt = note.t - ms;
    var dist = dt * pxPerMs;
    var head = noteScreen(note, g, dist);
    var lw = laneWidth(g);

    var size = Math.max(7, Math.min(13, lw * 0.19));
    var length = lw * 0.74;

    c.save();
    c.translate(head.x, head.y);
    c.rotate(g.ang);

    if (note.type === 'hold') {
      var tailDist = (note.t + note.dur - ms) * pxPerMs;
      var bodyLen = Math.max(0, tailDist - dist);
      var col = colors.tones[note.lane];

      c.globalAlpha = note.holding ? 0.85 : 0.5;
      c.fillStyle = col;
      roundRect(c, -length / 2, -size / 2 - bodyLen, length, bodyLen, size / 2);
      c.fill();

      c.globalAlpha = 1;
      c.fillStyle = col;
      roundRect(c, -length / 2, -size / 2, length, size, size / 2);
      c.fill();

      c.globalAlpha = 0.4;
      c.fillStyle = colors.surface;
      roundRect(c, -length / 4, -size / 2, length / 2, size, size / 2);
      c.fill();
    } else {
      c.globalAlpha = 1;
      c.fillStyle = colors.tones[note.lane];
      roundRect(c, -length / 2, -size / 2, length, size, size / 2);
      c.fill();

      c.globalAlpha = 0.35;
      c.fillStyle = colors.surface;
      roundRect(c, -length / 2 + size * 0.35, -size / 2 + size * 0.28, length - size * 0.7, size * 0.22, size * 0.12);
      c.fill();
    }

    c.restore();
  }

  function draw(ms) {
    var c = ctx2d;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackground(c);

    var visible = [];
    song.lines.forEach(function (line) {
      if (ms < line.visibleFrom) return;
      var st = lineState(line, ms);
      var g = geometry(st);
      visible.push({ line: line, g: g });
      drawLine(c, line, ms);
    });

    if (ms >= -LEAD_IN) {
      var pxPerMs = BASE_PX_PER_MS * speed;
      var drawn = [];
      notes.forEach(function (note) {
        if (note.judged && note.type === 'tap') return;
        if (note.judged && note.type === 'hold' && !note.holding) return;
        var entry = null;
        for (var i = 0; i < visible.length; i++) {
          if (visible[i].line.id === note.line) {
            entry = visible[i].g;
            break;
          }
        }
        if (!entry) return;
        var dist = (note.t - ms) * pxPerMs;
        var maxDist = H * 1.35;
        var tailDist = note.type === 'hold' ? (note.t + note.dur - ms) * pxPerMs : dist;
        if (dist > maxDist) return;
        if (tailDist < -90) return;
        drawn.push({ note: note, g: entry, dist: dist });
      });

      drawn.sort(function (a, b) {
        return b.dist - a.dist;
      });
      drawn.forEach(function (d) {
        drawNote(c, d.note, d.g, ms, pxPerMs);
      });
    }

    /* 开场倒计时 */
    if (ms < 0) {
      var remain = Math.max(0, -ms);
      c.save();
      c.globalAlpha = Math.min(1, remain / 400);
      c.fillStyle = colors.ink3;
      c.font = '600 ' + Math.round(Math.min(28, W * 0.055)) + 'px ' + (FP.cssVar('--font-mono') || 'monospace');
      c.textAlign = 'center';
      c.fillText(((remain / 1000) | 0) + 1 + '', W / 2, H * 0.2);
      c.restore();
    }
  }

  /* ------------------------------ 判定与记分 ------------------------------ */
  function showHint(text, tone) {
    hintEl.textContent = text;
    hintEl.style.color = tone || '';
    hintEl.classList.remove('is-show');
    /* 强制重排以重启动画 */
    void hintEl.offsetWidth;
    hintEl.classList.add('is-show');
    window.clearTimeout(hintTimer);
    hintTimer = window.setTimeout(function () {
      hintEl.classList.remove('is-show');
    }, 520);
  }

  function accuracy() {
    if (!judgedCount) return totalNotes ? 100 : 100;
    return Math.max(0, Math.min(100, (accSum / judgedCount) * 100));
  }

  function paintStats() {
    scoreEl.textContent = FP.fmt(score);
    comboEl.textContent = String(combo);
    accEl.textContent = accuracy().toFixed(1) + '%';
  }

  function bestKey() {
    return SLUG + ':' + difficulty;
  }

  function paintBest() {
    var value = FP.store.get('best:' + bestKey(), null);
    bestEl.textContent = typeof value === 'number' && isFinite(value) ? FP.fmt(value) : '—';
  }

  function applyGrade(note, grade) {
    note.judged = true;
    note.grade = grade;
    judgedCount += 1;

    var weight = grade === 'perfect' ? 1 : grade === 'good' ? 0.7 : grade === 'bad' ? 0.3 : 0;
    accSum += weight;

    if (grade === 'perfect' || grade === 'good') {
      combo += 1;
      if (combo > maxCombo) maxCombo = combo;
    } else {
      combo = 0;
    }

    score += grade === 'perfect' ? 1000 : grade === 'good' ? 660 : grade === 'bad' ? 280 : 0;

    if (grade === 'miss') FP.sfx.tick();
    else if (grade === 'perfect') FP.sfx.eat();
    else FP.sfx.move();

    paintStats();
  }

  function hitNote(note, ms) {
    if (note.judged) return;
    var dt = Math.abs(ms - note.t);
    var grade = dt <= WINDOWS.perfect ? 'perfect' : dt <= WINDOWS.good ? 'good' : 'bad';
    lineFlash[note.line] = 1;
    showHint(
      grade === 'perfect' ? 'PERFECT' : grade === 'good' ? 'GOOD' : 'BAD',
      grade === 'perfect' ? FP.cssVar('--tone-3') : grade === 'good' ? FP.cssVar('--tone-2') : FP.cssVar('--danger')
    );

    if (note.type === 'hold') {
      /* 长条：按下时先记分，按住到末尾才算完整；中途松手不额外扣分 */
      note.judged = true;
      note.holding = true;
      note.headGrade = grade;
      applyGrade(note, grade);
      return;
    }

    applyGrade(note, grade);
  }

  /* 长条按到末尾：给一点连击奖励，鼓励打完整 */
  function completeHold(note) {
    if (!note.holding) return;
    note.holding = false;
    note.completed = true;
    if (note.headGrade === 'perfect' || note.headGrade === 'good') {
      score += 220;
      combo += 1;
      if (combo > maxCombo) maxCombo = combo;
      paintStats();
      FP.sfx.eat();
    }
  }

  /* 中途松手：仅结束长条，不中断连击 */
  function releaseHold(note) {
    note.holding = false;
  }

  function updateNotes(ms) {
    for (var i = 0; i < notes.length; i++) {
      var note = notes[i];

      if (note.type === 'hold' && note.holding) {
        var laneHeld = keyDown[note.lane] || pointerHold[note.lane];
        if (ms >= note.t + note.dur) {
          completeHold(note);
        } else if (!laneHeld) {
          releaseHold(note);
        }
        continue;
      }

      if (note.judged) continue;
      if (ms > note.t + WINDOWS.bad) {
        note.judged = true;
        applyGrade(note, 'miss');
        showHint('MISS', FP.cssVar('--ink-3'));
      }
    }

    for (var l = 0; l < 3; l++) {
      if (lineFlash[l] > 0) lineFlash[l] = Math.max(0, lineFlash[l] - 0.06);
    }
  }

  function findCandidate(lane, ms) {
    var best = null;
    var bestDt = Infinity;
    for (var i = 0; i < notes.length; i++) {
      var note = notes[i];
      if (note.judged) continue;
      if (note.lane !== lane) continue;
      var dt = Math.abs(ms - note.t);
      if (dt > WINDOWS.bad) continue;
      if (dt < bestDt) {
        bestDt = dt;
        best = note;
      }
    }
    return best;
  }

  function pressLane(lane) {
    if (state !== 'playing') return;
    var ms = clockMs();
    var note = findCandidate(lane, ms);
    if (note) hitNote(note, ms);
  }

  /* ------------------------------ 主循环 ------------------------------ */
  function frame() {
    if (state !== 'playing') return;
    var ms = clockMs();
    updateNotes(ms);
    draw(ms);

    if (ms > SONG_MS + TAIL_MS) {
      finish();
      return;
    }
    rafId = window.requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  /* ------------------------------ 流程 ------------------------------ */
  function startRun() {
    stopSong();
    stopLoop();

    if (ensureAudio()) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      audio.master.gain.value = FP.isMuted() ? 0 : 1;
      fallbackT0 = 0;
    } else {
      fallbackT0 = performance.now();
    }

    notes = buildChart(difficulty);
    totalNotes = notes.length;
    score = 0;
    combo = 0;
    maxCombo = 0;
    accSum = 0;
    judgedCount = 0;
    lineFlash = [0, 0, 0];
    keyDown = {};
    pointerHold = {};
    overlay.hidden = true;

    state = 'playing';
    if (audio.ready) scheduleSong();
    else fallbackT0 = performance.now() - 0;

    paintStats();
    paintBest();
    resize();
    FP.announce(T('rhythm.annStart'));
    rafId = window.requestAnimationFrame(frame);
  }

  function pauseRun() {
    if (state !== 'playing') return;
    state = 'paused';
    stopLoop();
    if (audio.ready && audio.ctx) audio.ctx.suspend();
    else fallbackPausedAt = fallbackNow();
    showOverlay('paused');
    pauseBtn.textContent = T('btn.resume');
    FP.announce(T('rhythm.annPaused'));
  }

  function resumeRun() {
    if (state !== 'paused') return;
    if (audio.ready && audio.ctx) audio.ctx.resume();
    else fallbackT0 = performance.now() - fallbackPausedAt;
    state = 'playing';
    overlay.hidden = true;
    pauseBtn.textContent = T('btn.pause');
    FP.announce(T('rhythm.annResumed'));
    rafId = window.requestAnimationFrame(frame);
  }

  function rankFor(acc) {
    if (acc >= 96) return 'S';
    if (acc >= 90) return 'A';
    if (acc >= 80) return 'B';
    if (acc >= 65) return 'C';
    return 'D';
  }

  function finish() {
    stopLoop();
    stopSong();
    state = 'done';

    var acc = accuracy();
    var rank = rankFor(acc);
    var prev = FP.store.get('best:' + bestKey(), null);
    var isBest = typeof prev !== 'number' || score > prev;
    if (isBest) FP.store.set('best:' + bestKey(), score);

    overlayKicker.textContent = T('rhythm.doneKicker');
    overlayTitle.textContent = T('rhythm.doneTitle', { rank: rank });
    overlayText.innerHTML =
      T('rhythm.doneText', {
        score: FP.fmt(score),
        acc: acc.toFixed(1) + '%',
        combo: maxCombo
      }) + (isBest ? ' ' + T('rhythm.newBest') : '');
    overlayBtn.textContent = T('rhythm.againBtn');
    overlayBtn.dataset.act = 'start';
    overlay.hidden = false;

    pauseBtn.textContent = T('btn.pause');
    paintBest();
    paintStats();
    if (isBest) FP.sfx.win();
    else FP.sfx.clear();
    FP.announce(T('rhythm.annDone', { score: FP.fmt(score), acc: acc.toFixed(1) + '%' }));
  }

  function showOverlay(kind) {
    overlay.hidden = false;
    if (kind === 'ready') {
      overlayKicker.textContent = T('rhythm.readyKicker');
      overlayTitle.textContent = T('rhythm.readyTitle');
      overlayText.textContent = T('rhythm.readyText');
      overlayBtn.textContent = T('rhythm.startBtn');
      overlayBtn.dataset.act = 'start';
    } else if (kind === 'paused') {
      overlayKicker.textContent = T('rhythm.pausedKicker');
      overlayTitle.textContent = T('rhythm.pausedTitle');
      overlayText.textContent = T('rhythm.pausedText', { score: FP.fmt(score), combo: combo });
      overlayBtn.textContent = T('rhythm.resumeBtn');
      overlayBtn.dataset.act = 'resume';
    }
  }

  /* ------------------------------ 输入 ------------------------------ */
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    var key = e.key.toLowerCase();

    if (key === ' ' || key === 'spacebar') {
      if (tag === 'BUTTON') return;
      e.preventDefault();
      if (state === 'playing') pauseRun();
      else if (state === 'paused') resumeRun();
      else if (state === 'ready') startRun();
      return;
    }
    if (key === 'r') {
      e.preventDefault();
      startRun();
      FP.announce(T('rhythm.annRestart'));
      return;
    }
    if (key === 'escape' && state === 'playing') {
      e.preventDefault();
      pauseRun();
      return;
    }
    if (key === 'enter' && state !== 'playing') return;

    var lane = LANE_KEYS[key];
    if (lane === undefined) return;
    e.preventDefault();
    if (e.repeat) return;
    keyDown[lane] = true;
    pressLane(lane);
  });

  document.addEventListener('keyup', function (e) {
    var key = e.key.toLowerCase();
    var lane = LANE_KEYS[key];
    if (lane === undefined) return;
    keyDown[lane] = false;
  });

  /* 点按画布：命中最近的可见音符，不惩罚误触 */
  canvas.addEventListener('pointerdown', function (e) {
    if (state !== 'playing') return;
    var ms = clockMs();
    var rect = canvas.getBoundingClientRect();
    var px = e.clientX - rect.left;
    var py = e.clientY - rect.top;
    var pxPerMs = BASE_PX_PER_MS * speed;

    var best = null;
    var bestDist = Infinity;
    var bestG = null;

    notes.forEach(function (note) {
      if (note.judged) return;
      if (Math.abs(note.t - ms) > WINDOWS.bad) return;
      var st = lineState(song.lines[note.line], ms);
      var g = geometry(st);
      var dist = (note.t - ms) * pxPerMs;
      var pos = noteScreen(note, g, dist);
      var d = Math.hypot(pos.x - px, pos.y - py);
      if (d < bestDist) {
        bestDist = d;
        best = note;
        bestG = g;
      }
    });

    if (best && bestDist < Math.max(56, laneWidth(bestG) * 1.1)) {
      hitNote(best, ms);
      pointerHold[best.lane] = true;
      var release = function () {
        pointerHold[best.lane] = false;
        canvas.removeEventListener('pointerup', release);
        canvas.removeEventListener('pointercancel', release);
      };
      canvas.addEventListener('pointerup', release);
      canvas.addEventListener('pointercancel', release);
    }
    e.preventDefault();
  });

  overlayBtn.addEventListener('click', function () {
    var act = overlayBtn.dataset.act;
    if (act === 'resume') resumeRun();
    else startRun();
    overlayBtn.blur();
  });

  pauseBtn.addEventListener('click', function () {
    if (state === 'playing') pauseRun();
    else if (state === 'paused') resumeRun();
    pauseBtn.blur();
  });

  restartBtn.addEventListener('click', function () {
    startRun();
    FP.announce(T('rhythm.annRestart'));
    restartBtn.blur();
  });

  chartButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var next = btn.getAttribute('data-chart');
      if (next === difficulty) return;
      difficulty = next;
      chartButtons.forEach(function (o) {
        o.setAttribute('aria-pressed', o.getAttribute('data-chart') === difficulty ? 'true' : 'false');
      });
      paintBest();
      if (state === 'playing' || state === 'paused') startRun();
      btn.blur();
    });
  });

  speedButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      speed = parseFloat(btn.getAttribute('data-speed')) || 1;
      speedButtons.forEach(function (o) {
        o.setAttribute('aria-pressed', parseFloat(o.getAttribute('data-speed')) === speed ? 'true' : 'false');
      });
      btn.blur();
      if (state === 'ready') draw(-LEAD_IN);
    });
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'playing') pauseRun();
  });

  window.addEventListener('resize', resize);
  window.addEventListener('frontplay:themechange', function () {
    refreshColors();
    if (state === 'ready') draw(-LEAD_IN);
  });
  window.addEventListener('frontplay:langchange', function () {
    if (state === 'ready') showOverlay('ready');
    else if (state === 'paused') showOverlay('paused');
    else if (state === 'done') {
      var acc = accuracy();
      overlayKicker.textContent = T('rhythm.doneKicker');
      overlayTitle.textContent = T('rhythm.doneTitle', { rank: rankFor(acc) });
      overlayText.innerHTML = T('rhythm.doneText', {
        score: FP.fmt(score),
        acc: acc.toFixed(1) + '%',
        combo: maxCombo
      });
      overlayBtn.textContent = T('rhythm.againBtn');
    }
    pauseBtn.textContent = state === 'paused' ? T('btn.resume') : T('btn.pause');
  });

  /* ------------------------------ 静音跟随 ------------------------------ */
  var lastMuted = FP.isMuted();
  window.setInterval(function () {
    var muted = FP.isMuted();
    if (muted === lastMuted) return;
    lastMuted = muted;
    if (audio.master) audio.master.gain.value = muted ? 0 : 1;
  }, 400);

  /* ------------------------------ 启动 ------------------------------ */
  song = buildSong();
  refreshColors();
  notes = buildChart(difficulty);
  totalNotes = notes.length;
  resize();
  paintStats();
  paintBest();
  showOverlay('ready');
  draw(-LEAD_IN);
})();

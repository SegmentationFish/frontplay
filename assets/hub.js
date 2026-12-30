/* ==========================================================================
   FrontPlay 合集主页逻辑
   运行时读取 games/manifest.json，动态渲染、筛选、排序游戏卡片；支持中英双语
   ========================================================================== */
(function () {
  'use strict';

  var FP = window.FrontPlay;
  var MANIFEST_URL = 'games/manifest.json';

  FP.i18n.register({
    zh: {
      'hub.pageTitle': 'FrontPlay · 浏览器小游戏合集',
      'hub.skip': '跳到游戏列表',
      'hub.addGame': '新增游戏',
      'hub.title': '浏览器小游戏合集',
      'hub.lead': '无需安装，离线可玩。',
      'hub.statGames': '游戏',
      'hub.statCats': '分类',
      'hub.statUpdated': '最近更新',
      'hub.listTitle': '游戏列表',
      'hub.search': '搜索',
      'hub.searchPlaceholder': '名称或标签',
      'hub.sort': '排序',
      'hub.sortNewest': '最近更新',
      'hub.sortName': '按名称',
      'hub.all': '全部',
      'hub.countAll': '共 {n} 款',
      'hub.countFiltered': '{shown} / {total} 款',
      'hub.cardGo': '开始',
      'hub.emptyTitle': '没有匹配的游戏',
      'hub.emptyText': '换个关键词，或清除当前筛选。',
      'hub.clear': '清除筛选',
      'hub.errorTitle': '无法读取游戏清单',
      'hub.errorText': '请通过 HTTP 服务访问本页面，例如 <code>python -m http.server 8080</code>。',
      'hub.retry': '重试',
      'hub.footTitle': '新增游戏',
      'hub.footStep1': '在 <code>games/</code> 下新建文件夹，放入 <code>index.html</code> 与 <code>meta.json</code>。',
      'hub.footStep2': '运行 <code>npm run manifest</code>，提交并推送。',
      'hub.footMeta': '游戏清单由 <code>games/manifest.json</code> 动态读取，主页无需改动。'
    },
    en: {
      'hub.pageTitle': 'FrontPlay · Browser Mini Games',
      'hub.skip': 'Skip to games',
      'hub.addGame': 'Add a game',
      'hub.title': 'Browser mini games',
      'hub.lead': 'No install. Plays offline.',
      'hub.statGames': 'Games',
      'hub.statCats': 'Categories',
      'hub.statUpdated': 'Updated',
      'hub.listTitle': 'Games',
      'hub.search': 'Search',
      'hub.searchPlaceholder': 'Name or tag',
      'hub.sort': 'Sort',
      'hub.sortNewest': 'Recently added',
      'hub.sortName': 'Name',
      'hub.all': 'All',
      'hub.countAll': '{n} games',
      'hub.countFiltered': '{shown} of {total}',
      'hub.cardGo': 'Play',
      'hub.emptyTitle': 'No matching games',
      'hub.emptyText': 'Try another keyword or clear the filters.',
      'hub.clear': 'Clear filters',
      'hub.errorTitle': 'Cannot load the game list',
      'hub.errorText': 'Serve this page over HTTP, e.g. <code>python -m http.server 8080</code>.',
      'hub.retry': 'Retry',
      'hub.footTitle': 'Add a game',
      'hub.footStep1': 'Create a folder under <code>games/</code> with <code>index.html</code> and <code>meta.json</code>.',
      'hub.footStep2': 'Run <code>npm run manifest</code>, commit and push.',
      'hub.footMeta': 'The hub reads <code>games/manifest.json</code> at runtime; nothing here needs editing.'
    }
  });

  function T(key, vars) {
    return FP.i18n.t(key, vars);
  }

  function isEn() {
    return FP.i18n.lang() === 'en';
  }

  /* 卡片缩略图（按 meta.icon 取用），颜色全部引用设计令牌 */
  var ART = {
    snake:
      '<svg viewBox="0 0 140 86" aria-hidden="true">' +
      '<rect x="14" y="10" width="112" height="66" rx="10" fill="none" stroke="var(--board-line)" stroke-width="2"/>' +
      '<circle cx="38" cy="25" r="5" fill="var(--accent)"/>' +
      '<path d="M28 60h20V40h24v20h24V28h20" fill="none" stroke="var(--tone-3)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="114" cy="28" r="8" fill="var(--tone-3)"/>' +
      '<circle cx="116" cy="25" r="2" fill="var(--tone-ink)"/>' +
      '</svg>',
    'snake-hd':
      '<svg viewBox="0 0 140 86" aria-hidden="true">' +
      '<g stroke="var(--board-line)" stroke-width="1"><path d="M0 22h140M0 44h140M0 66h140M28 0v86M56 0v86M84 0v86M112 0v86"/></g>' +
      '<path d="M22 62h26V38h26v24h26V22" fill="none" stroke="var(--tone-3)" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="112" cy="22" r="8" fill="var(--tone-3)"/>' +
      '<circle cx="114" cy="19" r="2" fill="var(--tone-ink)"/>' +
      '<circle cx="36" cy="20" r="6" fill="var(--tone-4)"/>' +
      '<circle cx="122" cy="64" r="6" fill="var(--tone-2)"/>' +
      '<circle cx="70" cy="70" r="4" fill="var(--tone-5)"/>' +
      '</svg>',
    tetris:
      '<svg viewBox="0 0 140 86" aria-hidden="true">' +
      '<g fill="var(--tone-1)"><rect x="34" y="10" width="13" height="13" rx="3"/><rect x="50" y="10" width="13" height="13" rx="3"/><rect x="66" y="10" width="13" height="13" rx="3"/><rect x="50" y="26" width="13" height="13" rx="3"/></g>' +
      '<g fill="var(--tone-2)"><rect x="34" y="42" width="13" height="13" rx="3"/><rect x="34" y="58" width="13" height="13" rx="3"/><rect x="50" y="58" width="13" height="13" rx="3"/><rect x="66" y="58" width="13" height="13" rx="3"/></g>' +
      '<g fill="var(--tone-4)"><rect x="82" y="10" width="13" height="13" rx="3"/><rect x="98" y="10" width="13" height="13" rx="3"/><rect x="82" y="26" width="13" height="13" rx="3"/><rect x="98" y="26" width="13" height="13" rx="3"/></g>' +
      '</svg>',
    'water-sort':
      '<svg viewBox="0 0 140 86" aria-hidden="true">' +
      '<g fill="none" stroke="var(--board-ink)" stroke-opacity=".32" stroke-width="2">' +
      '<rect x="30" y="10" width="22" height="64" rx="10"/><rect x="59" y="10" width="22" height="64" rx="10"/><rect x="88" y="10" width="22" height="64" rx="10"/></g>' +
      '<rect x="34" y="52" width="14" height="18" rx="6" fill="var(--tone-1)"/>' +
      '<rect x="34" y="40" width="14" height="12" fill="var(--tone-2)"/>' +
      '<rect x="34" y="28" width="14" height="12" fill="var(--tone-1)"/>' +
      '<rect x="63" y="52" width="14" height="18" rx="6" fill="var(--tone-2)"/>' +
      '<rect x="63" y="40" width="14" height="12" fill="var(--tone-2)"/>' +
      '<rect x="63" y="28" width="14" height="12" fill="var(--tone-2)"/>' +
      '<rect x="92" y="52" width="14" height="18" rx="6" fill="var(--tone-1)"/>' +
      '</svg>',
    '2048':
      '<svg viewBox="0 0 140 86" aria-hidden="true">' +
      '<g fill="var(--board-line)"><rect x="34" y="8" width="16" height="16" rx="4"/><rect x="53" y="8" width="16" height="16" rx="4"/><rect x="72" y="8" width="16" height="16" rx="4"/><rect x="91" y="8" width="16" height="16" rx="4"/><rect x="34" y="27" width="16" height="16" rx="4"/><rect x="53" y="27" width="16" height="16" rx="4"/><rect x="72" y="27" width="16" height="16" rx="4"/><rect x="91" y="27" width="16" height="16" rx="4"/><rect x="34" y="46" width="16" height="16" rx="4"/><rect x="53" y="46" width="16" height="16" rx="4"/><rect x="72" y="46" width="16" height="16" rx="4"/><rect x="91" y="46" width="16" height="16" rx="4"/><rect x="34" y="65" width="16" height="16" rx="4"/><rect x="53" y="65" width="16" height="16" rx="4"/><rect x="72" y="65" width="16" height="16" rx="4"/><rect x="91" y="65" width="16" height="16" rx="4"/></g>' +
      '<rect x="53" y="8" width="16" height="16" rx="4" fill="var(--tone-4)"/>' +
      '<rect x="72" y="27" width="16" height="16" rx="4" fill="var(--tone-1)"/>' +
      '<rect x="91" y="27" width="16" height="16" rx="4" fill="var(--tone-2)"/>' +
      '<rect x="53" y="46" width="16" height="16" rx="4" fill="var(--tone-3)"/>' +
      '<rect x="34" y="46" width="16" height="16" rx="4" fill="var(--tone-4)"/>' +
      '<rect x="72" y="65" width="16" height="16" rx="4" fill="var(--tone-5)"/>' +
      '<rect x="91" y="65" width="16" height="16" rx="4" fill="var(--tone-1)"/>' +
      '</svg>',
    breakout:
      '<svg viewBox="0 0 140 86" aria-hidden="true">' +
      '<g fill="var(--tone-1)"><rect x="20" y="12" width="15" height="7" rx="2"/><rect x="38" y="12" width="15" height="7" rx="2"/><rect x="56" y="12" width="15" height="7" rx="2"/><rect x="74" y="12" width="15" height="7" rx="2"/><rect x="92" y="12" width="15" height="7" rx="2"/><rect x="110" y="12" width="15" height="7" rx="2"/></g>' +
      '<g fill="var(--tone-4)"><rect x="20" y="23" width="15" height="7" rx="2"/><rect x="38" y="23" width="15" height="7" rx="2"/><rect x="56" y="23" width="15" height="7" rx="2"/><rect x="74" y="23" width="15" height="7" rx="2"/><rect x="92" y="23" width="15" height="7" rx="2"/><rect x="110" y="23" width="15" height="7" rx="2"/></g>' +
      '<g fill="var(--tone-2)"><rect x="20" y="34" width="15" height="7" rx="2"/><rect x="38" y="34" width="15" height="7" rx="2"/><rect x="56" y="34" width="15" height="7" rx="2"/><rect x="74" y="34" width="15" height="7" rx="2"/><rect x="92" y="34" width="15" height="7" rx="2"/><rect x="110" y="34" width="15" height="7" rx="2"/></g>' +
      '<circle cx="98" cy="58" r="5" fill="var(--accent)"/>' +
      '<rect x="56" y="72" width="28" height="6" rx="3" fill="var(--board-ink)"/>' +
      '</svg>',
    minesweeper:
      '<svg viewBox="0 0 140 86" aria-hidden="true">' +
      '<g fill="var(--board-line)"><rect x="40" y="10" width="18" height="18" rx="4"/><rect x="61" y="10" width="18" height="18" rx="4"/><rect x="82" y="10" width="18" height="18" rx="4"/><rect x="40" y="31" width="18" height="18" rx="4"/><rect x="82" y="31" width="18" height="18" rx="4"/><rect x="40" y="52" width="18" height="18" rx="4"/><rect x="61" y="52" width="18" height="18" rx="4"/><rect x="82" y="52" width="18" height="18" rx="4"/></g>' +
      '<rect x="61" y="31" width="18" height="18" rx="4" fill="var(--surface)"/>' +
      '<text x="70" y="45" text-anchor="middle" font-family="ui-monospace, Consolas, monospace" font-size="14" font-weight="700" fill="var(--tone-1)">3</text>' +
      '<rect x="82" y="10" width="18" height="18" rx="4" fill="var(--accent)"/>' +
      '<path d="M91 14v9" stroke="var(--on-accent)" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M91 14l5 2.5-5 2.5z" fill="var(--on-accent)"/>' +
      '</svg>',
    jump:
      '<svg viewBox="0 0 140 86" aria-hidden="true">' +
      '<polygon points="24,62 50,49 76,62 50,75" fill="var(--tone-3)"/>' +
      '<polygon points="24,62 50,75 50,85 24,72" fill="var(--tone-3)" opacity=".72"/>' +
      '<polygon points="76,62 50,75 50,85 76,72" fill="var(--tone-3)" opacity=".5"/>' +
      '<polygon points="68,36 96,22 124,36 96,50" fill="var(--tone-1)"/>' +
      '<polygon points="68,36 96,50 96,60 68,46" fill="var(--tone-1)" opacity=".72"/>' +
      '<polygon points="124,36 96,50 96,60 124,46" fill="var(--tone-1)" opacity=".5"/>' +
      '<rect x="45" y="43" width="10" height="17" rx="5" fill="var(--accent)"/>' +
      '<circle cx="50" cy="40" r="6" fill="var(--accent)"/>' +
      '</svg>',
    dots:
      '<svg viewBox="0 0 140 86" aria-hidden="true">' +
      '<rect x="70" y="20" width="30" height="23" fill="var(--tone-1)" opacity=".3"/>' +
      '<rect x="40" y="43" width="30" height="23" fill="var(--tone-4)" opacity=".3"/>' +
      '<g stroke="var(--board-ink)" stroke-opacity=".45" stroke-width="3" stroke-linecap="round">' +
      '<path d="M40 20h30M70 20h30M40 43h30M40 66h30M70 66h30"/>' +
      '<path d="M40 20v23M70 20v23M100 20v23M40 43v23M100 43v23"/>' +
      '</g>' +
      '<g fill="var(--accent)">' +
      '<circle cx="40" cy="20" r="4.5"/><circle cx="70" cy="20" r="4.5"/><circle cx="100" cy="20" r="4.5"/>' +
      '<circle cx="40" cy="43" r="4.5"/><circle cx="70" cy="43" r="4.5"/><circle cx="100" cy="43" r="4.5"/>' +
      '<circle cx="40" cy="66" r="4.5"/><circle cx="70" cy="66" r="4.5"/><circle cx="100" cy="66" r="4.5"/>' +
      '</g>' +
      '</svg>',
    memory:
      '<svg viewBox="0 0 140 86" aria-hidden="true">' +
      '<rect x="24" y="17" width="30" height="52" rx="6" fill="var(--board-line)"/>' +
      '<path d="M29 62 49 24M37 66 57 28" stroke="var(--surface)" stroke-width="2" stroke-opacity=".6"/>' +
      '<rect x="60" y="17" width="30" height="52" rx="6" fill="var(--surface)" stroke="var(--board-ink)" stroke-opacity=".28" stroke-width="2"/>' +
      '<circle cx="75" cy="43" r="7" fill="var(--tone-1)"/>' +
      '<rect x="96" y="17" width="30" height="52" rx="6" fill="var(--surface)" stroke="var(--board-ink)" stroke-opacity=".28" stroke-width="2"/>' +
      '<circle cx="111" cy="43" r="7" fill="var(--tone-1)"/>' +
      '</svg>',
    phi:
      '<svg viewBox="0 0 140 86" aria-hidden="true">' +
      '<path d="M24 70h92" stroke="var(--board-line)" stroke-width="3" stroke-linecap="round"/>' +
      '<g stroke="var(--tone-1)" stroke-width="3" stroke-linecap="round"><path d="M48 63V45M48 49l-8 8M48 49l8 8M48 63l-7 10M48 63l7 10"/><path d="M72 63V45M72 49l-8 8M72 49l8 8M72 63l-7 10M72 63l7 10"/><path d="M96 63V45M96 49l-8 8M96 49l8 8M96 63l-7 10M96 63l7 10"/></g>' +
      '<g fill="var(--tone-1)"><circle cx="48" cy="38" r="6"/><circle cx="72" cy="38" r="6"/><circle cx="96" cy="38" r="6"/></g>' +
      '<rect x="20" y="16" width="28" height="16" rx="5" fill="var(--surface)" stroke="var(--accent)"/><text x="34" y="28" fill="var(--accent)" font-size="11" font-family="monospace" text-anchor="middle">×2</text>' +
      '<rect x="92" y="16" width="28" height="16" rx="5" fill="var(--surface)" stroke="var(--accent)"/><text x="106" y="28" fill="var(--accent)" font-size="11" font-family="monospace" text-anchor="middle">+12</text>' +
      '</svg>',
    rhythm:
      '<svg viewBox="0 0 140 86" aria-hidden="true">' +
      '<g stroke="var(--board-line)" stroke-width="1.5">' +
      '<path d="M40 0v86M64 0v86M88 0v86M112 0v86"/>' +
      '</g>' +
      '<rect x="34" y="12" width="12" height="18" rx="4" fill="var(--tone-1)"/>' +
      '<rect x="58" y="32" width="12" height="18" rx="4" fill="var(--tone-2)"/>' +
      '<rect x="82" y="20" width="12" height="18" rx="4" fill="var(--tone-3)"/>' +
      '<rect x="106" y="36" width="12" height="18" rx="4" fill="var(--tone-4)"/>' +
      '<rect x="26" y="62" width="92" height="3" rx="1.5" fill="var(--accent)"/>' +
      '<circle cx="64" cy="63.5" r="8" fill="none" stroke="var(--accent)" stroke-width="2" stroke-opacity=".5"/>' +
      '</svg>'
  };

  var FALLBACK_ART =
    '<svg viewBox="0 0 140 86" aria-hidden="true">' +
    '<rect x="52" y="20" width="16" height="16" rx="4" fill="var(--tone-1)"/>' +
    '<rect x="72" y="20" width="16" height="16" rx="4" fill="var(--tone-2)"/>' +
    '<rect x="52" y="40" width="16" height="16" rx="4" fill="var(--tone-3)"/>' +
    '<rect x="72" y="40" width="16" height="16" rx="4" fill="var(--tone-4)"/>' +
    '</svg>';

  var ARROW_ICON =
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  var state = {
    games: [],
    q: '',
    cat: '',
    sort: 'newest',
    status: 'loading'
  };

  var els = {};
  var searchTimer = null;

  /* ------------------------------ 工具 ------------------------------ */
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function formatNumber(value) {
    return Number(value || 0).toLocaleString('en-US');
  }

  function pick(game, field) {
    if (isEn()) return game[field + 'En'] || game[field];
    return game[field];
  }

  function normalize(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (!raw.title || !raw.slug) return null;
    return {
      slug: String(raw.slug),
      title: String(raw.title),
      titleEn: raw.titleEn ? String(raw.titleEn) : String(raw.title),
      tagline: raw.tagline ? String(raw.tagline) : '',
      taglineEn: raw.taglineEn ? String(raw.taglineEn) : raw.tagline ? String(raw.tagline) : '',
      category: raw.category ? String(raw.category) : '其他',
      categoryEn: raw.categoryEn ? String(raw.categoryEn) : raw.category ? String(raw.category) : 'Other',
      difficulty: raw.difficulty ? String(raw.difficulty) : '',
      difficultyEn: raw.difficultyEn ? String(raw.difficultyEn) : raw.difficulty ? String(raw.difficulty) : '',
      tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
      tagsEn: Array.isArray(raw.tagsEn) ? raw.tagsEn.map(String) : [],
      icon: raw.icon ? String(raw.icon) : '',
      added: raw.added ? String(raw.added) : '',
      path: raw.path ? String(raw.path) : 'games/' + String(raw.slug) + '/',
      best: raw.best && typeof raw.best === 'object' ? raw.best : null
    };
  }

  function categories() {
    var seen = [];
    state.games.forEach(function (game) {
      if (seen.indexOf(game.category) === -1) seen.push(game.category);
    });
    return seen;
  }

  function categoryLabel(cat) {
    for (var i = 0; i < state.games.length; i++) {
      if (state.games[i].category === cat) return pick(state.games[i], 'category');
    }
    return cat;
  }

  function filtered() {
    var query = state.q.trim().toLowerCase();
    var list = state.games.filter(function (game) {
      if (state.cat && game.category !== state.cat) return false;
      if (!query) return true;
      var haystack = [
        game.title,
        game.titleEn,
        game.tagline,
        game.taglineEn,
        game.category,
        game.categoryEn,
        game.tags.join(' '),
        game.tagsEn.join(' ')
      ]
        .join(' ')
        .toLowerCase();
      return haystack.indexOf(query) !== -1;
    });
    list.sort(function (a, b) {
      if (state.sort === 'name') {
        var an = pick(a, 'title');
        var bn = pick(b, 'title');
        return an.localeCompare(bn, isEn() ? 'en' : 'zh-Hans-CN');
      }
      return (b.added || '').localeCompare(a.added || '') || pick(a, 'title').localeCompare(pick(b, 'title'), 'zh-Hans-CN');
    });
    return list;
  }

  /* ------------------------------ 渲染 ------------------------------ */
  function renderSkeletons() {
    var html = '';
    for (var i = 0; i < 6; i++) {
      html +=
        '<div class="card is-skeleton" aria-hidden="true">' +
        '<div class="sk sk-art"></div>' +
        '<div class="sk-body">' +
        '<div class="sk sk-line is-short"></div>' +
        '<div class="sk sk-line is-title"></div>' +
        '<div class="sk sk-line is-wide"></div>' +
        '</div></div>';
    }
    els.grid.innerHTML = html;
    els.grid.setAttribute('aria-busy', 'true');
  }

  function bestLabel(game) {
    if (!game.best) return '';
    var api = window.FrontPlay;
    var value = api && api.best ? api.best.get(game.slug, null) : null;
    if (typeof value !== 'number' || !isFinite(value)) return '';
    var en = isEn();
    var prefix = en ? game.best.prefixEn || game.best.prefix : game.best.prefix || '';
    var unit = en ? game.best.unitEn || game.best.unit : game.best.unit || '';
    var text = game.best.mode === 'low' ? String(value) : formatNumber(value);
    return (prefix ? prefix + ' ' : '') + text + (unit ? ' ' + unit : '');
  }

  function cardHtml(game) {
    var art = ART[game.icon] || FALLBACK_ART;
    var best = bestLabel(game);
    return (
      '<a class="card" href="' + esc(game.path) + '">' +
      '<div class="card-art" aria-hidden="true">' + art + '</div>' +
      '<div class="card-body">' +
      '<div class="card-top">' +
      '<span class="tag tag-accent">' + esc(pick(game, 'category')) + '</span>' +
      (best ? '<span class="card-best">' + esc(best) + '</span>' : '') +
      '</div>' +
      '<h3 class="card-title">' + esc(pick(game, 'title')) + '</h3>' +
      (pick(game, 'tagline') ? '<p class="card-desc">' + esc(pick(game, 'tagline')) + '</p>' : '') +
      '<div class="card-foot">' +
      '<span>' + esc(pick(game, 'difficulty') || '') + '</span>' +
      '<span class="card-go">' + esc(T('hub.cardGo')) + ARROW_ICON + '</span>' +
      '</div>' +
      '</div></a>'
    );
  }

  function renderFilters() {
    var cats = categories();
    var total = state.games.length;
    var html =
      '<button class="chip" type="button" data-cat="" aria-pressed="' + (state.cat === '' ? 'true' : 'false') + '">' +
      esc(T('hub.all')) + '<span class="chip-count">' + total + '</span></button>';
    cats.forEach(function (cat) {
      var count = state.games.filter(function (game) {
        return game.category === cat;
      }).length;
      html +=
        '<button class="chip" type="button" data-cat="' + esc(cat) + '" aria-pressed="' +
        (state.cat === cat ? 'true' : 'false') + '">' +
        esc(categoryLabel(cat)) + '<span class="chip-count">' + count + '</span></button>';
    });
    els.filters.innerHTML = html;
  }

  function renderStats() {
    var cats = categories();
    els.statGames.textContent = String(state.games.length);
    els.statCats.textContent = String(cats.length);
    var latest = state.games.reduce(function (acc, game) {
      return (game.added || '') > acc ? game.added : acc;
    }, '');
    els.statUpdated.textContent = latest ? latest.slice(0, 7).replace('-', '.') : '—';
  }

  function showState(kind) {
    if (!kind) {
      els.state.hidden = true;
      return;
    }
    els.state.hidden = false;
    if (kind === 'empty') {
      els.stateTitle.textContent = T('hub.emptyTitle');
      els.stateText.textContent = T('hub.emptyText');
      els.stateAction.hidden = false;
      els.stateAction.textContent = T('hub.clear');
      els.stateAction.dataset.stateAction = 'clear';
    } else {
      els.stateTitle.textContent = T('hub.errorTitle');
      els.stateText.innerHTML = T('hub.errorText');
      els.stateAction.hidden = false;
      els.stateAction.textContent = T('hub.retry');
      els.stateAction.dataset.stateAction = 'retry';
    }
  }

  function render() {
    if (state.status !== 'ready') return;
    var list = filtered();
    var total = state.games.length;

    els.resultCount.textContent =
      list.length === total
        ? T('hub.countAll', { n: total })
        : T('hub.countFiltered', { shown: list.length, total: total });

    if (!list.length) {
      els.grid.innerHTML = '';
      els.grid.setAttribute('aria-busy', 'false');
      showState('empty');
      return;
    }

    showState(null);
    els.grid.innerHTML = list.map(cardHtml).join('');
    els.grid.setAttribute('aria-busy', 'false');
  }

  function renderAll() {
    renderStats();
    renderFilters();
    render();
  }

  /* ------------------------------ 状态与 URL ------------------------------ */
  function readUrl() {
    var params = new URLSearchParams(window.location.search);
    state.q = (params.get('q') || '').trim();
    state.cat = params.get('cat') || '';
    state.sort = params.get('sort') === 'name' ? 'name' : 'newest';
  }

  function writeUrl() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.cat) params.set('cat', state.cat);
    if (state.sort !== 'newest') params.set('sort', state.sort);
    var qs = params.toString();
    var url = window.location.pathname + (qs ? '?' + qs : '') + window.location.hash;
    window.history.replaceState(null, '', url);
  }

  /* ------------------------------ 数据加载 ------------------------------ */
  function load() {
    state.status = 'loading';
    renderSkeletons();
    showState(null);
    els.resultCount.textContent = '';

    fetch(MANIFEST_URL, { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        var rawList = Array.isArray(data) ? data : data && Array.isArray(data.games) ? data.games : null;
        if (!rawList) throw new Error('清单格式不正确');
        state.games = rawList.map(normalize).filter(Boolean);
        var cats = categories();
        if (state.cat && cats.indexOf(state.cat) === -1) state.cat = '';
        state.status = 'ready';
        if (els.q.value !== state.q) els.q.value = state.q;
        els.sort.value = state.sort;
        writeUrl();
        renderAll();
      })
      .catch(function (err) {
        state.status = 'error';
        state.games = [];
        els.grid.innerHTML = '';
        els.grid.setAttribute('aria-busy', 'false');
        els.resultCount.textContent = '';
        els.statGames.textContent = '—';
        els.statCats.textContent = '—';
        els.statUpdated.textContent = '—';
        els.filters.innerHTML = '';
        showState('error');
        if (window.console && console.warn) {
          console.warn('[FrontPlay] 读取清单失败：', err);
        }
      });
  }

  /* ------------------------------ 事件 ------------------------------ */
  function clearFilters() {
    state.q = '';
    state.cat = '';
    els.q.value = '';
    writeUrl();
    renderFilters();
    render();
    els.q.focus();
  }

  function bind() {
    els.q.addEventListener('input', function () {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(function () {
        state.q = els.q.value;
        writeUrl();
        render();
      }, 90);
    });

    els.sort.addEventListener('change', function () {
      state.sort = els.sort.value === 'name' ? 'name' : 'newest';
      writeUrl();
      render();
    });

    els.filters.addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('[data-cat]') : null;
      if (!chip) return;
      state.cat = chip.getAttribute('data-cat') || '';
      writeUrl();
      renderFilters();
      render();
      var again = els.filters.querySelector(
        '[data-cat="' + (window.CSS && CSS.escape ? CSS.escape(state.cat) : state.cat) + '"]'
      );
      if (again) again.focus();
    });

    els.stateAction.addEventListener('click', function () {
      if (els.stateAction.dataset.stateAction === 'clear') {
        clearFilters();
      } else {
        load();
      }
    });

    window.addEventListener('frontplay:langchange', function () {
      if (state.status === 'ready') {
        renderAll();
      } else if (state.status === 'error') {
        showState('error');
      }
    });
  }

  function init() {
    els.grid = document.getElementById('grid');
    els.filters = document.getElementById('filters');
    els.q = document.getElementById('q');
    els.sort = document.getElementById('sort');
    els.resultCount = document.getElementById('result-count');
    els.state = document.getElementById('state');
    els.stateTitle = document.getElementById('state-title');
    els.stateText = document.getElementById('state-text');
    els.stateAction = document.getElementById('state-action');
    els.statGames = document.getElementById('stat-games');
    els.statCats = document.getElementById('stat-cats');
    els.statUpdated = document.getElementById('stat-updated');

    readUrl();
    els.q.value = state.q;
    els.sort.value = state.sort;
    bind();
    load();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

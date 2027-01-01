/* LoodaTools · PoB → PoE trade search link builder
   Decodes a Path of Building code, pulls the equipped items, and builds a
   official trade-site search URL per item. Runs fully in the browser. */
(function () {
  'use strict';

  /* PoE2 trade moved to pathofexile2.com / poe2.kakaogames.com (2026-12-15).
     Its search is now a base64url(gzip(JSON)) blob in the path, not ?q=. */
  var HOST = {
    poe1: { en: 'https://www.pathofexile.com', ko: 'https://poe.kakaogames.com' },
    poe2: { en: 'https://pathofexile2.com', ko: 'https://poe2.kakaogames.com' }
  };
  var PATH = { poe1: '/trade/search/', poe2: '/trade/search/poe2/' };
  var PLACEHOLDER_NAMES = { 'New Item': 1, 'Basic': 1, 'Rare Item': 1, 'Crafted Item': 1 };

  var SLOT_KO = {
    'Helmet': '투구', 'Body Armour': '갑옷', 'Gloves': '장갑', 'Boots': '장화',
    'Amulet': '목걸이', 'Ring 1': '반지 1', 'Ring 2': '반지 2', 'Belt': '허리띠',
    'Weapon 1': '무기 1', 'Weapon 2': '무기 2', 'Weapon 1 Swap': '무기 1 (교체)',
    'Weapon 2 Swap': '무기 2 (교체)', 'Quiver': '화살통', 'Shield': '방패',
    'Flask 1': '플라스크 1', 'Flask 2': '플라스크 2', 'Flask 3': '플라스크 3',
    'Flask 4': '플라스크 4', 'Flask 5': '플라스크 5',
    'Charm 1': '호신부 1', 'Charm 2': '호신부 2', 'Charm 3': '호신부 3',
    'Graft 1': '기생체 1', 'Graft 2': '기생체 2', 'Arm 1': '보조 장비 1', 'Arm 2': '보조 장비 2'
  };
  var SLOT_ORDER = ['Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Weapon 2 Swap', 'Helmet', 'Body Armour',
    'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Belt', 'Quiver', 'Shield',
    'Flask 1', 'Flask 2', 'Flask 3', 'Flask 4', 'Flask 5', 'Charm 1', 'Charm 2', 'Charm 3',
    'Graft 1', 'Graft 2', 'Arm 1', 'Arm 2'];

  var TAG_RE = /\{[^}]*\}/g;
  var RANGE_RE = /\(\s*(-?[\d.]+)\s*-\s*(-?[\d.]+)\s*\)/;
  var FLAG_LINE = /^(corrupted|mirrored|split|fractured item|synthesised item|unidentified|cannot be changed|note:.*)$/i;

  /* ---------- decompress ---------- */
  function b64ToBytes(code) {
    var s = String(code).trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    if (!/^[A-Za-z0-9+/=]+$/.test(s)) throw new Error('BAD_CODE');
    var pad = (4 - (s.length % 4)) % 4;
    s = s + new Array(pad + 1).join('=');
    var bin = atob(s);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function inflate(bytes) {
    if (!('DecompressionStream' in window)) throw new Error('NO_DECOMPRESSION');
    var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    return await new Response(stream).text();
  }

  /* ---------- item text parser ---------- */
  function parseItemText(text) {
    var lines = String(text || '').split('\n').map(function (l) { return l.trim(); })
      .filter(function (l) { return l !== ''; });
    if (!lines.length) return null;
    var it = { rarity: '', name: '', base: '', ilvl: null, quality: null, sockets: '', mods: [], raw: lines };
    var m = /^Rarity:\s*(\w+)/.exec(lines[0]);
    if (m) it.rarity = m[1].toUpperCase();
    it.name = lines[1] || '';
    it.base = lines[2] || '';
    if (it.rarity === 'MAGIC') { it.base = ''; }
    else if (it.rarity === 'NORMAL' || it.rarity === 'RELIC') { it.base = it.name; it.name = ''; }
    if (it.base && /^(Unique ID:|Item Level:|Quality:|Sockets:|LevelReq:|Implicits:)/.test(it.base)) it.base = '';
    var impIdx = -1, implicitN = 0;
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      if (l.indexOf('Implicits: ') === 0) { impIdx = i; implicitN = parseInt(l.split(':')[1], 10) || 0; break; }
      if (l.indexOf('Item Level: ') === 0) it.ilvl = parseInt(l.split(':')[1], 10) || null;
      else if (l.indexOf('Quality: ') === 0) it.quality = parseInt(l.split(':')[1], 10);
      else if (l.indexOf('Sockets: ') === 0) it.sockets = l.split(':')[1].trim();
    }
    if (impIdx < 0) return it;
    var ordinal = 0;
    for (var j = impIdx + 1; j < lines.length; j++) {
      var raw = lines[j];
      var clean = raw.replace(TAG_RE, '').trim();
      if (!clean) continue;
      var tags = raw.match(TAG_RE) || [];
      var tagStr = tags.join(' ');
      if (tagStr.indexOf('{custom}') >= 0) continue;
      if (FLAG_LINE.test(clean)) continue;
      ordinal++;
      var type = 'explicit';
      if (tagStr.indexOf('{crafted}') >= 0) type = 'crafted';
      else if (tagStr.indexOf('{fractured}') >= 0) type = 'fractured';
      else if (tagStr.indexOf('{enchant}') >= 0) type = 'enchant';
      else if (tagStr.indexOf('{rune}') >= 0) type = 'rune';
      else if (tagStr.indexOf('{desecrated}') >= 0) type = 'desecrated';
      else if (j - impIdx - 1 < implicitN) type = 'implicit';
      it.mods.push({ text: clean, type: type, ordinal: ordinal, implicitN: implicitN });
    }
    return it;
  }

  function normText(s) {
    s = String(s).replace(/[\u2013\u2014]/g, '-').replace(/\u00a0/g, ' ');
    s = s.replace(/\(\s*(-?[\d.]+)\s*-\s*(-?[\d.]+)\s*\)/g, '#');
    s = s.replace(/(^|[^\w])[-+]?\d+(?:\.\d+)?/g, '$1#');
    s = s.replace(/\+/g, '');
    s = s.toLowerCase().replace(/\s+/g, ' ').trim();
    return s;
  }

  function rollValue(text, frac) {
    var m = RANGE_RE.exec(text);
    if (m) {
      var a = parseFloat(m[1]), b = parseFloat(m[2]);
      var f = (frac == null || isNaN(frac)) ? 1 : frac;
      return Math.round((a + f * (b - a)) * 10) / 10;
    }
    var n = /-?\d+(?:\.\d+)?/.exec(text);
    return n ? parseFloat(n[0]) : null;
  }

  /* ---------- build ---------- */
  function parseBuild(xmlText) {
    var doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('BAD_XML');
    var root = doc.documentElement;
    var isP2 = root.tagName === 'PathOfBuilding2';
    var itemsEl = doc.querySelector('Items');
    if (!itemsEl) throw new Error('NO_ITEMS');
    var items = {};
    var itemEls = itemsEl.getElementsByTagName('Item');
    for (var i = 0; i < itemEls.length; i++) {
      var el = itemEls[i];
      var id = el.getAttribute('id');
      var ranges = {};
      var mr = el.getElementsByTagName('ModRange');
      for (var r = 0; r < mr.length; r++) {
        var mid = mr[r].getAttribute('id');
        ranges[mid] = parseFloat(mr[r].getAttribute('range'));
      }
      var parsed = parseItemText(el.textContent);
      if (!parsed) continue;
      parsed.id = id;
      parsed.ranges = ranges;
      items[id] = parsed;
    }
    var activeSet = itemsEl.getAttribute('activeItemSet');
    var equipped = [];
    var sets = itemsEl.getElementsByTagName('ItemSet');
    for (var s = 0; s < sets.length; s++) {
      if (sets[s].getAttribute('id') !== activeSet) continue;
      var slots = sets[s].getElementsByTagName('Slot');
      for (var k = 0; k < slots.length; k++) {
        var slotName = slots[k].getAttribute('name') || '';
        var itemId = slots[k].getAttribute('itemId');
        if (!itemId || itemId === '0' || !items[itemId]) continue;
        if (/Socket/i.test(slotName) || /^Jewel \d+$/.test(slotName)) continue;
        equipped.push({ slot: slotName, item: items[itemId] });
      }
      break;
    }
    if (!equipped.length) {
      // older/odd exports: fall back to every item
      Object.keys(items).forEach(function (k) { equipped.push({ slot: items[k].base || 'item', item: items[k] }); });
    }
    equipped.sort(function (a, b) {
      var ia = SLOT_ORDER.indexOf(a.slot), ib = SLOT_ORDER.indexOf(b.slot);
      if (ia < 0) ia = 99; if (ib < 0) ib = 99;
      return ia - ib || a.slot.localeCompare(b.slot);
    });
    return { game: isP2 ? 'poe2' : 'poe1', items: equipped };
  }

  /* ---------- data ---------- */
  var cache = {};
  function loadJSON(url) {
    if (!cache[url]) {
      cache[url] = fetch(url, { cache: 'force-cache' }).then(function (r) {
        if (!r.ok) throw new Error('DATA_' + r.status);
        return r.json();
      });
    }
    return cache[url];
  }
  function loadGame(game) {
    return Promise.all([
      loadJSON('data/stats-' + game + '.json'),
      loadJSON('data/ko-map-' + game + '.json'),
      loadJSON('data/bases-' + game + '.json')
    ]).then(function (res) {
      var stats = res[0], maps = {};
      Object.keys(stats).forEach(function (type) {
        var m = new Map();
        var bucket = stats[type];
        Object.keys(bucket).forEach(function (k) { m.set(k, bucket[k]); });
        maps[type] = m;
      });
      return { stats: maps, ko: res[1], bases: res[2] };
    });
  }

  var FALLBACK_ORDER = ['explicit', 'implicit', 'crafted', 'fractured', 'enchant', 'rune', 'desecrated', 'skill'];

  function findStat(data, mod, text) {
    var nt = normText(text || mod.text);
    if (!nt) return null;
    var order = [mod.type].concat(FALLBACK_ORDER.filter(function (t) { return t !== mod.type; }));
    for (var i = 0; i < order.length; i++) {
      var bucket = data.stats[order[i]];
      if (!bucket) continue;
      if (bucket.has(nt)) return bucket.get(nt);
      if (bucket.has(nt + ' (local)')) return bucket.get(nt + ' (local)');
    }
    return null;
  }

  function resolveBase(name, bases) {
    if (!name || !bases) return '';
    var low = name.toLowerCase();
    for (var i = 0; i < bases.length; i++) {
      if (low.indexOf(bases[i].toLowerCase()) >= 0) return bases[i];
    }
    return '';
  }

  function attachStats(data, built) {
    var matched = 0, total = 0;
    built.items.forEach(function (row) {
      var it = row.item;
      if (!it.base) it.base = resolveBase(it.name, data.bases);
      var mods = it.mods || [];
      for (var i = 0; i < mods.length; i++) {
        var mod = mods[i];
        if (mod.merged) continue;
        total++;
        mod.ids = findStat(data, mod);
        if (!mod.ids && mods[i + 1] && !mods[i + 1].merged) {
          // long PoE2 mods are wrapped over two lines by PoB
          var joined = mod.text + ' ' + mods[i + 1].text;
          var joinedIds = findStat(data, mod, joined);
          if (joinedIds) {
            mod.text = joined;
            mod.ids = joinedIds;
            mods[i + 1].merged = true;
          }
        }
        mod.value = rollValue(mod.text, it.ranges ? it.ranges[mod.ordinal] : null);
        mod.checked = false;
        if (mod.ids) {
          matched++;
          mod.checked = (it.rarity === 'RARE' || it.rarity === 'MAGIC') && mod.ids.length === 1;
        }
      }
    });
    built.matched = matched;
    built.total = total;
    return built;
  }

  /* ---------- query ---------- */
  function round1(n) { return Math.round(n * 10) / 10; }

  function queryPayload(row, cfg, mode) {
    var it = row.item, payload = { status: { option: 'online' } };
    var warn = [];
    var rarity = (it.rarity || '').toLowerCase();
    if (rarity === 'unique' && it.name && !PLACEHOLDER_NAMES[it.name]) {
      if (cfg.realm === 'ko') {
        var nm = cfg.ko && cfg.ko.unique ? cfg.ko.unique[it.name] : null;
        if (nm) payload.name = nm; else warn.push('name');
      } else payload.name = it.name;
    }
    var base = it.base;
    if (cfg.realm === 'ko') {
      base = (cfg.ko && cfg.ko.base) ? cfg.ko.base[it.base] : null;
      if (!base) warn.push('base');
    }
    if (base) payload.type = base;
    var tf = {};
    if (rarity) tf.rarity = { option: rarity };
    if (cfg.useIlvl && it.ilvl) {
      if (cfg.game === 'poe2') {
        tf.ilvl = { min: it.ilvl };
      } else {
        payload.filters = payload.filters || {};
        payload.filters.misc_filters = { filters: { ilvl: { min: it.ilvl } } };
      }
    }
    if (Object.keys(tf).length) {
      payload.filters = payload.filters || {};
      payload.filters.type_filters = { filters: tf };
    }
    var stats = [], ors = [];
    if (mode !== 'base') {
      (it.mods || []).forEach(function (mod) {
        if (!mod.ids || !mod.checked) return;
        var val = null;
        if (mod.value != null && mod.value !== 0) {
          val = round1(mod.value * cfg.pct / 100);
          if (cfg.pct === 100) val = mod.value;
        }
        if (mod.ids.length === 1) {
          var f = { id: mod.ids[0], disabled: false };
          if (val != null) f.value = { min: val };
          stats.push(f);
        } else {
          ors.push(mod.ids.slice(0, 6).map(function (id) {
            var g = { id: id, disabled: false };
            if (val != null) g.value = { min: val };
            return g;
          }));
        }
      });
    }
    var groups = [];
    if (stats.length) groups.push({ type: 'and', filters: stats });
    ors.forEach(function (g) { groups.push({ type: 'or', filters: g }); });
    if (cfg.game === 'poe2') {
      if (!groups.length) groups.push({ type: 'and', filters: [] });
      payload.stats = groups;
    } else if (groups.length) {
      payload.stats = groups;
    }
    return { payload: payload, warn: warn, filters: stats.length + ors.length };
  }

  function gzipBase64Url(text) {
    if (typeof CompressionStream === 'undefined' || typeof Response === 'undefined') {
      return Promise.reject(new Error('NO_COMPRESSION'));
    }
    var stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
    return new Response(stream).arrayBuffer().then(function (buf) {
      var bytes = new Uint8Array(buf), bin = '';
      for (var i = 0; i < bytes.length; i += 0x8000) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      }
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    });
  }

  /* PoE2 trade URL: <host>/trade/search/poe2/<league>/<base64url(gzip(query JSON))>
     PoE1 trade URL: <host>/trade/search/<league>?q=<URL-encoded JSON body> */
  function buildQuery(row, cfg, mode) {
    var built = queryPayload(row, cfg, mode);
    var league = cfg.league || 'Standard';
    if (cfg.game === 'poe2') {
      return gzipBase64Url(JSON.stringify(built.payload)).then(function (blob) {
        return {
          url: HOST.poe2[cfg.realm] + PATH.poe2 + encodeURIComponent(league) + '/' + blob,
          warn: built.warn, filters: built.filters
        };
      });
    }
    var body = { query: built.payload, sort: { price: 'asc' } };
    return Promise.resolve({
      url: HOST.poe1[cfg.realm] + PATH.poe1 + encodeURIComponent(league) + '?q=' + encodeURIComponent(JSON.stringify(body)),
      warn: built.warn, filters: built.filters
    });
  }

  /* ---------- UI ---------- */
  var state = { built: null, data: null, cfg: { game: 'poe2', realm: 'en', league: 'Standard', pct: 100, useIlvl: false } };
  var t = function (k) { return (window.Looda && window.Looda.t) ? window.Looda.t(k) : k; };

  function el(id) { return document.getElementById(id); }

  function slotLabel(slot) {
    var lang = window.Looda ? window.Looda.lang() : 'ko';
    return lang === 'ko' ? (SLOT_KO[slot] || slot) : slot;
  }

  function setStatus(msg, kind) {
    var s = el('pt-status');
    if (!s) return;
    s.textContent = msg || '';
    s.className = 'pt-status' + (kind ? ' is-' + kind : '');
  }

  function renderLeagues() {
    var sel = el('pt-league');
    if (!sel) return;
    var lang = window.Looda ? window.Looda.lang() : 'ko';
    var data = state.leagues;
    var game = state.cfg.game, realm = state.cfg.realm;
    sel.innerHTML = '';
    if (!data) return;
    var list = (data[game] && data[game][realm]) || [];
    list.forEach(function (L) {
      var o = document.createElement('option');
      o.value = L.id;
      o.textContent = (lang === 'ko' && realm === 'ko') ? (L.text + ' (' + L.id + ')') : L.text;
      sel.appendChild(o);
    });
    var custom = document.createElement('option');
    custom.value = '__custom__';
    custom.textContent = t('custom-league');
    sel.appendChild(custom);
    var first = list.length ? list[0].id : 'Standard';
    var keep = state.cfg.league;
    var has = list.some(function (L) { return L.id === keep; });
    sel.value = has ? keep : first;
    state.cfg.league = sel.value;
  }

  function rarityLabel(r) {
    var map = { UNIQUE: '고유', RARE: '레어', MAGIC: '매직', NORMAL: '노말' };
    var lang = window.Looda ? window.Looda.lang() : 'ko';
    return lang === 'ko' ? (map[r] || r) : r;
  }

  function renderResults() {
    var host = el('pt-results');
    if (!host) return;
    host.innerHTML = '';
    var built = state.built;
    if (!built) return;
    var cfg = state.cfg;
    built.items.forEach(function (row, idx) {
      var it = row.item;
      var card = document.createElement('article');
      card.className = 'item';
      var head = document.createElement('div');
      head.className = 'item-head';
      var slot = document.createElement('span');
      slot.className = 'item-slot';
      slot.textContent = slotLabel(row.slot);
      var title = document.createElement('div');
      title.className = 'item-title';
      var nm = document.createElement('strong');
      nm.textContent = (it.rarity === 'UNIQUE' && it.name && !PLACEHOLDER_NAMES[it.name]) ? it.name : (it.base || '');
      var bs = document.createElement('span');
      bs.className = 'item-base';
      bs.textContent = (it.rarity === 'UNIQUE' && it.name && !PLACEHOLDER_NAMES[it.name]) ? (' · ' + it.base) : '';
      title.appendChild(nm); title.appendChild(bs);
      var badge = document.createElement('span');
      badge.className = 'badge r-' + (it.rarity || '').toLowerCase();
      badge.textContent = rarityLabel(it.rarity);
      head.appendChild(slot); head.appendChild(title); head.appendChild(badge);
      card.appendChild(head);

      var meta = document.createElement('p');
      meta.className = 'item-meta';
      var bits = [];
      if (it.ilvl) bits.push('iLvl ' + it.ilvl);
      if (it.quality) bits.push('Q' + it.quality + '%');
      if (it.sockets) bits.push(it.sockets);
      meta.textContent = bits.join(' · ');
      if (bits.length) card.appendChild(meta);

      var mods = document.createElement('ul');
      mods.className = 'mods';
      (it.mods || []).forEach(function (mod) {
        if (mod.merged) return;
        var li = document.createElement('li');
        li.className = 'mod' + (mod.ids ? '' : ' is-off') + (mod.ids && mod.ids.length > 1 ? ' is-ambig' : '');
        if (mod.ids) {
          var cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = !!mod.checked;
          cb.setAttribute('data-item', idx);
          cb.setAttribute('data-mod', mod.ordinal);
          cb.addEventListener('change', function () {
            mod.checked = cb.checked;
            refreshLinks();
          });
          li.appendChild(cb);
        } else {
          var dot = document.createElement('span');
          dot.className = 'mod-dot';
          dot.textContent = '·';
          li.appendChild(dot);
        }
        var tx = document.createElement('span');
        tx.className = 'mod-text';
        tx.textContent = mod.text;
        li.appendChild(tx);
        if (mod.ids && mod.value != null) {
          var v = document.createElement('span');
          v.className = 'mod-val';
          v.textContent = '≥ ' + mod.value;
          li.appendChild(v);
        }
        if (!mod.ids) {
          var nf = document.createElement('span');
          nf.className = 'mod-tag';
          nf.textContent = t('mod-nofilter');
          li.appendChild(nf);
        } else if (mod.ids.length > 1) {
          var am = document.createElement('span');
          am.className = 'mod-tag';
          am.textContent = t('mod-ambig');
          li.appendChild(am);
        }
        mods.appendChild(li);
      });
      if ((it.mods || []).length) card.appendChild(mods);

      var acts = document.createElement('div');
      acts.className = 'item-acts';
      var open = document.createElement('a');
      open.className = 'btn btn-main btn-sm';
      open.target = '_blank';
      open.rel = 'noopener noreferrer';
      open.textContent = t('open-trade');
      open.setAttribute('data-open', idx);
      var copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'btn btn-ghost btn-sm';
      copy.textContent = t('copy-link');
      copy.addEventListener('click', function () {
        var url = open.getAttribute('href') || '';
        copyText(url, copy);
      });
      acts.appendChild(open);
      var cheap = document.createElement('a');
      cheap.className = 'btn btn-ghost btn-sm';
      cheap.target = '_blank';
      cheap.rel = 'noopener noreferrer';
      cheap.textContent = t('open-cheap');
      cheap.setAttribute('data-cheap', idx);
      acts.appendChild(cheap);
      acts.appendChild(copy);
      var warnBox = document.createElement('p');
      warnBox.className = 'item-warn';
      warnBox.id = 'warn-' + idx;
      acts.appendChild(warnBox);
      card.appendChild(acts);
      host.appendChild(card);
    });
    refreshLinks();
    host.hidden = false;
  }

  var linkSeq = 0;
  function refreshLinks() {
    if (!state.built) return;
    var cfg = state.cfg;
    var seq = ++linkSeq;
    var sum = el('pt-summary');
    if (sum) {
      var on = 0;
      state.built.items.forEach(function (row) {
        (row.item.mods || []).forEach(function (m) { if (m.checked) on++; });
      });
      sum.textContent = t('summary')
        .replace('{slots}', state.built.items.length)
        .replace('{on}', on)
        .replace('{total}', state.built.total);
    }
    state.built.items.forEach(function (row, idx) {
      Promise.all([buildQuery(row, cfg), buildQuery(row, cfg, 'base')]).then(function (out) {
        if (seq !== linkSeq) return;
        var res = out[0], cheap = out[1];
        var a = document.querySelector('[data-open="' + idx + '"]');
        if (a) {
          a.href = res.url;
          a.removeAttribute('aria-disabled');
        }
        var ch = document.querySelector('[data-cheap="' + idx + '"]');
        if (ch) ch.href = cheap.url;
        var w = el('warn-' + idx);
        if (w) {
          var msgs = [];
          if (res.warn.indexOf('base') >= 0) msgs.push(t('warn-base'));
          if (res.warn.indexOf('name') >= 0) msgs.push(t('warn-name'));
          w.textContent = msgs.join(' ');
          w.hidden = !msgs.length;
        }
      }).catch(function (e) {
        console.warn(e);
        if (seq === linkSeq) setStatus(t(e && e.message === 'NO_COMPRESSION' ? 'err-browser' : 'err-code'), 'err');
      });
    });
  }

  function copyText(text, btn) {
    var done = function () {
      var old = btn.textContent;
      btn.textContent = t('copied');
      setTimeout(function () { btn.textContent = old; }, 1200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) {}
      ta.remove();
    }
  }

  async function analyze() {
    var input = el('pt-code');
    var code = (input.value || '').trim();
    if (!code) { setStatus(t('err-empty'), 'err'); return; }
    setStatus(t('loading'), '');
    try {
      var xml = await inflate(b64ToBytes(code));
      var built = parseBuild(xml);
      var data = await loadGame(built.game);
      state.cfg.game = built.game;
      state.cfg.ko = data.ko;
      attachStats(data, built);
      state.built = built;
      state.data = data;
      el('pt-game').value = built.game;
      renderLeagues();
      renderResults();
      setStatus(t('done').replace('{n}', built.items.length), 'ok');
      el('pt-tool').setAttribute('data-has-result', '1');
    } catch (e) {
      var msg = t('err-code');
      if (e && e.message === 'NO_DECOMPRESSION') msg = t('err-browser');
      if (e && (e.message === 'BAD_XML' || e.message === 'NO_ITEMS')) msg = t('err-format');
      setStatus(msg, 'err');
      console.warn(e);
    }
  }

  function bind() {
    var go = el('pt-go');
    if (go) go.addEventListener('click', analyze);
    var ta = el('pt-code');
    if (ta) ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); analyze(); }
    });
    ['pt-game', 'pt-realm', 'pt-league', 'pt-pct'].forEach(function (id) {
      var n = el(id);
      if (!n) return;
      n.addEventListener('change', function () {
        if (id === 'pt-game') { state.cfg.game = n.value; renderLeagues(); }
        if (id === 'pt-realm') { state.cfg.realm = n.value; renderLeagues(); }
        if (id === 'pt-league') {
          var box = el('pt-league-custom');
          if (n.value === '__custom__') {
            if (box) { box.hidden = false; box.value = box.value || state.cfg.league; box.focus(); }
            if (box && box.value) state.cfg.league = box.value.trim();
          } else {
            if (box) box.hidden = true;
            state.cfg.league = n.value;
          }
        }
        if (id === 'pt-pct') state.cfg.pct = parseInt(n.value, 10) || 100;
        if (state.built) {
          if (id === 'pt-game' && state.built.game !== state.cfg.game) {
            loadGame(state.cfg.game).then(function (data) {
              state.cfg.ko = data.ko;
              attachStats(data, state.built);
              renderResults();
            });
            return;
          }
          refreshLinks();
        }
      });
    });
    var customLeague = el('pt-league-custom');
    if (customLeague) customLeague.addEventListener('input', function () {
      var v = customLeague.value.trim();
      if (v) state.cfg.league = v;
      refreshLinks();
    });
    var ilvl = el('pt-ilvl');
    if (ilvl) ilvl.addEventListener('change', function () { state.cfg.useIlvl = ilvl.checked; refreshLinks(); });
    var copyAll = el('pt-copy-all');
    if (copyAll) copyAll.addEventListener('click', function () {
      if (!state.built) return;
      var cfg = state.cfg;
      Promise.all(state.built.items.map(function (row) {
        return buildQuery(row, cfg).then(function (res) {
          return row.slot + ' · ' + (row.item.name || row.item.base) + '\n' + res.url;
        });
      })).then(function (lines) {
        copyText(lines.join('\n\n'), copyAll);
      }).catch(function (e) { console.warn(e); });
    });
    var openAll = el('pt-open-all');
    if (openAll) openAll.addEventListener('click', function () {
      if (!state.built) return;
      var cfg = state.cfg;
      var wins = state.built.items.map(function () {
        try { return window.open('about:blank', '_blank'); } catch (e) { return null; }
      });
      Promise.all(state.built.items.map(function (row) {
        return buildQuery(row, cfg).then(function (res) { return res.url; }, function () { return ''; });
      })).then(function (urls) {
        urls.forEach(function (url, i) {
          if (!url) return;
          var w = wins[i];
          if (w && !w.closed) {
            try { w.opener = null; } catch (e) {}
            try { w.location.href = url; } catch (e) {}
          } else {
            try { window.open(url, '_blank'); } catch (e) {}
          }
        });
      });
    });
    var sample = el('pt-sample');
    if (sample) sample.addEventListener('click', function () {
      el('pt-code').value = SAMPLE;
      analyze();
    });
  }

  var SAMPLE = 'eNq9VVFv2zgMfq5-BWHgnoJbYydpsyJZkbXpFly7dXa7PR5Um46FyFJOorN1w_77Uc6KuW26Yi97skV-pD6Rn6jJ8ZdawwadV9ZMo_hFPwI0uS2UWU6j66uzv8fR8SsxuZRUvS9fN0oHT_JK7E3aBeRaev9O1jiNLqxZRSB9jqY46ZilIyU1zPjjKQKNG9TT6CXvRNItkT7e7d7_N46glspkNl8hvXG2WTOnCDYKP1_YgpMtLi7fp1fRfiCwIKw9yJzUBsN_htSiG48Z5tYUn1CurWnNpdQeI_CV_ZyRpFNVluj4oOinEbkGI064zQiqCFl4nUqn6PYI0lk6F_84uUIDb60uxKxGqm49Qcq1EG3QeTjUEYwT8aGRug3ri9aY4n9HkPTFol5rlSvyRxCLXpz8BWThpJLWQ4qeKyOZjfhWoMfcScLi-6woPMQHATfow5lyCIWs5RKDZUYk85UXXVAMl0xL5Vzs093AJFjGfThXy4oMs9-RsRePWm5Sa5hrrNEQJ_zJkRHDYYtoKXXJM_EyMA-nUyZ3KD0WsK0j2BK2HSttYwruH3c0lYY331YcXFiwCl6Mtv2950-e8Q-e8Y86_sNdgIMO4GCH__DRBnuT_XCg-8pJHilnLpcauSG-EhmuKqwlZNIULEgxN-iWt5BVCnXBumD5PKUmVtD2VrB-so6yxveUlYhvLOpKGvreS0a7m3QHSOJuk84c4leEq8ohXxIWeS8-HIb4Wn5RdcOcVIliMOrGXNhNKw_I1ogcMfwhag7v7tgbjFv7T9F1nH9YBsPfkMlzKvmFCgZdFVy_W3y4nourCmHOk5YnI4UivJFfUWSEWksHs7rRSPe73x0gD-cHDwSuaLZWvIUY9btdOWFTOwPeKgoDpm1B0r-70nzNnbppiO_xs7V_eDYepXdIUqQZeYqlbDT9auiG6L1Jpi2BaR-EMDWBUyjOeHlznZ5Po-1i0abefxTw2lryT-CTHfhtMZ8IGHRPxjRDi9t_z8_c_sN37n-fpjMv';

  function boot() {
    bind();
    loadJSON('data/leagues.json').then(function (d) {
      state.leagues = d;
      renderLeagues();
    }).catch(function () {});
    if (window.Looda && window.Looda.onLang) {
      window.Looda.onLang(function () {
        renderLeagues();
        if (state.built) renderResults();
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.PoBTrade = { parseItemText: parseItemText, normText: normText, rollValue: rollValue, parseBuild: parseBuild, buildQuery: buildQuery, queryPayload: queryPayload, gzipBase64Url: gzipBase64Url, inflate: inflate, b64ToBytes: b64ToBytes, state: state, loadGame: loadGame, attachStats: attachStats };
})();

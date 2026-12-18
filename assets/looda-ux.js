/* loodatools.com 공통 UX 스니펫 v20261218
   1) 최근 본 툴(localStorage, 최대 5개) — 허브 첫 화면·툴 하단 푸터 위에 조용한 칩
   2) 결과 해시 공유 — history.replaceState '#키=값', 결과 링크 복사 / 요약 복사
   3) 다음 단계 핸드오프 — 버튼 1개로 현재 입력값 중 필요한 값만 '#'로 넘김
   모든 기능은 window.LOODA_PAGE 설정이 있을 때만 동작하고, 실패해도 페이지 계산은 그대로 둔다. */
(function () {
  'use strict';
  var D = document, W = window;
  var PAGE = W.LOODA_PAGE || {};
  var LS_KEY = 'looda_recent', MAX_RECENT = 5;
  var loading = true;

  function isEN() {
    var l = (D.documentElement.lang || '').toLowerCase();
    return l.indexOf('en') === 0;
  }
  function T(ko, en) { return isEN() ? en : ko; }
  function nm() {
    if (isEN() && PAGE.name_en) return PAGE.name_en;
    return PAGE.name || D.title || T('계산 결과', 'Result');
  }
  function $(s, r) { try { return (r || D).querySelector(s); } catch (e) { return null; } }
  function $$(s, r) {
    try { return Array.prototype.slice.call((r || D).querySelectorAll(s)); } catch (e) { return []; }
  }
  function on(el, ev, fn, cap) { if (el && el.addEventListener) el.addEventListener(ev, fn, cap === undefined ? true : cap); }
  function track(name, params) {
    try {
      if (typeof W.gtag === 'function') {
        var p = params || {};
        p.tool = PAGE.key || '';
        W.gtag('event', name, p);
      }
    } catch (e) {}
  }

  /* ---------- 스타일 ---------- */
  function injectCSS() {
    if (D.getElementById('looda-ux-css')) return;
    var css =
      '.laux{margin:10px 0 0;padding:0;display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;' +
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Malgun Gothic",sans-serif}' +
      '.laux-b,.laux-a{display:inline-flex;align-items:center;gap:5px;margin:0;padding:6px 10px;' +
      'border:1px solid rgba(127,127,127,.4);border-radius:9px;background:rgba(127,127,127,.08);' +
      'color:inherit;font:inherit;font-size:12px;font-weight:700;line-height:1.35;text-decoration:none;' +
      'cursor:pointer;white-space:nowrap;-webkit-appearance:none;appearance:none;transition:border-color .15s,background .15s}' +
      '.laux-b:hover,.laux-a:hover{border-color:rgba(127,127,127,.72);background:rgba(127,127,127,.16)}' +
      '.laux-b:focus-visible,.laux-a:focus-visible{outline:2px solid currentColor;outline-offset:2px}' +
      '.laux-a{border-style:dashed}' +
      '.laux-st{font-size:11.5px;line-height:1.4;opacity:.75;min-height:1em}' +
      '.laux-note{flex:1 1 100%;max-width:100%;margin:0;font-size:11px;line-height:1.5;opacity:.62;word-break:break-word}' +
      '.lrec{margin:18px auto 4px;max-width:1100px;padding:0 2px;box-sizing:border-box;' +
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Malgun Gothic",sans-serif;text-align:left}' +
      '.lrec[hidden]{display:none}' +
      '.lrec-in{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding:9px 11px;' +
      'border:1px dashed rgba(127,127,127,.32);border-radius:12px;background:rgba(127,127,127,.05)}' +
      '.lrec-lbl{flex:0 0 auto;font-size:11.5px;font-weight:800;opacity:.7;letter-spacing:.01em}' +
      '.lrec-c{display:inline-flex;align-items:center;padding:4px 9px;border:1px solid rgba(127,127,127,.34);' +
      'border-radius:999px;color:inherit;font-size:12px;font-weight:700;line-height:1.3;text-decoration:none;' +
      'background:rgba(127,127,127,.07);max-width:15em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.lrec-c:hover{border-color:rgba(127,127,127,.7)}' +
      '.lrec-x{flex:0 0 auto;margin-left:auto;padding:2px 4px;border:0;background:none;color:inherit;' +
      'font:inherit;font-size:11px;opacity:.55;cursor:pointer;text-decoration:underline;text-underline-offset:2px}' +
      '.lrec-x:hover{opacity:.9}' +
      '.basis{margin:22px auto 6px;max-width:1100px;padding:0;box-sizing:border-box;text-align:left;' +
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Malgun Gothic",sans-serif;' +
      'border:1px solid rgba(127,127,127,.3);border-radius:14px;background:rgba(127,127,127,.05)}' +
      '.basis>summary{cursor:pointer;list-style:none;padding:12px 15px;font-size:13px;font-weight:800;line-height:1.5;' +
      'display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline}' +
      '.basis>summary::-webkit-details-marker{display:none}' +
      '.basis>summary::after{content:"▾";margin-left:auto;font-size:11px;opacity:.65}' +
      '.basis[open]>summary::after{content:"▴"}' +
      '.basis>summary .b-sub{font-size:11.5px;font-weight:600;opacity:.66}' +
      '.basis-b{padding:2px 15px 14px;font-size:12.6px;line-height:1.72;letter-spacing:-.01em}' +
      '.basis-b p{margin:0 0 7px}' +
      '.basis-b ul{margin:0 0 8px;padding-left:17px}' +
      '.basis-b li{margin:2px 0}' +
      '.basis-b b{font-weight:800}' +
      '.basis-b .b-k{display:inline-block;min-width:4.8em;margin-right:6px;font-weight:800;opacity:.78}' +
      '.basis-b .b-f{display:block;padding:7px 10px;margin:4px 0 8px;border-radius:8px;background:rgba(127,127,127,.1);' +
      'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.8px;line-height:1.6;overflow-x:auto;white-space:pre-wrap;word-break:break-word}' +
      '.basis-b a{color:inherit;text-decoration:underline;text-underline-offset:2px}' +
      '.basis-b .b-hist{margin:8px 0 0;padding-left:0;list-style:none;font-size:11.9px}' +
      '.basis-b .b-hist li{padding-left:7.8em;text-indent:-7.8em}' +
      '.basis-b .b-hist time{font-variant-numeric:tabular-nums;font-weight:700;opacity:.8;margin-right:6px}' +
      '@media (max-width:560px){.lrec-in{padding:8px 9px}.basis-b{padding:2px 12px 12px;font-size:12.2px}' +
      '.basis-b .b-k{display:block;margin-right:0}' +
      '.basis>summary{padding:11px 12px;font-size:12.4px}.basis-b .b-hist li{padding-left:0;text-indent:0}' +
      '.basis-b .b-hist time{display:block;margin:0 0 1px}}' +
      '@media print{.laux,.lrec{display:none}}';
    var st = D.createElement('style');
    st.id = 'looda-ux-css';
    st.appendChild(D.createTextNode(css));
    (D.head || D.documentElement).appendChild(st);
  }

  /* ---------- 값 읽기/쓰기 ---------- */
  function isField(el) {
    var t = el && el.tagName;
    return t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA';
  }
  function cleanVal(el) {
    if (!el) return '';
    if (!isField(el)) {
      return (el.textContent || '').replace(/[\s,]/g, '').replace(/[^\d.\-]/g, '');
    }
    var type = (el.type || '').toLowerCase();
    if (type === 'checkbox' || type === 'radio') return el.checked ? '1' : '0';
    var v = el.value == null ? '' : String(el.value);
    return v.replace(/,/g, '').replace(/^\s+|\s+$/g, '');
  }
  function setVal(el, v) {
    if (!el || !isField(el)) return false;
    var type = (el.type || '').toLowerCase();
    if (type === 'checkbox' || type === 'radio') {
      var want = (v === '1' || v === 'true' || v === 'on');
      if (el.checked !== want) { el.checked = want; return true; }
      return false;
    }
    if (String(el.value) === String(v)) return false;
    el.value = v;
    return true;
  }
  function labelOf(el) {
    try {
      if (el.id) {
        var lb = D.querySelector('label[for="' + el.id.replace(/"/g, '\\"') + '"]');
        if (lb) {
          var t = (lb.textContent || '').replace(/\s+/g, ' ').trim();
          if (t) return t.length > 24 ? t.slice(0, 24) : t;
        }
      }
      var p = el.closest ? el.closest('label') : null;
      if (p) {
        var t2 = (p.textContent || '').replace(/\s+/g, ' ').trim();
        if (t2) return t2.length > 24 ? t2.slice(0, 24) : t2;
      }
      var ph = el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('placeholder'));
      if (ph) return ph.length > 24 ? ph.slice(0, 24) : ph;
    } catch (e) {}
    return '';
  }

  /* ---------- 해시 직렬화 ---------- */
  function parseHash() {
    var out = {}, h = (location.hash || '').replace(/^#/, '');
    if (!h || h.length > 1200) return out;
    h.split('&').forEach(function (p) {
      var i = p.indexOf('=');
      if (i < 1) { if (p) out[decodeURIComponent(p)] = '1'; return; }
      var k = decodeURIComponent(p.slice(0, i));
      var v = decodeURIComponent(p.slice(i + 1));
      if (k) out[k] = v;
    });
    return out;
  }
  function baseUrl() {
    return location.origin + location.pathname.replace(/index\.html$/, '') + location.search;
  }

  /* ---------- 최근 본 툴 ---------- */
  function readRecent() {
    try {
      var a = JSON.parse(W.localStorage.getItem(LS_KEY) || '[]');
      return Array.isArray(a) ? a.filter(function (x) { return x && x.p; }) : [];
    } catch (e) { return []; }
  }
  function writeRecent(a) {
    try { W.localStorage.setItem(LS_KEY, JSON.stringify(a.slice(0, MAX_RECENT))); } catch (e) {}
  }
  function pagePath() {
    var p = location.pathname || '/';
    if (p.length > 1) p = p.replace(/\/index\.html$/, '/').replace(/\/+$/, '') + '/';
    return p;
  }
  function recordRecent() {
    if (!PAGE.key || PAGE.noRecord) return readRecent();
    var p = pagePath();
    var list = readRecent().filter(function (x) { return x.p !== p; });
    list.unshift({ p: p, k: PAGE.key, n: nm(), g: PAGE.group || '', t: Date.now() });
    list = list.slice(0, MAX_RECENT);
    writeRecent(list);
    return list;
  }
  function renderRecent(container, list) {
    if (!container) return;
    var items = (list || readRecent()).filter(function (x) { return x.p !== pagePath(); }).slice(0, MAX_RECENT);
    if (!items.length) { container.hidden = true; container.innerHTML = ''; return; }
    var wrap = D.createElement('div');
    wrap.className = 'lrec-in';
    var lbl = D.createElement('span');
    lbl.className = 'lrec-lbl';
    lbl.textContent = T('최근 본 툴', 'Recently viewed');
    wrap.appendChild(lbl);
    items.forEach(function (it) {
      var a = D.createElement('a');
      a.className = 'lrec-c';
      a.href = it.p;
      a.textContent = it.n || it.p;
      a.setAttribute('data-recent', it.k || '');
      a.addEventListener('click', function () { track('recent_tool_click', { to: it.p }); });
      wrap.appendChild(a);
    });
    var x = D.createElement('button');
    x.type = 'button';
    x.className = 'lrec-x';
    x.textContent = T('기록 지우기', 'Clear');
    x.addEventListener('click', function () {
      writeRecent([]);
      container.hidden = true;
      container.innerHTML = '';
    });
    wrap.appendChild(x);
    container.innerHTML = '';
    container.appendChild(wrap);
    container.hidden = false;
  }

  /* ---------- 결과 영역 보조 줄 ---------- */
  function getRow(cfg) {
    var row = D.getElementById('looda-actions');
    if (row) return row;
    var anchor = cfg && cfg.anchor ? $(cfg.anchor) : null;
    if (!anchor || !anchor.parentNode) return null;
    row = D.createElement('div');
    row.className = 'laux';
    row.id = 'looda-actions';
    row.setAttribute('data-looda-ux', '1');
    anchor.parentNode.insertBefore(row, anchor.nextSibling);
    return row;
  }

  /* ---------- 해시 공유 ---------- */
  function pickKeys(cfg) {
    if (cfg && cfg.keys && cfg.keys.length) {
      return cfg.keys.map(function (k) { return D.getElementById(k); }).filter(Boolean);
    }
    var seen = {};
    return $$('main input[id], main select[id], form input[id], form select[id]').filter(function (el) {
      var t = (el.type || '').toLowerCase();
      if (t === 'file' || t === 'password' || t === 'hidden' || el.disabled) return false;
      if (/^idb[-_]/.test(el.id)) return false;
      if (el.closest && el.closest('.idb')) return false;
      if (el.id === 'q' && el.type === 'search') return false;
      if (seen[el.id]) return false;
      seen[el.id] = 1;
      return true;
    });
  }

  function initShare(cfg, row) {
    var els = pickKeys(cfg);
    if (!els.length) return null;
    var byId = {};
    els.forEach(function (el) { byId[el.id] = el; });
    var defaults = {};
    els.forEach(function (el) { defaults[el.id] = cleanVal(el); });

    function state() {
      var o = {};
      els.forEach(function (el) {
        var v = cleanVal(el);
        if (v === '' || v.length > 90) return;
        if (v === defaults[el.id]) return;
        o[el.id] = v;
      });
      return o;
    }
    function qs(o) {
      return Object.keys(o).map(function (k) {
        return encodeURIComponent(k) + '=' + encodeURIComponent(o[k]);
      }).join('&');
    }
    function url(o) {
      var q = qs(o || state());
      return baseUrl() + (q ? '#' + q : '');
    }
    function write() {
      try {
        var q = qs(state());
        history.replaceState(null, '', location.pathname + location.search + (q ? '#' + q : ''));
      } catch (e) {}
    }
    var timer = 0;
    function schedule() {
      if (loading) return;
      clearTimeout(timer);
      timer = setTimeout(write, 350);
    }
    on(D, 'input', schedule);
    on(D, 'change', schedule);
    on(D, 'click', function () { setTimeout(schedule, 80); });

    var applied = 0, h = parseHash();
    Object.keys(h).forEach(function (k) {
      if (!byId[k]) return;
      if (setVal(byId[k], h[k])) {
        applied++;
        try {
          byId[k].dispatchEvent(new Event('input', { bubbles: true }));
          byId[k].dispatchEvent(new Event('change', { bubbles: true }));
        } catch (e) {}
      }
    });

    function summaryText() {
      var st = state(), cond = [], res = '';
      Object.keys(st).slice(0, 8).forEach(function (k) {
        var el = byId[k], lb = labelOf(el), v = st[k];
        if ((el.type || '') === 'checkbox') {
          if (v !== '1') return;
          cond.push(lb || k);
          return;
        }
        var unit = '';
        try {
          var u = el.parentNode && el.parentNode.querySelector && el.parentNode.querySelector('.unit');
          if (u) unit = (u.textContent || '').replace(/\s+/g, ' ').trim();
        } catch (e) {}
        cond.push((lb ? lb + ' ' : '') + v + (unit ? ' ' + unit : ''));
      });
      if (cfg && cfg.summary) {
        res = $$(cfg.summary).map(function (el) {
          return (el.textContent || '').replace(/\s+/g, ' ').trim();
        }).filter(Boolean).join(' · ');
      } else if (cfg && cfg.result) {
        var box = $(cfg.result);
        if (box) {
          /* innerText keeps block breaks, so labels and numbers don't run together */
          var raw = (box.innerText || box.textContent || '');
          var parts2 = raw.split(/\n+/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); })
            .filter(function (x) { return x && x.length < 120; }).slice(0, 6);
          res = parts2.join(' · ').slice(0, 260);
        }
      }
      var out = '[' + nm() + ']';
      out += ' ' + (cond.length ? cond.join(' · ') : T('기본값 그대로', 'default inputs'));
      if (res) out += ' → ' + res;
      return out + '\n' + url() + T('\n※ 링크를 열면 같은 조건으로 다시 계산됩니다.',
        '\nThe link recalculates the same inputs when opened.');
    }
    function copy(text, done) {
      function fallback() {
        try {
          var ta = D.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
          D.body.appendChild(ta);
          ta.select();
          var ok = D.execCommand && D.execCommand('copy');
          D.body.removeChild(ta);
          done(!!ok);
        } catch (e) { done(false); }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
      } else fallback();
    }

    if (!row) return { url: url, write: write, state: state, summaryText: summaryText };
    var bLink = D.createElement('button');
    bLink.type = 'button';
    bLink.className = 'laux-b';
    bLink.textContent = T('🔗 결과 링크 복사', '🔗 Copy result link');
    var bSum = D.createElement('button');
    bSum.type = 'button';
    bSum.className = 'laux-b';
    bSum.textContent = T('📋 요약 복사', '📋 Copy summary');
    var stEl = D.createElement('span');
    stEl.className = 'laux-st';
    stEl.setAttribute('role', 'status');
    stEl.setAttribute('aria-live', 'polite');
    var note = D.createElement('p');
    note.className = 'laux-note';
    note.textContent = T(
      '복사한 링크에는 입력한 조건이 주소의 # 뒤에 담깁니다. 서버로 전송되지 않습니다.',
      'The copied link carries your inputs after the # of the address. Nothing is sent to a server.');
    bLink.addEventListener('click', function () {
      write();
      copy(url(), function (ok) {
        stEl.textContent = ok ? T('링크를 복사했습니다.', 'Link copied.')
          : T('복사가 막혀 있습니다. 주소창의 주소를 복사해 주세요.', 'Copy blocked — copy the address bar link.');
        track('share_copy_click', { method: 'link' });
      });
    });
    bSum.addEventListener('click', function () {
      write();
      copy(summaryText(), function (ok) {
        stEl.textContent = ok ? T('요약을 복사했습니다.', 'Summary copied.') : T('복사가 막혀 있습니다.', 'Copy blocked.');
        track('share_copy_click', { method: 'summary' });
      });
    });
    row.appendChild(bLink);
    row.appendChild(bSum);
    row.appendChild(stEl);
    row.appendChild(note);
    if (cfg && cfg.hook) {
      var hb = $(cfg.hook);
      if (hb) hb.addEventListener('click', function (ev) {
        ev.preventDefault();
        bLink.click();
      });
    }
    loading = false;
    if (applied) setTimeout(write, 150);
    return { url: url, write: write, state: state, summaryText: summaryText };
  }

  /* ---------- 다음 단계 핸드오프 ---------- */
  function initNext(cfg, row) {
    if (!cfg || !cfg.href) return;
    var a = cfg.el ? $(cfg.el) : null;
    var created = false;
    if (!a) a = D.getElementById('looda-next');
    if (a && a.id !== 'looda-next') a.id = 'looda-next';
    if (!a) {
      a = D.createElement('a');
      a.className = 'laux-a';
      a.id = 'looda-next';
      try { a.href = cfg.href; } catch (e) {}
      a.textContent = T(cfg.label || '이어서 계산하기', cfg.label_en || 'Continue');
      if (row) row.insertBefore(a, row.querySelector('.laux-st') || null);
      else created = true;
    }
    function build() {
      try {
        var q = [];
        (cfg.map ? cfg.map.split(',') : []).forEach(function (pair) {
          pair = pair.trim();
          if (!pair) return;
          var kv = pair.split('>'), srcSpec = kv[0].trim(), dst = (kv[1] || kv[0]).trim();
          var mul = srcSpec.split('*'), v = 1, ok = true;
          mul.forEach(function (sid) {
            var el = D.getElementById(sid.trim());
            if (!el) { ok = false; return; }
            var x = parseFloat(cleanVal(el));
            if (isNaN(x)) { ok = false; return; }
            v = v * x;
          });
          if (!ok || !isFinite(v)) return;
          v = Math.round(v);
          if (!v) return;
          q.push(encodeURIComponent(dst) + '=' + encodeURIComponent(String(v)));
        });
        a.setAttribute('href', cfg.href + (q.length ? '#' + q.join('&') : ''));
      } catch (e) {}
    }
    build();
    W.LOODA_NEXT = build;
    a.addEventListener('click', function () {
      build();
      track('next_step_click', { to: cfg.href });
    });
    if (created) getRow(cfg) && getRow(cfg).appendChild(a);
    return a;
  }

  /* ---------- 기준·근거 블록 열람 추적 ---------- */
  function initBasis() {
    $$('details.basis').forEach(function (d) {
      d.addEventListener('toggle', function () { if (d.open) track('basis_open', {}); });
    });
  }

  /* ---------- 시작 ---------- */
  function boot() {
    try { injectCSS(); } catch (e) {}
    try {
      var list = readRecent();
      if (PAGE.key) list = recordRecent();
      $$('[data-looda-recent]').forEach(function (c) { renderRecent(c, list); });
    } catch (e) {}
    var row = null;
    try {
      var needsRow = PAGE.share || PAGE.next || PAGE.nextEl;
      if (needsRow) row = getRow(PAGE.row || PAGE.share || PAGE.next || {});
    } catch (e) {}
    try { if (PAGE.share) W.LOODA_SHARE = initShare(PAGE.share, row); else loading = false; } catch (e) { loading = false; }
    try { if (PAGE.next) initNext(PAGE.next, row); } catch (e) {}
    try { initBasis(); } catch (e) {}
  }
  function start() {
    boot();
    /* 데이터·결과를 늦게 그리는 페이지를 위해 load 뒤 한 번 더 맞춘다 */
    W.addEventListener('load', function () {
      if (PAGE.next && W.LOODA_NEXT) W.LOODA_NEXT();
    });
  }
  if (D.readyState === 'complete') start();
  else D.addEventListener('DOMContentLoaded', start);

  W.LOODA = W.LOODA || {};
  W.LOODA.recordRecent = recordRecent;
  W.LOODA.renderRecent = renderRecent;
})();

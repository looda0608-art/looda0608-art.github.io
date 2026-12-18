/* loodatools.com · generic KO/EN layer v20261218
   목적: 한국어로만 만든 툴 페이지에 ?lang=en / KO·EN 토글을 붙인다.
   사전(window.__I18N_DICT__)은 "한국어 문장 → 영어 문장"이며, 페이지의 정적 텍스트와
   스크립트 문자열 양쪽에서 같은 키를 쓴다(스크립트는 LT('한국어') 로 감싼다).
   - 언어 결정: ?lang=ko|en → localStorage('looda.lang') → 한국어
   - 영어 모드에서는 즉시 <html lang="en"> 으로 바꿔 CSS(퀵바 .ko/.en)까지 함께 전환
   - 토글은 헤더 아래에 KO/EN 칩으로 붙고, 누르면 저장 후 같은 URL의 ?lang= 로 새로 고친다
   - 한국어 모드인데 브라우저가 영어권이면 한 줄짜리 영어 안내를 띄운다(본문은 한국어 유지 → 검색 색인 안전)
   - 적용 실패는 조용히 넘어가고 페이지 계산은 그대로 둔다. */
(function () {
  'use strict';
  var D = document, W = window;
  var STORE = 'looda.lang';
  var DICT = W.__I18N_DICT__ || {};
  var HANGUL = /[\uac00-\ud7a3]/;

  function urlLang() {
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q === 'ko' || q === 'en') return q;
    } catch (e) {}
    return null;
  }
  function storeLang() {
    try {
      var s = localStorage.getItem(STORE);
      if (s === 'ko' || s === 'en') return s;
    } catch (e) {}
    return null;
  }
  function prefersEN() {
    try {
      var l = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'ko'];
      for (var i = 0; i < l.length; i++) {
        var s = String(l[i]).toLowerCase();
        if (s.indexOf('ko') === 0) return false;
        if (s.indexOf('en') === 0) return true;
      }
    } catch (e) {}
    return false;
  }

  var LANG = urlLang() || storeLang() || 'ko';
  var EN = LANG === 'en';
  W.I18N_LANG = LANG;
  W.I18N_EN = EN;

  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }

  /* 페이지 스크립트가 쓰는 번역 함수 */
  W.LT = function (ko) {
    if (!EN || ko == null) return ko;
    var s = String(ko);
    var v = DICT[s];
    if (v === undefined) v = DICT[norm(s)];
    if (v === undefined) return ko;
    /* 문자열 조각을 이어 붙이는 코드가 많아 앞뒤 공백은 그대로 살린다 */
    var lead = (s.match(/^\s*/) || [''])[0];
    var trail = (s.match(/\s*$/) || [''])[0];
    return lead + v + trail;
  };

  if (EN) {
    D.documentElement.lang = 'en';
    document.documentElement.setAttribute('data-i18n', 'en');
  }

  /* ---------- DOM 번역 ---------- */
  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 0 };
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];

  function translateText(root) {
    var walker = D.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode;
        if (!p || SKIP[p.nodeName] === 1) return NodeFilter.FILTER_REJECT;
        if (p.closest && p.closest('[data-i18n-ignore]')) return NodeFilter.FILTER_REJECT;
        return n.nodeValue && HANGUL.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var n;
    while ((n = walker.nextNode())) {
      var raw = n.nodeValue;
      var key = norm(raw);
      var en = DICT[key];
      if (en === undefined) continue;
      if (key === '') continue;
      var at = raw.indexOf(key);
      var head = at > 0 ? raw.slice(0, at) : '';
      var tail = at >= 0 ? raw.slice(at + key.length) : '';
      /* <code>…</code>입니다 처럼 인라인 요소 뒤에 바로 붙는 문장은 영어에서 한 칸 띄운다 */
      if (/^\s/.test(head) === false && at === 0) {
        var prev = n.previousSibling;
        if (prev && prev.nodeType === 1 && /[A-Za-z0-9)%]$/.test((prev.textContent || '').trim()) && /^[A-Za-z(]/.test(en)) {
          head = ' ';
        }
      }
      n.nodeValue = head + en + tail;
    }
  }

  function translateAttrs(root) {
    var els = root.querySelectorAll ? root.querySelectorAll('[placeholder],[title],[aria-label],[alt]') : [];
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.closest && el.closest('[data-i18n-ignore]')) continue;
      for (var a = 0; a < ATTRS.length; a++) {
        var v = el.getAttribute(ATTRS[a]);
        if (!v || !HANGUL.test(v)) continue;
        var en = DICT[norm(v)];
        if (en !== undefined) el.setAttribute(ATTRS[a], en);
      }
    }
  }

  function translateHead() {
    if (DICT['@title']) D.title = DICT['@title'];
    var md = D.querySelector('meta[name="description"]');
    if (md && DICT['@desc']) md.setAttribute('content', DICT['@desc']);
    var ogt = D.querySelector('meta[property="og:title"]');
    if (ogt && DICT['@title']) ogt.setAttribute('content', DICT['@title']);
    var ogd = D.querySelector('meta[property="og:description"]');
    if (ogd && DICT['@desc']) ogd.setAttribute('content', DICT['@desc']);
  }

  var pending = null;
  function fixOptions() {
    /* <option> 안의 .ko/.en span 은 CSS로 숨겨지지 않아 두 언어가 같이 보인다 → 한 언어만 남긴다 */
    var opts = D.querySelectorAll ? D.querySelectorAll('option') : [];
    for (var i = 0; i < opts.length; i++) {
      var o = opts[i];
      var ko = o.querySelector('.ko'), en = o.querySelector('.en');
      if (!ko && !en) continue;
      if (!o.hasAttribute('data-ko-text')) {
        o.setAttribute('data-ko-text', (ko ? ko.textContent : o.textContent).trim());
        o.setAttribute('data-en-text', en ? en.textContent.trim() : '');
      }
      var want = EN ? (o.getAttribute('data-en-text') || o.getAttribute('data-ko-text')) : o.getAttribute('data-ko-text');
      if (o.textContent.trim() !== want) o.textContent = want;
    }
  }

  function applyAll() {
    if (!D.body) return;
    try {
      fixOptions();
      if (!EN) return;
      translateHead();
      translateText(D.body);
      translateAttrs(D.body);
    } catch (e) {}
  }
  function schedule(nodes) {
    if (pending) return;
    pending = setTimeout(function () {
      pending = null;
      if (!nodes || !nodes.length) { applyAll(); return; }
      try {
        fixOptions();
        if (!EN) return;
        translateHead();
        for (var i = 0; i < nodes.length; i++) {
          var t = nodes[i];
          if (t.nodeType === 1) { translateText(t); translateAttrs(t); }
          else if (t.nodeType === 3 && t.parentNode && HANGUL.test(t.nodeValue || '')) {
            var p = t.parentNode;
            if (p.nodeName !== 'SCRIPT' && p.nodeName !== 'STYLE') translateText(p);
          }
        }
      } catch (e) {}
    }, 60);
  }

  /* ---------- 토글 ---------- */
  var CSS = '.i18n-sw{max-width:1140px;margin:10px auto 0;padding:0 16px;display:flex;justify-content:flex-end;align-items:center;gap:6px;font-family:inherit;box-sizing:border-box}' +
    '.i18n-sw .i18n-b{appearance:none;-webkit-appearance:none;border:1px solid rgba(128,138,152,.38);background:rgba(128,138,152,.08);color:inherit;font:inherit;font-size:12px;font-weight:800;line-height:1.2;padding:5px 11px;border-radius:999px;cursor:pointer;opacity:.85}' +
    '.i18n-sw .i18n-b[aria-pressed="true"]{border-color:currentColor;background:rgba(128,138,152,.22);opacity:1}' +
    '.i18n-sw .i18n-b:focus-visible{outline:2px solid currentColor;outline-offset:2px}' +
    '.i18n-sw .i18n-lb{font-size:11.5px;font-weight:700;opacity:.6;margin-right:2px}' +
    '.i18n-tip{max-width:1140px;margin:10px auto 0;padding:0 16px;box-sizing:border-box;font-family:inherit}' +
    '.i18n-tip>div{display:flex;gap:10px;align-items:center;flex-wrap:wrap;border:1px solid rgba(128,138,152,.38);border-radius:12px;padding:8px 12px;background:rgba(128,138,152,.08);font-size:13px;line-height:1.45}' +
    '.i18n-tip a{color:inherit;font-weight:800}' +
    '.i18n-tip button{appearance:none;border:0;background:transparent;color:inherit;font:inherit;font-size:18px;line-height:1;cursor:pointer;opacity:.6;padding:0 2px}' +
    '@media print{.i18n-sw,.i18n-tip{display:none}}';

  function goto(lang) {
    try { localStorage.setItem(STORE, lang); } catch (e) {}
    var p;
    try { p = new URLSearchParams(location.search); } catch (e) { p = null; }
    if (p) {
      if (lang === 'en') p.set('lang', 'en'); else p.delete('lang');
      var q = p.toString();
      location.href = location.pathname + (q ? '?' + q : '') + location.hash;
    } else {
      location.reload();
    }
  }

  function build() {
    if (!D.body) return;
    var st = D.createElement('style');
    st.id = 'i18n-css';
    st.textContent = CSS;
    (D.head || D.documentElement).appendChild(st);

    /* 페이지에 이미 있는 언어 버튼을 쓰고(기존 핸들러는 떼어낸다), 없으면 칩을 새로 붙인다 */
    /* KO/EN 두 버튼을 함께 가진 페이지는 자체 스위치가 있으니 건드리지 않는다 */
    if (D.getElementById('btnKo') && D.getElementById('btnEn')) { tip(D.body.firstChild ? D.body : D.body, null); return; }
    var trig = D.querySelector('#langBtn, .langbtn, #btnEn, #langSwitch');
    if (trig && trig.parentNode) {
      var c = trig.cloneNode(true);
      c.setAttribute('data-i18n-ignore', '');
      c.addEventListener('click', function () { goto(EN ? 'ko' : 'en'); });
      trig.parentNode.replaceChild(c, trig);
      if (/^(BUTTON)$/.test(c.tagName)) {
        c.textContent = EN ? '한국어' : 'EN';
        c.setAttribute('aria-label', EN ? '한국어로 보기' : 'View in English');
      }
      tip(c.parentNode, c);
      return;
    }

    if (D.getElementById('i18n-sw')) return;
    var sw = D.createElement('div');
    sw.className = 'i18n-sw';
    sw.id = 'i18n-sw';
    sw.setAttribute('data-i18n-ignore', '');
    sw.setAttribute('role', 'group');
    sw.setAttribute('aria-label', EN ? 'Language' : '언어');
    sw.innerHTML = '<span class="i18n-lb">' + (EN ? 'Language' : '언어') + '</span>' +
      '<button type="button" class="i18n-b" data-lang="ko" aria-pressed="' + (EN ? 'false' : 'true') + '">한국어</button>' +
      '<button type="button" class="i18n-b" data-lang="en" aria-pressed="' + (EN ? 'true' : 'false') + '">EN</button>';
    var host = D.querySelector('header');
    if (host && host.parentNode) host.parentNode.insertBefore(sw, host.nextSibling);
    else D.body.insertBefore(sw, D.body.firstChild);

    var bs = sw.querySelectorAll('.i18n-b');
    for (var i = 0; i < bs.length; i++) {
      bs[i].addEventListener('click', function () {
        if (this.getAttribute('aria-pressed') === 'true') return;
        goto(this.getAttribute('data-lang'));
      });
    }

    /* 영어권 방문자에게만 조용한 안내 (본문은 한국어 그대로 → 색인 언어 유지) */
    tip(sw.parentNode, sw);
  }

  function tip(parent, after) {
    if (EN || urlLang() || storeLang() || !prefersEN()) return;
    if (D.getElementById('i18n-tip')) return;
    var t = D.createElement('div');
    t.className = 'i18n-tip';
    t.id = 'i18n-tip';
    t.innerHTML = '<div><span>This tool is also available in English.</span>' +
      '<a href="#" id="i18n-tip-go">View in English →</a>' +
      '<button type="button" id="i18n-tip-x" aria-label="Dismiss">×</button></div>';
    if (after && after.nextSibling) parent.insertBefore(t, after.nextSibling);
    else parent.appendChild(t);
    t.querySelector('#i18n-tip-go').addEventListener('click', function (e) { e.preventDefault(); goto('en'); });
    t.querySelector('#i18n-tip-x').addEventListener('click', function () {
      try { localStorage.setItem(STORE, 'ko'); } catch (e) {}
      if (t.parentNode) t.parentNode.removeChild(t);
    });
  }

  /* ---------- 시작 ---------- */
  try {
    if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', applyAll);
    else applyAll();
    W.addEventListener('load', applyAll);
    if (W.MutationObserver) {
      new MutationObserver(function (recs) {
        var nodes = [];
        for (var i = 0; i < recs.length; i++) {
          if (recs[i].type === 'childList') {
            for (var j = 0; j < recs[i].addedNodes.length; j++) nodes.push(recs[i].addedNodes[j]);
          } else if (recs[i].type === 'characterData') nodes.push(recs[i].target);
        }
        schedule(nodes);
      }).observe(D.documentElement, { childList: true, subtree: true, characterData: true });
    }
  } catch (e) {}
  if (D.body) build();
  else D.addEventListener('DOMContentLoaded', build);
})();

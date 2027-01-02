/* LoodaTools · shared i18n + small helpers. No dependencies. */
(function () {
  'use strict';

  var STORE = 'looda.lang';
  var dict = window.PAGE_I18N || { ko: {}, en: {} };

  function fromUrl() {
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q === 'ko' || q === 'en') return q;
    } catch (e) {}
    return null;
  }
  function fromStore() {
    try {
      var s = localStorage.getItem(STORE);
      if (s === 'ko' || s === 'en') return s;
    } catch (e) {}
    return null;
  }
  function fromBrowser() {
    var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
    for (var i = 0; i < list.length; i++) {
      if (/^ko/i.test(String(list[i]))) return 'ko';
      if (/^en/i.test(String(list[i]))) return 'en';
    }
    return 'en';
  }

  /* 기본 언어 = 페이지의 <html lang>: 한국어 페이지는 ko(기존과 동일), /en/… 영문 페이지는 en.
     ?lang=en|ko 쿼리와 토글 저장값(localStorage)이 항상 우선. (2027-01-02 EN 미리보기 수리: /en/poe2-loot-filter/) */
  var lang = fromUrl() || fromStore() || (/^en/i.test(document.documentElement.lang || '') ? 'en' : 'ko');
  var listeners = [];

  function t(key) {
    var l = dict[lang] || {};
    if (l[key] != null) return l[key];
    if (dict.en && dict.en[key] != null) return dict.en[key];
    if (dict.ko && dict.ko[key] != null) return dict.ko[key];
    return key;
  }

  var KMC_EN = {
    tag: 'Kmong · automation service',
    title: 'Doing this photo work by hand every time?',
    desc: 'Product shots and thumbnails sized to spec, file names and numbers cleaned up — spreadsheet & automation help from ₩15,000, originals untouched.',
    btn: 'View on Kmong',
    link: 'All services'
  };

  function localizeBanner() {
    var kmc = document.querySelector('.kmc');
    if (!kmc) return;
    var tag = kmc.querySelector('.kmc-tag'), ttl = kmc.querySelector('.kmc-t'),
        d = kmc.querySelector('.kmc-d'), b = kmc.querySelector('.kmc-btn'), l = kmc.querySelector('.kmc-lnk');
    if (lang === 'en') {
      if (tag) tag.textContent = KMC_EN.tag;
      if (ttl) ttl.textContent = KMC_EN.title;
      if (d) d.textContent = KMC_EN.desc;
      if (b) b.innerHTML = KMC_EN.btn + ' <span aria-hidden="true">→</span>';
      if (l) l.textContent = KMC_EN.link;
      kmc.setAttribute('aria-label', 'Kmong service');
    }
  }


  /* --- 사이트 공통 «💡 원하는 툴 · 불편한 점» 배너(ideabox)를 한·영으로 맞춘다.
     마크업은 공통 배너(다른 페이지와 동일)를 그대로 두고, 이 페이지에서만 문구를 바꾼다. --- */
  var IDB_EN = {
    tag: '💡 Request a tool · report a problem',
    title: 'A calculator that is missing, or a step that blocked you — one line is enough',
    desc: 'No sign-in, sent anonymously · new tools come from these reports',
    ph: 'e.g. jeonse loan interest calculator / the result gets cut off',
    send: 'Send',
    link: 'Open the form'
  };
  var IDB_MSG = {
    '보내기': 'Send', '보내는 중…': 'Sending…',
    '접수됐습니다. 고맙습니다!': 'Received — thank you!',
    '한 줄만 적어 주세요.': 'Please write one line.'
  };

  function localizeIdeaBox() {
    var box = document.querySelector('.idb');
    if (!box) return;
    var tag = box.querySelector('.idb-tag'), ttl = box.querySelector('.idb-t'), d = box.querySelector('.idb-d'),
        inp = box.querySelector('#idb-q'), lnk = box.querySelector('.idb-lnk');
    function keep(el, key, val) {
      if (!el) return;
      if (el.dataset[key] == null) el.dataset[key] = key === 'origHtml' ? el.innerHTML : el.textContent;
      if (lang === 'en') {
        if (key === 'origHtml') el.innerHTML = val; else el.textContent = val;
      } else {
        if (key === 'origHtml') el.innerHTML = el.dataset[key]; else el.textContent = el.dataset[key];
      }
    }
    keep(tag, 'orig', IDB_EN.tag);
    keep(ttl, 'orig', IDB_EN.title);
    keep(d, 'origHtml', IDB_EN.desc);
    keep(lnk, 'orig', IDB_EN.link);
    keep(box.querySelector('.idb-rl'), 'orig', lang === 'en' ? 'One-line feedback' : null);
    if (!box.dataset.origAria) box.dataset.origAria = box.getAttribute('aria-label') || '';
    box.setAttribute('aria-label', lang === 'en' ? 'Request a tool or report a problem' : box.dataset.origAria);
    if (inp) {
      if (inp.dataset.origPh == null) inp.dataset.origPh = inp.getAttribute('placeholder') || '';
      inp.setAttribute('placeholder', lang === 'en' ? IDB_EN.ph : inp.dataset.origPh);
    }
    translateIdbNodes();
  }

  function translateIdbNodes() {
    if (lang !== 'en') return;
    var btn = document.getElementById('idb-btn'), ok = document.getElementById('idb-ok');
    if (btn) {
      var bt = (btn.textContent || '').trim();
      if (IDB_MSG[bt] && IDB_MSG[bt] !== bt) btn.textContent = IDB_MSG[bt];
    }
    if (ok) {
      var ot = (ok.textContent || '').trim();
      if (IDB_MSG[ot] && IDB_MSG[ot] !== ot) ok.textContent = IDB_MSG[ot];
    }
  }

  function watchIdeaBox() {
    var box = document.querySelector('.idb');
    if (!box || box.dataset.watched) return;
    box.dataset.watched = '1';
    try {
      new MutationObserver(function () { translateIdbNodes(); })
        .observe(box, { childList: true, characterData: true, subtree: true });
    } catch (e) {}
  }

  function apply() {
    document.documentElement.lang = lang;
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var k = nodes[i].getAttribute('data-i18n');
      var v = t(k);
      if (v) nodes[i].textContent = v;
    }
    var htmls = document.querySelectorAll('[data-i18n-html]');
    for (var j = 0; j < htmls.length; j++) {
      var hk = htmls[j].getAttribute('data-i18n-html');
      var hv = t(hk);
      if (hv) htmls[j].innerHTML = hv;
    }
    var phs = document.querySelectorAll('[data-i18n-placeholder]');
    for (var p = 0; p < phs.length; p++) {
      var pk = phs[p].getAttribute('data-i18n-placeholder');
      var pv = t(pk);
      if (pv) phs[p].setAttribute('placeholder', pv);
    }
    var ars = document.querySelectorAll('[data-i18n-aria]');
    for (var a = 0; a < ars.length; a++) {
      var ak = ars[a].getAttribute('data-i18n-aria');
      var av = t(ak);
      if (av) ars[a].setAttribute('aria-label', av);
    }
    var tit = document.querySelectorAll('[data-i18n-title]');
    for (var ti = 0; ti < tit.length; ti++) {
      var tk = tit[ti].getAttribute('data-i18n-title');
      var tv = t(tk);
      if (tv) tit[ti].setAttribute('title', tv);
    }
    if (dict[lang] && dict[lang]['meta-title']) document.title = dict[lang]['meta-title'];
    var desc = document.querySelector('meta[name="description"]');
    if (desc && dict[lang] && dict[lang]['meta-desc']) desc.setAttribute('content', dict[lang]['meta-desc']);
    var sw = document.querySelectorAll('.lang-btn');
    for (var s = 0; s < sw.length; s++) {
      sw[s].setAttribute('aria-pressed', sw[s].getAttribute('data-lang') === lang ? 'true' : 'false');
    }
    localizeBanner();
    localizeIdeaBox();
    watchIdeaBox();
  }

  function setLang(next) {
    if (next !== 'ko' && next !== 'en') return;
    lang = next;
    try { localStorage.setItem(STORE, next); } catch (e) {}
    apply();
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](next); } catch (e) { console.warn(e); }
    }
  }

  function onLang(fn) { listeners.push(fn); }

  function fmtBytes(n) {
    if (n == null || isNaN(n)) return '—';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  }

  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function fileToImage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { res({ img: img, url: url }); };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('IMAGE_DECODE')); };
      img.src = url;
    });
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise(function (res, rej) {
      canvas.toBlob(function (b) { b ? res(b) : rej(new Error('ENCODE_FAIL')); }, type, quality);
    });
  }

  function baseName(name) {
    return String(name || 'image').replace(/\.[^.]+$/, '');
  }

  function setupLangSwitch() {
    var btns = document.querySelectorAll('.lang-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () { setLang(this.getAttribute('data-lang')); });
    }
    apply();
  }

  window.Looda = {
    t: t, lang: function () { return lang; }, setLang: setLang, onLang: onLang,
    fmtBytes: fmtBytes, download: download, fileToImage: fileToImage,
    canvasToBlob: canvasToBlob, baseName: baseName
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupLangSwitch);
  } else {
    setupLangSwitch();
  }
})();

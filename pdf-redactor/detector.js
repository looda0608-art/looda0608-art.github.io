/*!
 * PdfDetector — pure pattern detection for the in-browser PDF Redactor.
 * No DOM, no network. Works in browsers (window.PdfDetector) and Node (module.exports).
 *
 * Input: text items shaped from pdf.js getTextContent() with viewport coordinates (scale 1):
 *   { str, x0, x1, yTop, yBottom, baseline }
 * Output: findings [{ type, text, x0, y0, x1, y1 }] in the same coordinate space.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PdfDetector = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TYPE_GROUPS = {
    common: ['email', 'card'],
    us: ['ssn', 'ein', 'phone', 'routing', 'account'],
    ko: ['rrn', 'phone_kr', 'brn', 'account_kr'],
  };

  var ALL_TYPES = [].concat(TYPE_GROUPS.common, TYPE_GROUPS.us, TYPE_GROUPS.ko);

  function normalizeChar(c) {
    var code = c.charCodeAt(0);
    if (code >= 0xff10 && code <= 0xff19) return String.fromCharCode(code - 0xff10 + 48); // full-width digits
    if (c === '\u2010' || c === '\u2011' || c === '\u2012' || c === '\u2013' || c === '\u2014' || c === '\u2212') return '-';
    if (c === '\u00a0' || c === '\u3000') return ' ';
    return c;
  }

  function digitsOf(s) {
    return s.replace(/[^0-9]/g, '');
  }

  function luhnValid(num) {
    if (!/^\d+$/.test(num)) return false;
    var sum = 0, alt = false;
    for (var i = num.length - 1; i >= 0; i--) {
      var n = num.charCodeAt(i) - 48;
      if (alt) { n *= 2; if (n > 9) n -= 9; }
      sum += n;
      alt = !alt;
    }
    return num.length >= 12 && sum % 10 === 0;
  }

  function abaValid(num) {
    if (!/^\d{9}$/.test(num)) return false;
    var w = [3, 7, 1, 3, 7, 1, 3, 7, 1], s = 0;
    for (var i = 0; i < 9; i++) s += (num.charCodeAt(i) - 48) * w[i];
    return s % 10 === 0;
  }

  function brnValid(num) {
    if (!/^\d{10}$/.test(num)) return false;
    var w = [1, 3, 7, 1, 3, 7, 1, 3, 5], s = 0;
    for (var i = 0; i < 9; i++) s += (num.charCodeAt(i) - 48) * w[i];
    s += Math.floor((num.charCodeAt(8) - 48) * 5 / 10);
    return (10 - (s % 10)) % 10 === (num.charCodeAt(9) - 48);
  }

  /**
   * Group text items into visual lines and build a per-character position map.
   */
  function buildLines(items) {
    var its = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it || typeof it.str !== 'string' || !it.str.length) continue;
      if (!it.str.trim().length) continue;
      its.push({
        str: it.str,
        x0: it.x0, x1: it.x1,
        yTop: it.yTop, yBottom: it.yBottom,
        baseline: it.baseline,
      });
    }
    its.sort(function (a, b) { return a.baseline - b.baseline || a.x0 - b.x0; });

    var lines = [];
    for (var k = 0; k < its.length; k++) {
      var itm = its[k];
      var h = Math.max(1, itm.yBottom - itm.yTop);
      var best = null, bestDiff = Infinity;
      for (var j = 0; j < lines.length; j++) {
        var L = lines[j];
        var diff = Math.abs(L.baseline - itm.baseline);
        var tol = Math.max(2.2, Math.min(h, L.height) * 0.45);
        if (diff <= tol && diff < bestDiff) { best = L; bestDiff = diff; }
      }
      if (!best) {
        best = { baseline: itm.baseline, height: h, items: [] };
        lines.push(best);
      }
      best.items.push(itm);
      if (h > best.height) best.height = h;
    }
    lines.sort(function (a, b) { return a.baseline - b.baseline; });

    var out = [];
    for (var li = 0; li < lines.length; li++) {
      var line = lines[li];
      line.items.sort(function (a, b) { return a.x0 - b.x0; });
      var text = '', chars = [], prev = null;
      for (var n = 0; n < line.items.length; n++) {
        var item = line.items[n];
        var s = item.str;
        var w = Math.max(0, item.x1 - item.x0);
        // Insert a synthetic space when the horizontal gap between items is word-sized.
        if (prev) {
          var gap = item.x0 - prev.x1;
          var spaceSize = Math.max(0.9, Math.min(line.height, prev.yBottom - prev.yTop) * 0.18);
          if (gap > spaceSize && text.length && text.charAt(text.length - 1) !== ' ') {
            text += ' ';
            chars.push({
              ch: ' ',
              x0: prev.x1, x1: prev.x1 + gap,
              yTop: Math.min(prev.yTop, item.yTop), yBottom: Math.max(prev.yBottom, item.yBottom),
            });
          }
        }
        var len = s.length;
        for (var ci = 0; ci < len; ci++) {
          var cx0 = item.x0 + (w * ci) / len;
          var cx1 = item.x0 + (w * (ci + 1)) / len;
          text += normalizeChar(s.charAt(ci));
          chars.push({ ch: text.charAt(text.length - 1), x0: cx0, x1: cx1, yTop: item.yTop, yBottom: item.yBottom });
        }
        prev = item;
      }
      var trimmed = text.replace(/\s+$/, '');
      if (trimmed.length) out.push({ text: trimmed, chars: chars.slice(0, trimmed.length), baseline: line.baseline, height: line.height });
    }
    return out;
  }

  function boxFor(line, start, end) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (var i = start; i < end && i < line.chars.length; i++) {
      var c = line.chars[i];
      if (c.ch === ' ' && i !== start && i !== end - 1) continue;
      if (c.x0 < x0) x0 = c.x0;
      if (c.x1 > x1) x1 = c.x1;
      if (c.yTop < y0) y0 = c.yTop;
      if (c.yBottom > y1) y1 = c.yBottom;
    }
    if (!isFinite(x0)) return null;
    return { x0: x0, y0: y0, x1: x1, y1: y1 };
  }

  function pushFinding(out, line, start, end, type) {
    // trim surrounding whitespace from the span
    var t = line.text;
    while (start < end && /\s/.test(t.charAt(start))) start++;
    while (end > start && /\s/.test(t.charAt(end - 1))) end--;
    if (end <= start) return;
    var b = boxFor(line, start, end);
    if (!b) return;
    out.push({
      type: type,
      text: t.slice(start, end),
      x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1,
    });
  }

  function overlapRatio(a, b) {
    var ix = Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0));
    var iy = Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    var inter = ix * iy;
    if (!inter) return 0;
    var areaA = Math.max(1e-6, (a.x1 - a.x0) * (a.y1 - a.y0));
    var areaB = Math.max(1e-6, (b.x1 - b.x0) * (b.y1 - b.y0));
    return inter / Math.min(areaA, areaB);
  }

  function dedupe(findings) {
    var keep = [];
    for (var i = 0; i < findings.length; i++) {
      var f = findings[i], dup = false;
      for (var j = 0; j < findings.length; j++) {
        if (i === j) continue;
        var o = findings[j];
        if (overlapRatio(f, o) < 0.72) continue;
        if (o.x1 - o.x0 > f.x1 - f.x0 + 0.5) { dup = true; break; }
        if (Math.abs((o.x1 - o.x0) - (f.x1 - f.x0)) <= 0.5 && j < i) { dup = true; break; }
      }
      if (!dup) keep.push(f);
    }
    return keep;
  }

  /**
   * Run every enabled preset against the lines of ONE page.
   * Returns findings with page coords (unpadded).
   */
  function detect(lines, enabledTypes) {
    var enabled = {};
    var list = enabledTypes && enabledTypes.length ? enabledTypes : ALL_TYPES;
    for (var e = 0; e < list.length; e++) enabled[list[e]] = true;
    var out = [];

    for (var li = 0; li < lines.length; li++) {
      var line = lines[li];
      var t = line.text;
      var m;

      // ---------- Common: email ----------
      if (enabled.email) {
        var reEmail = /[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)+/g;
        while ((m = reEmail.exec(t))) pushFinding(out, line, m.index, m.index + m[0].length, 'email');
      }

      // ---------- Common: card numbers (Luhn) ----------
      if (enabled.card) {
        var reCard = /\b\d(?:[ \-]?\d){12,18}\b/g;
        while ((m = reCard.exec(t))) {
          var raw = m[0];
          var dig = digitsOf(raw);
          var separated = /[ \-]/.test(raw);
          if (dig.length < 13 || dig.length > 19) continue;
          if (!separated && dig.length !== 16) continue;
          if (!luhnValid(dig)) continue;
          pushFinding(out, line, m.index, m.index + raw.length, 'card');
        }
      }

      // ---------- US: SSN ----------
      if (enabled.ssn) {
        var reSsn = /(?<!\d)(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}(?!\d)/g;
        while ((m = reSsn.exec(t))) pushFinding(out, line, m.index, m.index + m[0].length, 'ssn');
        var reSsnCtx = /\b(?:SSN|Social\s+Security(?:\s+(?:Number|No\.?))?)\s*(?:No\.?|Number|#)?\s*[:#]?\s*(\d{9})(?!\d)/gi;
        while ((m = reSsnCtx.exec(t))) {
          var sd = m[1];
          if (/^(?:000|666|9\d\d)/.test(sd)) continue;
          var so = m[0].lastIndexOf(sd);
          pushFinding(out, line, m.index + so, m.index + so + sd.length, 'ssn');
        }
      }

      // ---------- US: EIN ----------
      if (enabled.ein) {
        var reEin = /(?<!\d)\d{2}-\d{7}(?!\d)/g;
        while ((m = reEin.exec(t))) pushFinding(out, line, m.index, m.index + m[0].length, 'ein');
        var reEinCtx = /\bEIN\b\s*(?:No\.?|Number|#)?\s*[:#]?\s*(\d{2}-?\d{7})(?!\d)/gi;
        while ((m = reEinCtx.exec(t))) {
          var eo = m[0].lastIndexOf(m[1]);
          pushFinding(out, line, m.index + eo, m.index + eo + m[1].length, 'ein');
        }
      }

      // ---------- US: phone ----------
      if (enabled.phone) {
        var reUsPhone = /(?<![\d-])(?:\+?1[ .\-]?)?(?:\(\d{3}\)[ .\-]?|\d{3}[ .\-])\d{3}[ .\-]\d{4}(?![\d-])/g;
        while ((m = reUsPhone.exec(t))) pushFinding(out, line, m.index, m.index + m[0].length, 'phone');
        var reIntlPhone = /(?<![\d])\+\d{1,3}[ .\-]?\(?\d{1,4}\)?(?:[ .\-]?\d{2,4}){2,3}(?!\d)/g;
        while ((m = reIntlPhone.exec(t))) {
          if (digitsOf(m[0]).length >= 8 && digitsOf(m[0]).length <= 15) pushFinding(out, line, m.index, m.index + m[0].length, 'phone');
        }
      }

      // ---------- US: routing (ABA) ----------
      if (enabled.routing) {
        var reRouteCtx = /(?:routing(?:\s*(?:number|no\.?|#|transit))?|aba|rtn|transit)\D{0,25}(\d{9})(?!\d)/gi;
        while ((m = reRouteCtx.exec(t))) {
          var ro = m[0].lastIndexOf(m[1]);
          pushFinding(out, line, m.index + ro, m.index + ro + 9, 'routing');
        }
        if (/(?:routing|aba|rtn|transit|wire|direct\s*deposit|банк|bank)/i.test(t)) {
          var re9 = /(?<!\d)\d{9}(?!\d)/g;
          while ((m = re9.exec(t))) {
            if (abaValid(m[0]) && !/^routing/i.test(t)) pushFinding(out, line, m.index, m.index + 9, 'routing');
          }
        }
      }

      // ---------- US: account number (context) ----------
      if (enabled.account) {
        var reAcct = /\b(?:account(?:\s*(?:number|no\.?|#))?|acct\.?|a\/c|acc(?:t)?\.?\s*(?:no\.?|#))\s*[:#]?\s*(\d[\d\- ]{2,22}\d)/gi;
        while ((m = reAcct.exec(t))) {
          var ao = m[0].lastIndexOf(m[1]);
          if (digitsOf(m[1]).length >= 4) pushFinding(out, line, m.index + ao, m.index + ao + m[1].length, 'account');
        }
      }

      // ---------- Korea: RRN (주민등록번호) ----------
      if (enabled.rrn) {
        var reRrn = /(?<!\d)\d{6}[- ][1-8]\d{6}(?!\d)/g;
        while ((m = reRrn.exec(t))) pushFinding(out, line, m.index, m.index + m[0].length, 'rrn');
        var reRrnCtx = /(?:주민(?:\s*등록)?\s*번호|주민번호|외국인\s*등록\s*번호)\D{0,10}(\d{6}[- ]?\d{7})(?!\d)/g;
        while ((m = reRrnCtx.exec(t))) {
          var qo = m[0].lastIndexOf(m[1]);
          pushFinding(out, line, m.index + qo, m.index + qo + m[1].length, 'rrn');
        }
      }

      // ---------- Korea: phone ----------
      if (enabled.phone_kr) {
        var reKrPhone = /(?<!\d)(?:01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}|0\d{1,2}[-.\s]\d{3,4}[-.\s]\d{4})(?!\d)/g;
        while ((m = reKrPhone.exec(t))) {
          if (digitsOf(m[0]).length < 9) continue;
          pushFinding(out, line, m.index, m.index + m[0].length, 'phone_kr');
        }
        var reKrPhoneCtx = /(?:연락처|전화(?:번호)?|휴대폰(?:번호)?|핸드폰(?:번호)?|tel\.?|phone)\s*[:.]?\s*(01[016789]\d{7,8})(?!\d)/gi;
        while ((m = reKrPhoneCtx.exec(t))) {
          var po = m[0].lastIndexOf(m[1]);
          pushFinding(out, line, m.index + po, m.index + po + m[1].length, 'phone_kr');
        }
      }

      // ---------- Korea: business registration number ----------
      if (enabled.brn) {
        var reBrn = /(?<!\d)\d{3}-\d{2}-\d{5}(?!\d)/g;
        var brnCtx = /사업자\s*(?:등록)?\s*번호/.test(t);
        while ((m = reBrn.exec(t))) {
          if (brnCtx || brnValid(digitsOf(m[0]))) pushFinding(out, line, m.index, m.index + m[0].length, 'brn');
        }
        var reBrnCtx = /사업자\s*(?:등록)?\s*번호\s*[:：]?\s*(\d{3}[- ]?\d{2}[- ]?\d{5})(?!\d)/g;
        while ((m = reBrnCtx.exec(t))) {
          var bo = m[0].lastIndexOf(m[1]);
          pushFinding(out, line, m.index + bo, m.index + bo + m[1].length, 'brn');
        }
      }

      // ---------- Korea: bank account ----------
      if (enabled.account_kr) {
        var reAcctKr = /(?:계좌(?:\s*번호)?|입금\s*계좌|출금\s*계좌|예금\s*계좌|송금\s*계좌|은행)\s*(?:번호)?\s*[:：]?\s*(\d[\d\- ]{4,24}\d)/g;
        while ((m = reAcctKr.exec(t))) {
          var ko = m[0].lastIndexOf(m[1]);
          var val = m[1];
          if (digitsOf(val).length < 6) continue;
          pushFinding(out, line, m.index + ko, m.index + ko + val.length, 'account_kr');
        }
      }
    }

    return dedupe(out);
  }

  return {
    TYPE_GROUPS: TYPE_GROUPS,
    ALL_TYPES: ALL_TYPES,
    buildLines: buildLines,
    detect: detect,
    luhnValid: luhnValid,
    abaValid: abaValid,
    brnValid: brnValid,
  };
});

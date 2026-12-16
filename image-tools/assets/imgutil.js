/* LoodaTools · image tools core — EXIF/metadata reader, HEIC decode, ZIP. No dependencies.
   Loaded after assets/common.js. Exposes window.ImgUtil. */
(function () {
  'use strict';
  var L = window.Looda;
  var BASE = (function () {
    try { var s = document.currentScript; if (s && s.src) return new URL('.', s.src).href; } catch (e) {}
    return new URL('../assets/', location.href).href;
  })();
  var VENDOR_HEIC = new URL('../vendor/heic2any.min.js', BASE).href;

  /* =====================================================================
     1. EXIF / metadata reader (JPEG · PNG · WebP · HEIF)
     ===================================================================== */

  var T_MAKE = 0x010F, T_MODEL = 0x0110, T_ORIENT = 0x0112, T_SOFTWARE = 0x0131,
      T_DATETIME = 0x0132, T_ARTIST = 0x013B, T_COPYRIGHT = 0x8298,
      T_EXIF_PTR = 0x8769, T_GPS_PTR = 0x8825, T_IFD1_PTR = 0x0001;

  var IFD0_NAMES = {
    0x0100: 'ImageWidth', 0x0101: 'ImageLength', 0x0102: 'BitsPerSample', 0x0103: 'Compression',
    0x0106: 'PhotometricInterpretation', 0x010E: 'ImageDescription', 0x010F: 'Make', 0x0110: 'Model',
    0x0111: 'StripOffsets', 0x0112: 'Orientation', 0x0115: 'SamplesPerPixel', 0x011A: 'XResolution',
    0x011B: 'YResolution', 0x011C: 'PlanarConfiguration', 0x0128: 'ResolutionUnit', 0x0131: 'Software',
    0x0132: 'DateTime', 0x013B: 'Artist', 0x013E: 'WhitePoint', 0x013F: 'PrimaryChromaticities',
    0x0211: 'YCbCrCoefficients', 0x0213: 'YCbCrPositioning', 0x0214: 'ReferenceBlackWhite',
    0x8298: 'Copyright', 0x8769: 'ExifIFDPointer', 0x8825: 'GPSInfoIFDPointer', 0x9C9B: 'XPTitle',
    0x9C9C: 'XPComment', 0x9C9D: 'XPAuthor', 0x9C9E: 'XPKeywords', 0x9C9F: 'XPSubject'
  };
  var EXIF_NAMES = {
    0x829A: 'ExposureTime', 0x829D: 'FNumber', 0x8822: 'ExposureProgram', 0x8827: 'ISOSpeedRatings',
    0x9000: 'ExifVersion', 0x9003: 'DateTimeOriginal', 0x9004: 'DateTimeDigitized',
    0x9010: 'OffsetTime', 0x9011: 'OffsetTimeOriginal', 0x9101: 'ComponentsConfiguration',
    0x9102: 'CompressedBitsPerPixel', 0x9201: 'ShutterSpeedValue', 0x9202: 'ApertureValue',
    0x9203: 'BrightnessValue', 0x9204: 'ExposureBiasValue', 0x9205: 'MaxApertureValue',
    0x9207: 'MeteringMode', 0x9208: 'LightSource', 0x9209: 'Flash', 0x920A: 'FocalLength',
    0x9214: 'SubjectArea', 0x927C: 'MakerNote', 0x9286: 'UserComment', 0x9287: 'SubSecTime',
    0x9290: 'SubSecTimeOriginal', 0xA000: 'FlashpixVersion', 0xA001: 'ColorSpace',
    0xA002: 'PixelXDimension', 0xA003: 'PixelYDimension', 0xA20E: 'FocalPlaneXResolution',
    0xA20F: 'FocalPlaneYResolution', 0xA210: 'FocalPlaneResolutionUnit', 0xA217: 'SensingMethod',
    0xA300: 'FileSource', 0xA301: 'SceneType', 0xA401: 'CustomRendered', 0xA402: 'ExposureMode',
    0xA403: 'WhiteBalance', 0xA406: 'SceneCaptureType', 0xA40A: 'Sharpness', 0xA430: 'CameraOwnerName',
    0xA431: 'BodySerialNumber', 0xA432: 'LensSpecification', 0xA433: 'LensMake', 0xA434: 'LensModel',
    0xA435: 'LensSerialNumber', 0xA460: 'CompositeImage', 0xA500: 'Gamma'
  };
  var GPS_NAMES = {
    0x0000: 'GPSVersionID', 0x0001: 'GPSLatitudeRef', 0x0002: 'GPSLatitude', 0x0003: 'GPSLongitudeRef',
    0x0004: 'GPSLongitude', 0x0005: 'GPSAltitudeRef', 0x0006: 'GPSAltitude', 0x0007: 'GPSTimeStamp',
    0x0008: 'GPSSatellites', 0x0009: 'GPSStatus', 0x000A: 'GPSMeasureMode', 0x000C: 'GPSSpeedRef',
    0x001D: 'GPSDateStamp', 0x001F: 'GPSHPositioningError'
  };

  var TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };

  function decU8(b, s) { return new TextDecoder('utf-8').decode(b.subarray(s)); }
  function cleanStr(s) {
    return String(s).replace(/\u0000+$/g, '').replace(/^\u0000+/, '').replace(/\s+/g, ' ').trim();
  }

  /* --- read one IFD and return {tags: [{tag, type, value}], next} --- */
  function readIfd(dv, tiff, off, end) {
    var le = dv.getUint16(tiff, false) === 0x4949;
    var u16 = function (o) { return dv.getUint16(o, le); };
    var u32 = function (o) { return dv.getUint32(o, le); };
    var out = { tags: [], next: 0 };
    if (off + 2 > end) return out;
    var n = u16(off);
    if (n > 400) return out;                       // corrupt guard
    for (var i = 0; i < n; i++) {
      var e = off + 2 + i * 12;
      if (e + 12 > end) break;
      var tag = u16(e), type = u16(e + 2), count = u32(e + 4);
      var size = (TYPE_SIZE[type] || 1) * count;
      var vOff = size <= 4 ? e + 8 : tiff + u32(e + 8);
      if (vOff + size > end || vOff < tiff) { out.tags.push({ tag: tag, type: type, value: null, count: count }); continue; }
      var v = null;
      try {
        if (type === 2) v = cleanStr(decU8(new Uint8Array(dv.buffer, dv.byteOffset + vOff, size), 0));
        else if (type === 7) v = size > 32 ? null : bytesToText(dv, vOff, size);
        else if (type === 1 || type === 6) v = count === 1 ? dv.getUint8(vOff) : readArr(dv, vOff, count, 1, le, false);
        else if (type === 3) v = count === 1 ? u16(vOff) : readArr(dv, vOff, count, 2, le, false);
        else if (type === 8) v = count === 1 ? dv.getInt16(vOff, le) : readArr(dv, vOff, count, 2, le, true);
        else if (type === 4) v = count === 1 ? u32(vOff) : readArr(dv, vOff, count, 4, le, false);
        else if (type === 9) v = count === 1 ? dv.getInt32(vOff, le) : readArr(dv, vOff, count, 4, le, true);
        else if (type === 5 || type === 10) {
          var arr = [];
          for (var k = 0; k < count; k++) {
            var num = type === 5 ? u32(vOff + k * 8) : dv.getInt32(vOff + k * 8, le);
            var den = type === 5 ? u32(vOff + k * 8 + 4) : dv.getInt32(vOff + k * 8 + 4, le);
            arr.push(den ? num / den : 0);
          }
          v = count === 1 ? arr[0] : arr;
        } else if (type === 11 || type === 12) {
          v = count === 1 ? (type === 11 ? dv.getFloat32(vOff, le) : dv.getFloat64(vOff, le)) : null;
        }
      } catch (err) { v = null; }
      out.tags.push({ tag: tag, type: type, value: v, count: count, bytes: size });
    }
    var nx = off + 2 + n * 12;
    if (nx + 4 <= end) out.next = u32(nx);
    return out;
  }

  function readArr(dv, off, count, sz, le, signed) {
    var a = [];
    for (var i = 0; i < count && i < 64; i++) {
      a.push(sz === 1 ? dv.getUint8(off + i) : sz === 2
        ? (signed ? dv.getInt16(off + i * 2, le) : dv.getUint16(off + i * 2, le))
        : (signed ? dv.getInt32(off + i * 4, le) : dv.getUint32(off + i * 4, le)));
    }
    return a;
  }
  function bytesToText(dv, off, size) {
    var b = new Uint8Array(dv.buffer, dv.byteOffset + off, size);
    // UserComment: first 8 bytes are a charset code
    if (size > 8) {
      var head = String.fromCharCode(b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]);
      if (/^(ASCII|UNICODE|JIS|0{8})/.test(head)) {
        if (head === 'UNICODE') {
          var s = '';
          for (var i = 8; i + 1 < size; i += 2) {
            var c = dv.getUint16(off + i, false);
            if (!c) break;
            s += String.fromCharCode(c);
          }
          return cleanStr(s);
        }
        b = b.subarray(8);
      }
    }
    return cleanStr(decU8(b, 0));
  }

  /* --- parse the TIFF block: returns {values, gps, tags, orientation} --- */
  function parseTiff(dv, tiff, end) {
    var res = { values: {}, gps: null, tags: 0, orientation: 1, names: [], makerNote: false };
    var ifd0 = readIfd(dv, tiff, tiff + dv.getUint32(tiff + 4, dv.getUint16(tiff, false) === 0x4949), end);
    var exifOff = 0, gpsOff = 0, ifd1Off = 0;
    ifd0.tags.forEach(function (t) {
      res.tags++;
      var nm = IFD0_NAMES[t.tag];
      if (nm) { res.names.push(nm); if (t.value != null && nm !== 'ExifIFDPointer' && nm !== 'GPSInfoIFDPointer') res.values[nm] = t.value; }
      if (t.tag === T_EXIF_PTR && typeof t.value === 'number') exifOff = t.value;
      if (t.tag === T_GPS_PTR && typeof t.value === 'number') gpsOff = t.value;
      if (t.tag === T_IFD1_PTR && typeof t.value === 'number') ifd1Off = t.value;
      if (t.tag === T_ORIENT && typeof t.value === 'number') res.orientation = t.value;
    });
    if (exifOff) {
      var ex = readIfd(dv, tiff, tiff + exifOff, end);
      ex.tags.forEach(function (t) {
        res.tags++;
        var nm = EXIF_NAMES[t.tag];
        if (t.tag === 0x927C) { res.makerNote = true; return; }
        if (nm) { res.names.push(nm); if (t.value != null) res.values[nm] = t.value; }
      });
    }
    if (gpsOff) {
      var gp = readIfd(dv, tiff, tiff + gpsOff, end);
      var g = {};
      gp.tags.forEach(function (t) {
        res.tags++;
        var nm = GPS_NAMES[t.tag];
        if (nm) { res.names.push(nm); if (t.value != null) g[nm] = t.value; }
      });
      res.gps = g; res.gpsTagCount = gp.tags.length;
    }
    if (ifd1Off) { try { res.tags += readIfd(dv, tiff, tiff + ifd1Off, end).tags.length; } catch (e) {} }
    return res;
  }

  /* --- JPEG segments --- */
  function parseJpeg(bytes, res) {
    var i = 2;
    while (i + 4 <= bytes.length) {
      if (bytes[i] !== 0xFF) { i++; continue; }
      var m = bytes[i + 1];
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
      if (m === 0xD9 || m === 0xDA) break;
      var len = (bytes[i + 2] << 8) | bytes[i + 3];
      if (len < 2) break;
      var start = i + 4, stop = i + 2 + len;
      if (stop > bytes.length) stop = bytes.length;
      var head = '';
      for (var h = 0; h < 12 && start + h < stop; h++) head += String.fromCharCode(bytes[start + h]);
      if (m === 0xE1) {
        if (head.slice(0, 6) === 'Exif\u0000\u0000') {
          res.blocks.push({ name: 'APP1 · EXIF', size: len });
          res.exifCount++;
          var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
          var t = parseTiff(dv, start + 6, stop);
          mergeExif(res, t);
        } else if (head.indexOf('http') === 0) {
          res.blocks.push({ name: 'APP1 · XMP', size: len });
          res.xmp = true;
        } else {
          res.blocks.push({ name: 'APP1', size: len });
        }
      } else if (m === 0xE2) {
        if (head.indexOf('ICC_PROFILE') === 0) {
          res.blocks.push({ name: 'APP2 · ICC 색상 프로파일', size: len });
          res.icc = true;
        } else { res.blocks.push({ name: 'APP2', size: len }); }
      } else if (m === 0xED || m === 0xEC) {
        res.blocks.push({ name: 'APP13 · IPTC', size: len }); res.iptc = true;
      } else if (m === 0xEE) {
        res.blocks.push({ name: 'APP14 · Adobe', size: len });
      } else if (m === 0xFE) {
        res.blocks.push({ name: 'COM · 주석', size: len }); res.comments++;
      } else if (m >= 0xE0 && m <= 0xEF) {
        res.blocks.push({ name: 'APP' + (m - 0xE0), size: len });
      }
      i = stop;
    }
  }

  function mergeExif(res, t) {
    Object.keys(t.values).forEach(function (k) { res.values[k] = t.values[k]; });
    res.tags += t.tags;
    res.exifTagCount = (res.exifTagCount || 0) + t.tags;
    if (t.gps) res.gps = t.gps;
    if (t.orientation) res.orientation = t.orientation;
    if (t.makerNote) res.makerNote = true;
  }

  /* --- PNG chunks --- */
  function parsePng(bytes, res) {
    var i = 8;
    while (i + 12 <= bytes.length) {
      var len = ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
      var type = String.fromCharCode(bytes[i + 4], bytes[i + 5], bytes[i + 6], bytes[i + 7]);
      var data = i + 8;
      if (len > bytes.length) break;
      if (type === 'eXIf') {
        res.blocks.push({ name: 'eXIf · EXIF', size: len });
        res.exifCount++;
        var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
        var tiff = data;
        var sig = String.fromCharCode(bytes[data], bytes[data + 1], bytes[data + 2], bytes[data + 3]);
        if (sig === 'Exif') tiff = data + 6;
        mergeExif(res, parseTiff(dv, tiff, Math.min(bytes.length, data + len)));
      } else if (type === 'iCCP') { res.blocks.push({ name: 'iCCP · 색상 프로파일', size: len }); res.icc = true; }
      else if (type === 'tEXt' || type === 'zTXt' || type === 'iTXt') { res.blocks.push({ name: type + ' · 텍스트', size: len }); res.textChunks++; }
      else if (type === 'tIME') { res.blocks.push({ name: 'tIME · 수정시각', size: len }); res.textChunks++; }
      else if (type === 'pHYs') { res.blocks.push({ name: 'pHYs · 해상도', size: len }); }
      else if (type === 'IEND') break;
      i = data + len + 4;
    }
  }

  /* --- WebP RIFF --- */
  function parseWebp(bytes, res) {
    var i = 12;
    while (i + 8 <= bytes.length) {
      var type = String.fromCharCode(bytes[i], bytes[i + 1], bytes[i + 2], bytes[i + 3]);
      var len = (bytes[i + 4] | (bytes[i + 5] << 8) | (bytes[i + 6] << 16) | (bytes[i + 7] << 24)) >>> 0;
      var data = i + 8;
      if (len > bytes.length) break;
      if (type === 'EXIF') {
        res.blocks.push({ name: 'EXIF', size: len });
        res.exifCount++;
        var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
        var tiff = data;
        if (String.fromCharCode(bytes[data], bytes[data + 1], bytes[data + 2], bytes[data + 3]) === 'Exif') tiff = data + 6;
        mergeExif(res, parseTiff(dv, tiff, Math.min(bytes.length, data + len)));
      } else if (type === 'XMP ') { res.blocks.push({ name: 'XMP', size: len }); res.xmp = true; }
      else if (type === 'ICCP') { res.blocks.push({ name: 'ICCP', size: len }); res.icc = true; }
      i = data + len + (len % 2);
    }
  }

  /* --- HEIF (ISOBMFF) --- */
  function boxes(bytes, start, end) {
    var list = [], i = start;
    while (i + 8 <= end) {
      var size = ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
      var type = String.fromCharCode(bytes[i + 4], bytes[i + 5], bytes[i + 6], bytes[i + 7]);
      var hdr = 8;
      if (size === 1) {
        if (i + 16 > end) break;
        var hi = ((bytes[i + 8] << 24) | (bytes[i + 9] << 16) | (bytes[i + 10] << 8) | bytes[i + 11]) >>> 0;
        var lo = ((bytes[i + 12] << 24) | (bytes[i + 13] << 16) | (bytes[i + 14] << 8) | bytes[i + 15]) >>> 0;
        size = hi * 4294967296 + lo; hdr = 16;
      } else if (size === 0) { size = end - i; }
      if (size < hdr || i + size > end) break;
      list.push({ type: type, start: i, body: i + hdr, end: i + size });
      i += size;
    }
    return list;
  }
  function findBox(list, type) {
    for (var i = 0; i < list.length; i++) if (list[i].type === type) return list[i];
    return null;
  }
  function u32be(bytes, o) { return ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0; }

  function parseHeif(bytes, res) {
    var top = boxes(bytes, 0, bytes.length);
    var meta = findBox(top, 'meta');
    if (!meta) { res.container = 'HEIF'; return; }
    var kids = boxes(bytes, meta.body + 4, meta.end);      // meta is a FullBox
    // primary item
    var pitm = findBox(kids, 'pitm');
    // item info → item_ID → item_type
    var types = {}, names = {};
    var iinf = findBox(kids, 'iinf');
    if (iinf) {
      var p = iinf.body;
      var ver = bytes[p];
      p += 4;
      var count = ver === 0 ? ((bytes[p] << 8) | bytes[p + 1]) : u32be(bytes, p);
      p += ver === 0 ? 2 : 4;
      var infes = boxes(bytes, p, iinf.end);
      infes.forEach(function (b) {
        if (b.type !== 'infe') return;
        var q = b.body, v = bytes[q];
        q += 4;
        var id;
        if (v >= 3) { id = u32be(bytes, q); q += 4; } else { id = (bytes[q] << 8) | bytes[q + 1]; q += 2; }
        q += 2;                                            // item_protection_index
        if (v >= 2) { types[id] = String.fromCharCode(bytes[q], bytes[q + 1], bytes[q + 2], bytes[q + 3]); q += 4; }
        var nm = '';
        while (q < b.end && bytes[q] !== 0) { nm += String.fromCharCode(bytes[q]); q++; }
        if (nm) names[id] = nm;
      });
    }
    // item locations
    var locs = {};
    var iloc = findBox(kids, 'iloc');
    if (iloc) {
      var r = iloc.body, v2 = bytes[r];
      r += 4;
      var offSize = bytes[r] >> 4, lenSize = bytes[r] & 0xF, baseSize = bytes[r + 1] >> 4, idxSize = bytes[r + 1] & 0xF;
      r += 2;
      var n = v2 < 2 ? ((bytes[r] << 8) | bytes[r + 1]) : u32be(bytes, r);
      r += v2 < 2 ? 2 : 4;
      var readN = function (size) {
        var val = 0;
        for (var k = 0; k < size; k++) val = val * 256 + bytes[r + k];
        r += size;
        return val;
      };
      for (var ii = 0; ii < n && r < iloc.end; ii++) {
        var id2 = v2 < 2 ? ((bytes[r] << 8) | bytes[r + 1]) : u32be(bytes, r);
        r += v2 < 2 ? 2 : 4;
        if (v2 >= 1) { r += 2; }                            // construction_method
        r += 2;                                             // data_reference_index
        var baseOff = readN(baseSize);
        var ec = (bytes[r] << 8) | bytes[r + 1]; r += 2;
        var extents = [];
        for (var e = 0; e < ec; e++) {
          if (v2 >= 1 && idxSize) readN(idxSize);
          var off = readN(offSize), l = readN(lenSize);
          extents.push({ off: baseOff + off, len: l });
        }
        locs[id2] = extents;
      }
    }
    var exifId = null, primaryId = null, xmpId = null;
    if (pitm) {
      var pp = pitm.body + 4;
      primaryId = bytes[pitm.body] === 0 ? ((bytes[pp] << 8) | bytes[pp + 1]) : u32be(bytes, pp);
    }
    Object.keys(types).forEach(function (id) {
      if (types[id] === 'Exif') exifId = Number(id);
      if (types[id] === 'mime' && /xmp$/i.test(names[id] || '')) xmpId = Number(id);
    });

    var exifBytes = null;
    if (exifId && locs[exifId]) {
      exifBytes = collect(bytes, locs[exifId]);
    } else if (exifId) {
      res.blocks.push({ name: 'HEIC · EXIF 항목(위치 미확인)', size: 0 });
      res.exifCount++;
    }
    if (xmpId && locs[xmpId]) {
      res.blocks.push({ name: 'HEIC · XMP', size: 0 });
      res.xmp = true;
    }
    if (exifBytes && exifBytes.length > 8) {
      res.blocks.push({ name: 'HEIC · EXIF 항목', size: exifBytes.length });
      res.exifCount++;
      var off4 = u32be(exifBytes, 0);
      var tiffAt = 4 + off4;
      if (String.fromCharCode(exifBytes[tiffAt], exifBytes[tiffAt + 1]) !== 'II' &&
          String.fromCharCode(exifBytes[tiffAt], exifBytes[tiffAt + 1]) !== 'MM') tiffAt = 4;
      var dv2 = new DataView(exifBytes.buffer, 0, exifBytes.length);
      try { mergeExif(res, parseTiff(dv2, tiffAt, exifBytes.length)); } catch (e) { res.error = String(e); }
    }
    // other boxes worth naming
    if (findBox(kids, 'idat')) res.blocks.push({ name: 'HEIC · idat', size: 0 });
    if (findBox(kids, 'iprp')) { /* colour info; not personal */ }
  }

  function collect(bytes, extents) {
    var total = 0;
    extents.forEach(function (x) { total += x.len; });
    if (!total) return null;
    var out = new Uint8Array(total), at = 0;
    for (var i = 0; i < extents.length; i++) {
      var s = extents[i].off, l = extents[i].len;
      if (s + l > bytes.length) l = Math.max(0, bytes.length - s);
      out.set(bytes.subarray(s, s + l), at);
      at += l;
    }
    return out;
  }

  function readMeta(buffer) {
    var bytes = new Uint8Array(buffer);
    var res = {
      container: 'unknown', blocks: [], values: {}, tags: 0, exifTagCount: 0,
      gps: null, orientation: 1, exifCount: 0, xmp: false, icc: false, iptc: false,
      comments: 0, textChunks: 0, makerNote: false, error: null
    };
    if (!bytes.length) return res;
    try {
      if (bytes[0] === 0xFF && bytes[1] === 0xD8) { res.container = 'JPEG'; parseJpeg(bytes, res); }
      else if (bytes[0] === 0x89 && bytes[1] === 0x50) { res.container = 'PNG'; parsePng(bytes, res); }
      else if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57 && bytes[9] === 0x45) { res.container = 'WEBP'; parseWebp(bytes, res); }
      else if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
        var brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
        res.container = /^avi[fs]$/.test(brand) ? 'AVIF' : 'HEIF';
        parseHeif(bytes, res);
      }
      else if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) { res.container = 'GIF'; }
      else if (bytes[0] === 0x42 && bytes[1] === 0x4D) { res.container = 'BMP'; }
    } catch (e) { res.error = String(e && e.message || e); }
    res.hasAny = res.exifCount > 0 || res.blocks.length > 0;
    return res;
  }

  function gpsDecimal(gps) {
    if (!gps) return null;
    function toDec(v, ref) {
      if (!v || !v.length) return null;
      var d = v[0] || 0, m = v[1] || 0, s = v[2] || 0;
      var out = d + m / 60 + s / 3600;
      if (ref === 'S' || ref === 'W') out = -out;
      return out;
    }
    var lat = toDec(gps.GPSLatitude, gps.GPSLatitudeRef);
    var lon = toDec(gps.GPSLongitude, gps.GPSLongitudeRef);
    if (lat == null || lon == null) return null;
    return {
      lat: lat, lon: lon,
      alt: typeof gps.GPSAltitude === 'number' ? gps.GPSAltitude * (gps.GPSAltitudeRef === 1 ? -1 : 1) : null,
      date: gps.GPSDateStamp || null,
      time: Array.isArray(gps.GPSTimeStamp) ? gps.GPSTimeStamp.map(function (x) { return Math.round(x); }) : null
    };
  }

  /* =====================================================================
     2. Decoding (HEIC aware)
     ===================================================================== */

  var HEIC_EXT = /\.(heic|heif|hif)$/i;
  var heicLoading = null;

  function isHeic(file) {
    var n = (file && file.name) || '';
    var ty = (file && file.type) || '';
    return /^image\/hei[cf]/i.test(ty) || HEIC_EXT.test(n);
  }

  function loadHeicLib() {
    if (window.heic2any) return Promise.resolve(window.heic2any);
    if (heicLoading) return heicLoading;
    heicLoading = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = VENDOR_HEIC;
      s.onload = function () { window.heic2any ? res(window.heic2any) : rej(new Error('HEIC_LIB_EMPTY')); };
      s.onerror = function () { heicLoading = null; rej(new Error('HEIC_LIB_FAIL')); };
      document.head.appendChild(s);
    });
    return heicLoading;
  }

  function heicToJpeg(file) {
    return loadHeicLib().then(function (heic2any) {
      return heic2any({ blob: file, toType: 'image/jpeg', quality: 0.96, multiple: false });
    }).then(function (r) {
      return Array.isArray(r) ? r[0] : r;
    });
  }

  function loadImg(blob) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.decoding = 'sync';
      img.onload = function () {
        var ready = img.decode ? img.decode().catch(function () {}) : Promise.resolve();
        ready.then(function () { res({ img: img, url: url }); });
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('DECODE_FAIL')); };
      img.src = url;
    });
  }

  /* Decode any supported photo into an <img> that is already upright
     (browsers apply the EXIF orientation of <img> by default). */
  async function decode(file) {
    var viaHeic = false;
    var blob = file;
    if (isHeic(file)) { blob = await heicToJpeg(file); viaHeic = true; }
    try {
      var r = await loadImg(blob);
      return { img: r.img, url: r.url, w: r.img.naturalWidth, h: r.img.naturalHeight, viaHeic: viaHeic, blob: blob };
    } catch (e) {
      if (!viaHeic) {
        // last resort: try the HEIC decoder even when the type did not look like HEIC
        try {
          var jb = await heicToJpeg(file);
          var r2 = await loadImg(jb);
          return { img: r2.img, url: r2.url, w: r2.img.naturalWidth, h: r2.img.naturalHeight, viaHeic: true, blob: jb };
        } catch (e2) { /* fall through */ }
      }
      throw e;
    }
  }

  function release(dec) {
    if (dec && dec.url) { try { URL.revokeObjectURL(dec.url); } catch (e) {} }
  }

  /* =====================================================================
     3. Canvas / encoding helpers
     ===================================================================== */

  function fitSize(w, h, maxDim) {
    if (!maxDim || (w <= maxDim && h <= maxDim)) return { w: w, h: h, scaled: false };
    var s = maxDim / Math.max(w, h);
    return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)), scaled: true };
  }

  function drawTo(img, w, h, type, bg) {
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d');
    if (type !== 'image/png') {
      ctx.fillStyle = bg || '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return cv;
  }

  function encode(canvas, type, quality) {
    return new Promise(function (res, rej) {
      canvas.toBlob(function (b) { b ? res(b) : rej(new Error('ENCODE_FAIL')); }, type, quality);
    });
  }

  /* Encode and make sure the browser really produced the requested format.
     Safari silently falls back to PNG for image/webp, which would leave a
     .webp file that is actually a PNG — so fail loudly instead. */
  function encodeAs(canvas, type, quality) {
    return encode(canvas, type, quality).then(function (b) {
      var got = (b && b.type) || '';
      if (got && got !== type) {
        var e = new Error('ENC_UNSUPPORTED');
        e.actual = got;
        throw e;
      }
      return b;
    });
  }

  var encodeCache = {};
  function canEncode(type) {
    if (encodeCache[type] != null) return encodeCache[type];
    var ok = false;
    try {
      var c = document.createElement('canvas');
      c.width = c.height = 2;
      c.getContext('2d').fillRect(0, 0, 2, 2);
      var d = c.toDataURL(type);
      ok = d.indexOf('data:' + type) === 0;
    } catch (e) { ok = false; }
    encodeCache[type] = ok;
    return ok;
  }

  function extOfType(type) {
    if (/webp/i.test(type)) return 'webp';
    if (/png/i.test(type)) return 'png';
    if (/avif/i.test(type)) return 'avif';
    return 'jpg';
  }

  /* =====================================================================
     4. ZIP (store, no compression, no library)
     ===================================================================== */
  function crc32(bytes) {
    if (!crc32.table) {
      crc32.table = new Uint32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
        crc32.table[n] = c >>> 0;
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = crc32.table[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function dosTime(d) { return ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() / 2)) & 0xFFFF; }
  function dosDate(d) { return (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF; }

  async function zipStore(entries) {
    var enc = new TextEncoder();
    var chunks = [], central = [], offset = 0, now = new Date();
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var nameBytes = enc.encode(e.name);
      var data = new Uint8Array(await e.blob.arrayBuffer());
      var crc = crc32(data);
      var lh = new Uint8Array(30 + nameBytes.length);
      var dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, 0, true); dv.setUint16(10, dosTime(now), true); dv.setUint16(12, dosDate(now), true);
      dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
      dv.setUint16(26, nameBytes.length, true); dv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);
      chunks.push(lh, data);

      var ch = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime(now), true); cv.setUint16(14, dosDate(now), true);
      cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      central.push(ch);
      offset += lh.length + data.length;
    }
    var cdSize = central.reduce(function (a, b) { return a + b.length; }, 0);
    var eocd = new Uint8Array(22);
    var ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
    central.forEach(function (c) { chunks.push(c); });
    chunks.push(eocd);
    return new Blob(chunks, { type: 'application/zip' });
  }

  /* =====================================================================
     5. misc
     ===================================================================== */
  function uniqueName(n, used) {
    if (!used[n]) { used[n] = 1; return n; }
    used[n]++;
    return n.replace(/(\.[^.]+)$/, '-' + used[n] + '$1');
  }

  function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }

  window.ImgUtil = {
    readMeta: readMeta, gpsDecimal: gpsDecimal, isHeic: isHeic,
    loadHeicLib: loadHeicLib, decode: decode, release: release,
    fitSize: fitSize, drawTo: drawTo, encode: encode, encodeAs: encodeAs, canEncode: canEncode,
    extOfType: extOfType, zipStore: zipStore, uniqueName: uniqueName, tick: tick
  };
})();

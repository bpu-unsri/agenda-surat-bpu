/* Tiruan layanan Apps Script di memori. Dipakai MODE DEMO dan uji otomatis - bukan dipakai server asli. */
(function (g) {
  'use strict';
  const K = [], H0 = [];
  (function () { let n = 2, c = 0; const frac = x => ((x - Math.floor(x)) * 4294967296) | 0; while (c < 64) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; } if (p) { if (c < 8) H0.push(frac(Math.pow(n, 1 / 2))); K.push(frac(Math.pow(n, 1 / 3))); c++; } n++; } })();
  function sha256(b) {
    const l = b.length, n = ((l + 8) >> 6) + 1, w = new Int32Array(n * 16), h = H0.slice(), m = new Int32Array(64);
    for (let i = 0; i < l; i++) w[i >> 2] |= b[i] << (24 - (i % 4) * 8);
    w[l >> 2] |= 0x80 << (24 - (l % 4) * 8); w[n * 16 - 1] = l * 8;
    const r = (x, s) => (x >>> s) | (x << (32 - s));
    for (let o = 0; o < w.length; o += 16) {
      let [a, b2, c, d, e, f, gg, hh] = h;
      for (let i = 0; i < 64; i++) {
        m[i] = i < 16 ? w[o + i] : (m[i - 16] + (r(m[i - 15], 7) ^ r(m[i - 15], 18) ^ (m[i - 15] >>> 3)) + m[i - 7] + (r(m[i - 2], 17) ^ r(m[i - 2], 19) ^ (m[i - 2] >>> 10))) | 0;
        const t1 = (hh + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & gg)) + K[i] + m[i]) | 0;
        const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b2) ^ (a & c) ^ (b2 & c))) | 0;
        hh = gg; gg = f; f = e; e = (d + t1) | 0; d = c; c = b2; b2 = a; a = (t1 + t2) | 0;
      }
      [a, b2, c, d, e, f, gg, hh].forEach((v, i) => h[i] = (h[i] + v) | 0);
    }
    const out = []; h.forEach(v => out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255)); return out;
  }
  const utf8 = s => Array.from(new TextEncoder().encode(s));
  const byte = x => typeof x === 'string' ? utf8(x) : Array.from(x, v => v & 255);
  const tanda = a => a.map(v => v > 127 ? v - 256 : v);
  const hmac = (nilai, kunci) => { let k = byte(kunci); if (k.length > 64) k = sha256(k); const i = [], o = []; for (let j = 0; j < 64; j++) { i.push((k[j] || 0) ^ 0x36); o.push((k[j] || 0) ^ 0x5c); } return sha256(o.concat(sha256(i.concat(byte(nilai))))); };
  const b64 = x => { const b = byte(x); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.slice(i, i + 8192)); return btoa(s); };
  const unb64 = s => { const t = atob(String(s).replace(/-/g, '+').replace(/_/g, '/')); const a = new Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return tanda(a); };

  g.BuatGas = function (awal, opsi) {
    opsi = opsi || {};
    const S = awal || { props: {}, ss: {}, drive: { folder: {}, file: {} }, trigger: [], n: 0 };
    const hit = { baca: 0, tulis: 0 }, cache = new Map(), log = [];
    let kunciDipegang = false;
    const uid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
    const id = a => a + '_' + (++S.n) + '_' + uid().slice(0, 18).replace(/-/g, '');
    const sheet = t => ({
      getLastRow() { for (let i = t.rows.length - 1; i >= 0; i--) if ((t.rows[i] || []).some(v => v !== '' && v != null)) return i + 1; return 0; },
      getLastColumn() { return t.rows.reduce((m, r) => Math.max(m, r ? r.length : 0), 0); },
      getMaxRows: () => t.maxRows, getMaxColumns: () => 26, setFrozenRows() { },
      insertRowsAfter(_, n) { t.maxRows += n; },
      getDataRange() { return this.getRange(1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); },
      getRange(r, c, nr, nc) {
        nr = nr || 1; nc = nc || 1;
        if (r < 1 || c < 1 || nr < 1 || nc < 1 || r + nr - 1 > t.maxRows) throw new Error('Rentang di luar tab: ' + [r, c, nr, nc, t.maxRows]);
        const rg = {
          getValues() { hit.baca++; return Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const v = (t.rows[r - 1 + i] || [])[c - 1 + j]; return v === undefined ? '' : v; })); },
          setValues(v) {
            hit.tulis++;
            if (v.length !== nr || v.some(x => x.length !== nc)) throw new Error('Ukuran data tidak cocok dengan rentang.');
            v.forEach((row, i) => { const y = r - 1 + i; while (t.rows.length <= y) t.rows.push([]); row.forEach((x, j) => t.rows[y][c - 1 + j] = typeof x === 'string' && x[0] === "'" ? x.slice(1) : x); });
            return rg;
          },
          clearContent() { for (let i = 0; i < nr; i++) if (t.rows[r - 1 + i]) for (let j = 0; j < nc; j++) t.rows[r - 1 + i][c - 1 + j] = ''; return rg; },
          setNumberFormat: () => rg, setFontWeight: () => rg
        };
        return rg;
      }
    });
    const ss = i => { const d = S.ss[i]; if (!d) throw new Error('Spreadsheet tidak ditemukan.'); return { getId: () => i, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + i, getSheetByName: n => d[n] ? sheet(d[n]) : null, insertSheet: n => sheet(d[n] = { rows: [], maxRows: 1000 }) }; };
    const newBlob = (data, mime, nama) => ({ getBytes: () => tanda(byte(data)), getDataAsString: () => new TextDecoder().decode(new Uint8Array(byte(data))), getContentType: () => mime, getName: () => nama });
    const iter = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
    const folder = i => ({
      getId: () => i,
      createFolder: n => { const j = id('fld'); S.drive.folder[j] = { nama: n, induk: i }; return folder(j); },
      getFoldersByName: n => iter(Object.keys(S.drive.folder).filter(j => S.drive.folder[j].induk === i && S.drive.folder[j].nama === n).map(folder)),
      createFile: blob => { const j = id('file'); S.drive.file[j] = { nama: blob.getName(), mime: blob.getContentType(), b64: b64(blob.getBytes()), induk: i }; return berkas(j); }
    });
    const berkas = i => ({ getId: () => i, getUrl: () => 'https://drive.google.com/file/d/' + i, moveTo() { return this; }, setTrashed(v) { (S.drive.file[i] || {}).sampah = v; }, makeCopy: () => berkas(i), getBlob: () => { const f = S.drive.file[i]; if (!f) throw new Error('Berkas tidak ada.'); return newBlob(unb64(f.b64), f.mime, f.nama); } });
    const sc = {
      get: k => { const x = cache.get(k); return x && x.e > Date.now() ? x.v : null; },
      put: (k, v, ttl) => { if (String(v).length > 100 * 1024) throw new Error('Nilai cache terlalu besar'); cache.set(k, { v: String(v), e: Date.now() + (ttl || 600) * 1000 }); },
      remove: k => cache.delete(k), removeAll: a => a.forEach(k => cache.delete(k)),
      getAll: a => a.reduce((o, k) => { const v = sc.get(k); if (v != null) o[k] = v; return o; }, {}),
      putAll: (o, ttl) => Object.keys(o).forEach(k => sc.put(k, o[k], ttl))
    };
    const properti = {
      getProperties: () => Object.assign({}, S.props), getProperty: k => k in S.props ? S.props[k] : null,
      setProperty: (k, v) => { S.props[k] = String(v); }, setProperties: o => Object.keys(o).forEach(k => S.props[k] = String(o[k])), deleteProperty: k => { delete S.props[k]; }
    };
    const gas = {
      S, hit, log, cache,
      PropertiesService: { getScriptProperties: () => properti },
      CacheService: { getScriptCache: () => sc },
      LockService: { getScriptLock: () => ({ tryLock: () => { if (kunciDipegang) throw new Error('LOCK bersarang'); return kunciDipegang = true; }, releaseLock: () => { kunciDipegang = false; } }) },
      SpreadsheetApp: { flush() { }, openById: ss, create: () => { const i = id('ss'); S.ss[i] = {}; return ss(i); } },
      DriveApp: { createFolder: n => { const j = id('fld'); S.drive.folder[j] = { nama: n }; return folder(j); }, getFolderById: folder, getFileById: berkas },
      ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
      Session: { getEffectiveUser: () => ({ getEmail: () => opsi.email || 'pemilik@demo.id' }), getScriptTimeZone: () => 'Asia/Jakarta' },
      ScriptApp: { getProjectTriggers: () => S.trigger.map(h => ({ getHandlerFunction: () => h })), newTrigger: h => { const t = { timeBased: () => t, everyMinutes: () => t, everyDays: () => t, atHour: () => t, create: () => S.trigger.push(h) }; return t; } },
      Logger: { log: s => log.push(String(s)) },
      UrlFetchApp: { fetch: (url, o) => { const r = (opsi.fetch || (() => [500, '{}']))(url, o || {}); return { getResponseCode: () => r[0], getContentText: () => r[1] }; } },
      Utilities: {
        DigestAlgorithm: { SHA_256: 'sha', MD5: 'md5' }, Charset: { UTF_8: 'utf8' },
        getUuid: uid, sleep() { },
        computeDigest: (_, s) => tanda(sha256(byte(s))),
        computeHmacSha256Signature: (v, k) => tanda(hmac(v, k)),
        base64Encode: b64, base64EncodeWebSafe: x => b64(x).replace(/\+/g, '-').replace(/\//g, '_'),
        base64Decode: unb64, base64DecodeWebSafe: unb64, newBlob,
        formatDate: (d, _, f) => { const x = new Date(d.getTime() + 7 * 3600e3).toISOString(), t = x.slice(0, 10); return f === 'yyyy-MM-dd' ? t : f.indexOf("'T'") > -1 ? x.slice(0, 19) : t.slice(8) + '/' + t.slice(5, 7) + ' ' + x.slice(11, 16); }
      }
    };
    return gas;
  };
})(typeof window !== 'undefined' ? window : globalThis);

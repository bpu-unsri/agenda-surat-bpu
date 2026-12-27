/* Inti: utilitas, klien API, lapisan data (SWR + batch + prefetch), router instan, kerangka aplikasi. */
'use strict';
const CFG = window.CONFIG || {};
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jeda = ms => new Promise(r => setTimeout(r, ms));
function debounce(fn, ms) { let t; return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); }; }
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const tglPendek = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? +m[3] + ' ' + BLN[m[2] - 1] + ' ' + m[1] : '-'; };
const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const selisihHari = s => Math.round((Date.parse(s) - Date.parse(hariIni())) / 864e5);
const lalu = iso => { const d = (Date.now() - Date.parse(iso + '+07:00')) / 60000; return d < 1 ? 'baru saja' : d < 60 ? Math.floor(d) + ' menit lalu' : d < 1440 ? Math.floor(d / 60) + ' jam lalu' : d < 2880 ? 'Kemarin, ' + iso.slice(11, 16) : tglPendek(iso); };
function chipSifat(s) { return s === 'Rahasia' ? `<span class="chip c-conf">${ik('gembok')}Rahasia</span>` : `<span class="chip ${s === 'Segera' ? 'c-urg' : s === 'Penting' ? 'c-warn' : ''}">${esc(s || 'Biasa')}</span>`; }
function chipStatus(s) { const k = { Baru: 'c-in', Didisposisi: 'c-conf', Diproses: 'c-warn', Selesai: 'c-out', Terkirim: 'c-out', Arsip: 'c-in', Draf: '' }[s] || ''; return `<span class="chip ${k}">${esc(s)}</span>`; }
function chipBatas(d) {
  if (d.status === 'Selesai') return `<span class="chip c-out">Selesai</span>`;
  const n = selisihHari(d.batas_waktu);
  if (n < 0) return `<span class="chip c-dng">Lewat ${-n} hari</span>`;
  if (n <= 1) return `<span class="chip c-warn">${n ? 'Besok' : 'Hari ini'}</span>`;
  return `<span class="chip c-out">${n} hari lagi</span>`;
}

/* ---------- simpanan peramban (aman bila diblokir) ---------- */
const Simpan = {
  get(k, sesi) { try { return JSON.parse((sesi ? sessionStorage : localStorage).getItem(k)); } catch (e) { return null; } },
  set(k, v, sesi) { try { (sesi ? sessionStorage : localStorage).setItem(k, JSON.stringify(v)); } catch (e) { } },
  del(k, sesi) { try { (sesi ? sessionStorage : localStorage).removeItem(k); } catch (e) { } }
};

/* ---------- UI kecil ---------- */
function toast(pesan, jenis) {
  if (!pesan) return;
  const d = document.createElement('div'); d.textContent = pesan; if (jenis === 'bad') d.className = 'bad';
  $$('#toast div').slice(0, -1).forEach(x => x.remove());   // paling banyak 2 pesan
  $('#toast').appendChild(d); setTimeout(() => d.remove(), jenis === 'bad' ? 6000 : 3200);
}
function lembar(html, pasang) {
  const l = document.createElement('div'); l.className = 'lapis';
  l.innerHTML = `<div class="lembar" role="dialog" aria-modal="true">${html}</div>`;
  const tutup = () => l.remove();
  l.addEventListener('click', e => { if (e.target === l || e.target.closest('[data-tutup]')) tutup(); });
  document.body.appendChild(l);
  if (pasang) pasang(l.firstElementChild, tutup);
  return { el: l.firstElementChild, tutup };
}
function judulLembar(t) { return `<div class="baris antara" style="margin-bottom:12px"><h2>${esc(t)}</h2><button class="ikonbtn" data-tutup aria-label="Tutup">${ik('x')}</button></div>`; }
function yakin(pesan, ok, bahaya) {
  return new Promise(res => {
    const l = lembar(`<p style="margin-bottom:16px">${esc(pesan)}</p><div class="g2"><button class="btn" data-n>Batal</button><button class="btn ${bahaya ? 'bahaya' : 'utama'}" data-y>${esc(ok || 'Ya')}</button></div>`);
    $('[data-n]', l.el).onclick = () => { l.tutup(); res(false); };
    $('[data-y]', l.el).onclick = () => { l.tutup(); res(true); };
  });
}
/* tombol menunjukkan proses seketika & tidak bisa diklik ganda */
async function sibuk(btn, fn) {
  if (!btn) return fn();
  if (btn.disabled) return;
  const h = btn.innerHTML; btn.disabled = true; btn.textContent = 'Memproses…';
  try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = h; }
}

/* ---------- klien API ---------- */
const BACA = {}; 'auth.boot dash.data masuk.list keluar.list surat.detail disp.list notif.list notif.inapp keluar.pratinjau berkas.ambil pengguna.list atur.ambil log.list ai.list ai.katalog gedung.daftar'.split(' ').forEach(a => BACA[a] = 1);
class ApiError extends Error { constructor(code, message, fields) { super(message || 'Terjadi kesalahan.'); this.code = code || 'SERVER'; this.fields = fields; } }
let muatJalan = 0;
function progres(n) { muatJalan += n; $('#progres').className = muatJalan > 0 ? 'jalan' : ''; }

const API = {
  token: Simpan.get('as_token') || '',
  demo: !CFG.GAS_URL,
  async _kirim(req, o, coba) {
    if (this.demo) return Demo.post(req);
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), o.batasMs || 45000);
    const bolehUlang = BACA[req.action] || req.action === 'batch';
    try {
      const r = await fetch(CFG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const teks = await r.text();
      let res; try { res = JSON.parse(teks); } catch (e) { throw new Error('Respons server tidak dikenali. Periksa URL /exec dan akses "Anyone".'); }
      if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) { await jeda(700 * (coba + 1)); return this._kirim(req, o, coba + 1); }
      return res;
    } catch (e) {
      if (bolehUlang && coba < 2) { await jeda(600 * (coba + 1)); return this._kirim(req, o, coba + 1); }
      // aksi TULIS tidak pernah diulang otomatis: bisa saja sudah tersimpan di server
      throw new ApiError('JARINGAN', e.name === 'AbortError' ? 'Server tidak merespons. Periksa dulu apakah data sudah tersimpan sebelum mencoba lagi.' : 'Tidak dapat terhubung ke server. ' + (BACA[req.action] ? '' : 'Periksa dulu apakah data sudah tersimpan.'));
    } finally { clearTimeout(t); }
  },
  async panggil(action, payload, o) {
    o = o || {};
    const req = { action, token: this.token, payload: Object.assign({}, payload) };
    if (o.sesudah) req.payload._sesudah = o.sesudah;
    if (!o.diam) progres(1);
    let res;
    try { res = await this._kirim(req, o, 0); } finally { if (!o.diam) progres(-1); }
    if (res.tokenBaru) this.setToken(res.tokenBaru);
    if (res.nq > 0) kurasNotif();
    if (!res.ok) {
      const er = res.error || {};
      if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
      throw new ApiError(er.code, er.message, er.fields);
    }
    if (!BACA[action] && action !== 'batch') Data.setelahTulis(o.sesudah, res.sesudah);
    return res;
  },
  setToken(t) { this.token = t; t ? Simpan.set('as_token', t) : Simpan.del('as_token'); }
};
const kurasNotif = debounce(() => API.panggil('notif.kuras', {}, { diam: true }).catch(() => { }), 600);

/* ---------- lapisan data ---------- */
const Data = {
  c: {}, inflight: {}, epoch: 0, antre: null, SEGAR: 30000,
  kunci: (a, p) => a + '|' + JSON.stringify(p || {}),
  lihat(a, p) { const e = this.c[this.kunci(a, p)]; return e ? e.d : undefined; },
  perluSegar(a, p) { const e = this.c[this.kunci(a, p)]; return !e || e.basi || Date.now() - e.t > this.SEGAR; },
  ambil(a, p, paksa) {
    const k = this.kunci(a, p), e = this.c[k];
    if (e && !paksa && !e.basi && Date.now() - e.t <= this.SEGAR) return Promise.resolve(e.d);
    if (this.inflight[k]) return this.inflight[k];
    const ep = this.epoch;
    const pr = this._antre(a, p).then(d => {
      if (this.inflight[k] === pr) delete this.inflight[k];
      if (ep === this.epoch) { this.c[k] = { d, t: Date.now() }; this.simpanSesi(); }
      return d;
    }, er => { if (this.inflight[k] === pr) delete this.inflight[k]; throw er; });
    this.inflight[k] = pr; return pr;
  },
  _antre(a, p) {
    return new Promise((ok, gagal) => {
      if (!this.antre) { this.antre = []; setTimeout(() => this._kirimAntre(), 0); }
      this.antre.push({ a, p, ok, gagal });
    });
  },
  _kirimAntre() {
    const q = this.antre; this.antre = null;
    while (q && q.length) {
      const paket = q.splice(0, 10);
      if (paket.length === 1) { const j = paket[0]; API.panggil(j.a, j.p, { diam: true }).then(r => j.ok(r.data), j.gagal); continue; }
      API.panggil('batch', { calls: paket.map(j => ({ action: j.a, payload: j.p || {} })) }, { diam: true }).then(res => paket.forEach((j, i) => {
        const r = res.data[i] || {};
        if (r.tokenBaru) API.setToken(r.tokenBaru);
        if (r.ok) return j.ok(r.data);
        const er = r.error || {}; if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message);
        j.gagal(new ApiError(er.code, er.message));
      }), er => paket.forEach(j => j.gagal(er)));
    }
  },
  setelahTulis(minta, hasil) {
    this.epoch++; this.inflight = {};
    Object.values(this.c).forEach(e => e.basi = true);
    (hasil || []).forEach((r, i) => { const q = minta && minta[i]; if (r && r.ok && q) this.c[this.kunci(q[0], q[1])] = { d: r.data, t: Date.now() }; });
    this.simpanSesi();
  },
  prefetch(daftar) { daftar.forEach(([a, p]) => { if (this.perluSegar(a, p)) this.ambil(a, p).catch(() => { }); }); },
  hapusSemua() { this.c = {}; this.inflight = {}; this.epoch++; if (Sesi.me) Simpan.del('as_swr_' + Sesi.me.id, true); },
  simpanSesi: debounce(function () {
    if (!Sesi.me) return;
    const o = {};
    Object.keys(Data.c).filter(k => !k.startsWith('berkas.')).sort((a, b) => Data.c[b].t - Data.c[a].t).slice(0, 30).forEach(k => o[k] = Data.c[k]);
    Simpan.set('as_swr_' + Sesi.me.id, o, true);
  }, 800),
  pulihkan() { const o = Simpan.get('as_swr_' + Sesi.me.id, true) || {}; Object.keys(o).forEach(k => { o[k].basi = true; this.c[k] = o[k]; }); }
};
/* Tulis + ambil ulang data halaman dalam SATU panggilan */
async function tulis(action, payload, o) {
  o = o || {};
  const sesudah = (o.sesudah || []).concat([['auth.boot', {}]]).slice(0, 6);
  const res = await API.panggil(action, payload, Object.assign({}, o, { sesudah }));
  const b = Data.lihat('auth.boot', {}); if (b) Sesi.terapkan(b);
  if (o.pesan !== false) toast(res.pesan);
  return res.data;
}

/* ---------- sesi ---------- */
const Sesi = {
  me: null, boot: null,
  terapkan(b) {
    const lama = this.boot ? JSON.stringify([this.boot.me, this.boot.belum]) : '';
    this.boot = b; this.me = b.me; Simpan.set('as_boot', b, true); Simpan.set('as_instansi', b.atur.instansi);
    if (lama !== JSON.stringify([b.me, b.belum])) Kerangka.gambar();
  },
  admin() { return this.me && this.me.peran !== 'staf'; },
  async muat() { const d = (await API.panggil('auth.boot', {})).data; this.terapkan(d); Data.c[Data.kunci('auth.boot', {})] = { d, t: Date.now() }; },
  bersih() { Data.hapusSemua(); Simpan.del('as_boot', true); API.setToken(''); this.me = null; this.boot = null; Router.hst = {}; $$('.lapis,.kamera').forEach(x => x.remove()); document.body.classList.remove('masuk'); $('#samping').innerHTML = ''; $('#bawah').innerHTML = ''; },
  berakhir(pesan) { if (!this.me && !API.token) return; this.bersih(); toast(pesan, 'bad'); Router.tampil(); }
};

/* ---------- kerangka (bar atas, menu) ---------- */
const MENU = [['beranda', 'Beranda', 'beranda'], ['surat', 'Surat Masuk', 'masuk'], ['surat?tab=keluar', 'Surat Keluar', 'keluar'], ['disposisi', 'Disposisi', 'cabang'], ['notifikasi', 'Notifikasi', 'lonceng'], ['menu', 'Menu', 'menu']];
const MASUK = [['surat', 'Surat Masuk', 'masuk'], ['surat?k=gedung', 'Peminjaman Gedung', 'gedung'], ['surat?k=bus', 'Peminjaman Bus', 'bus']];
const inisial = n => String(n || '?').split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
const Kerangka = {
  gambar() {
    const me = Sesi.me; if (!me) return;
    document.body.classList.add('masuk');
    const aktif = Router.induk(), belum = Sesi.boot.belum;
    const badge = belum ? `<span class="lencana">${belum > 99 ? '99+' : belum}</span>` : '';
    const diBawah = MENU.some(m => m[0] === aktif) ? aktif : aktif.startsWith('surat?k=') ? 'surat' : 'menu';
    $('#bawah').innerHTML = MENU.map(([id, t, i]) => `<a href="#/${id}" class="${diBawah === id ? 'on' : ''}">${ik(i)}<span>${t}</span></a>`).join('');
    const tautan = ([id, t, i]) => `<a href="#/${id}" class="${aktif === id ? 'on' : ''}">${ik(i)}<span>${t}</span></a>`;
    // Surat Masuk = menu induk berisi tiga pilihan; terbuka sendiri saat salah satunya aktif
    const dalam = MASUK.some(m => m[0] === aktif);
    if (this.aktifLalu !== aktif) { this.aktifLalu = aktif; this.bukaMasuk = undefined; }
    const buka = this.bukaMasuk === undefined ? dalam : this.bukaMasuk;
    const grup = `<button type="button" class="samping-induk${dalam ? ' dalam' : ''}" data-aksi="bukaMasuk" aria-expanded="${buka}">${ik('masuk')}<span class="tumbuh">Surat Masuk</span><span class="panah">${ik('kanan')}</span></button><div class="samping-sub"${buka ? '' : ' hidden'}>${MASUK.map(tautan).join('')}</div>`;
    const samping = MENU.slice(2, 5).concat([['cari', 'Pencarian', 'cari'], ['laporan', 'Laporan', 'laporan']], Sesi.admin() ? [['agenda', 'Buku Agenda', 'buku']] : [], [['scan', 'Pindai QR', 'qr'], ['menu', 'Menu Lainnya', 'menu']]);
    $('#samping').innerHTML = `<div class="samping-isi"><div class="merek"><span class="logo">${ik('surat')}</span><span>Agenda Surat<br><span class="kecil muted">${esc(Sesi.boot.atur.instansi)}</span></span></div>` +
      tautan(MENU[0]) + grup + samping.map(tautan).join('') + Kalender.html() + `</div><button class="samping-keluar" data-aksi="keluar">${ik('keluar-app')}<span>Keluar</span></button>`;
    $('#atas [data-badge]') && ($('#atas [data-badge]').innerHTML = ik('lonceng') + badge);
  },
  atas(hal, q) {
    const atas = $('#atas');
    if (!Sesi.me) { atas.hidden = true; return; }
    atas.hidden = false;
    if (hal.kembali) {
      atas.innerHTML = `<button class="ikonbtn" data-aksi="kembali" aria-label="Kembali">${ik('kembali')}</button><div class="tumbuh" style="font-weight:700">${hal.kepala ? hal.kepala(q) : esc(hal.judul)}</div><div data-kanan></div>`;
    } else {
      const b = Sesi.boot.belum;
      atas.innerHTML = `<a class="merek" href="#/beranda"><span class="logo">${ik('surat')}</span>Agenda Surat</a>
      ${tombolTema()}
      <a class="ikonbtn" href="#/cari" aria-label="Cari">${ik('cari')}</a>
      <a class="ikonbtn" href="#/notifikasi" aria-label="Notifikasi" data-badge>${ik('lonceng')}${b ? `<span class="lencana">${b}</span>` : ''}</a>
      <a class="avatar" href="#/profil" aria-label="Profil">${esc(inisial(Sesi.me.nama))}</a>`;
    }
  }
};

const tombolTema = gaya => `<button type="button" class="ikonbtn" data-aksi="tema" aria-label="Ganti mode gelap/terang" title="Mode gelap/terang"${gaya ? ` style="${gaya}"` : ''}><svg class="t-bulan" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg><svg class="t-surya" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/></svg></button>`;

/* ---------- router instan ---------- */
const HAL = {};
const AKSI = {};
const Router = {
  seq: 0, hal: null, q: {}, hst: {}, gulir: {}, hash: '',
  urai() {
    const [jalur, qs] = location.hash.replace(/^#\/?/, '').split('?');
    const bag = jalur.split('/').filter(Boolean), q = Object.fromEntries(new URLSearchParams(qs || ''));
    let nama = bag[0] || 'beranda';
    if (nama === 'surat' && bag[2]) { nama = 'detail'; q.jenis = bag[1]; q.id = bag[2]; }
    if (nama === 'catat') { q.jenis = bag[1] || 'masuk'; q.id = bag[2] || ''; }
    return { nama: HAL[nama] ? nama : 'beranda', q };
  },
  induk() {
    const { nama: n, q } = this.urai();
    if (n === 'surat' || n === 'detail' || n === 'catat') {
      if (q.tab === 'keluar' && n === 'surat' || q.jenis === 'keluar' && n !== 'surat') return 'surat?tab=keluar';
      let k = q.k;
      if (n === 'detail') { const s = barisDaftar(q) || (Data.lihat('surat.detail', { jenis: q.jenis, id: q.id }) || {}).surat; k = s && s.kategori === 'Gedung' ? 'gedung' : s && s.kategori === 'Bus' ? 'bus' : ''; }
      return k === 'gedung' || k === 'bus' ? 'surat?k=' + k : 'surat';
    }
    return MENU.some(m => m[0] === n) || HAL[n].samping ? n : 'menu';
  },
  async tampil(diam) {
    const seq = ++this.seq, isi = $('#isi');
    if (!Sesi.me) { $('#atas').hidden = true; this.hal = null; isi.className = ''; isi.innerHTML = ''; return halMasuk(isi); }
    const { nama, q } = this.urai(), hal = HAL[nama];
    if (!diam) {
      this.gulir[this.hash] = scrollY; this.hash = location.hash;
      $$('.lapis,.kamera').forEach(x => x.remove());
      if (this.hal && this.hal.tinggal) this.hal.tinggal();
      Kerangka.atas(hal, q); Kerangka.gambar();
    }
    this.hal = hal; this.q = q;
    const minta = hal.muat ? hal.muat(q) : [];
    const gambar = () => {
      const h = minta.map(([a, p]) => Data.lihat(a, p));
      const y = scrollY;
      isi.className = hal.sempit ? 'sempit' : '';
      isi.innerHTML = hal.gambar(h, q);
      if (hal.pasang) hal.pasang(isi, h, q);
      scrollTo(0, diam ? y : (this.gulir[location.hash] || 0));
    };
    const ada = minta.every(([a, p]) => Data.lihat(a, p) !== undefined);
    const sebagian = hal.sebagian && hal.sebagian(q);
    if (ada || sebagian) gambar();
    const basi = minta.filter(([a, p]) => Data.perluSegar(a, p));
    if (!basi.length) return;
    let tunda;
    if (!ada && !sebagian) tunda = setTimeout(() => { if (seq === this.seq) { scrollTo(0, 0); isi.innerHTML = '<div class="daftar"><div class="sk"></div><div class="sk"></div><div class="sk"></div></div>'; } }, 90);
    const sebelum = JSON.stringify(minta.map(([a, p]) => Data.lihat(a, p)));
    try {
      await Promise.all(basi.map(([a, p]) => Data.ambil(a, p)));
      clearTimeout(tunda);
      if (seq !== this.seq || !Sesi.me) return;
      const sesudah = JSON.stringify(minta.map(([a, p]) => Data.lihat(a, p)));
      // halaman berisi formulir tidak digambar ulang agar ketikan tidak hilang
      if (!ada || (sebelum !== sesudah && !hal.formulir && !$('.lapis'))) { diam = diam || ada || sebagian; gambar(); }
    } catch (e) {
      clearTimeout(tunda);
      if (seq !== this.seq || !Sesi.me) return;
      if (!ada) isi.innerHTML = `<div class="kosong">${ik('awas')}<p>${esc(e.message)}</p><button class="btn utama" data-aksi="ulang">Coba lagi</button></div>`;
      else toast(e.message, 'bad');
    }
  },
  segarkan() { this.tampil(true); },
  ke(h) { location.hash === h ? this.tampil() : (location.hash = h); },
  ganti(h) { history.replaceState(null, '', h); this.tampil(); }
};

/* ---------- peristiwa terdelegasi ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-aksi]'); if (!el) return;
  const f = AKSI[el.dataset.aksi]; if (!f) return;
  e.preventDefault();
  Promise.resolve(f(el, e)).catch(er => toast(er.message, 'bad'));
});
AKSI.kembali = () => history.length > 1 ? history.back() : Router.ke('#/beranda');
AKSI.ulang = () => Router.tampil();
/* niat: sentuh / arahkan kursor → data sudah diambil sebelum klik selesai */
['mouseover', 'touchstart', 'focusin'].forEach(ev => document.addEventListener(ev, e => {
  if (!Sesi.me) return;
  const a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a) return;
  const bag = a.getAttribute('href').slice(2).split('?')[0].split('/');
  const hal = bag[0] === 'surat' && bag[2] ? HAL.detail : HAL[bag[0]];
  if (hal && hal.muat) Data.prefetch(hal.muat(hal === HAL.detail ? { jenis: bag[1], id: bag[2] } : {}));
}, { passive: true }));
addEventListener('hashchange', () => Router.tampil());

/* polling ringan hanya saat tab terlihat */
let aktifTerakhir = Date.now(), pollTerakhir = Date.now();
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => aktifTerakhir = Date.now(), { passive: true }));
setInterval(async () => {
  if (!Sesi.me || document.visibilityState !== 'visible') return;
  const perlu = Date.now() - aktifTerakhir > 120000 ? 180000 : 60000;
  if (Date.now() - pollTerakhir < perlu) return;
  pollTerakhir = Date.now();
  try {
    const d = (await API.panggil('notif.inapp', {}, { diam: true })).data;
    if (d.belum !== Sesi.boot.belum) {
      Sesi.boot.belum = d.belum; Kerangka.gambar();
      Object.values(Data.c).forEach(e => e.basi = true);
      if (!Router.hal.formulir) Router.segarkan();
    }
  } catch (e) { }
}, 15000);

const prefetchUtama = () => Data.prefetch([['dash.data', {}], ['masuk.list', {}], ['keluar.list', {}], ['disp.list', {}], ['notif.list', {}]]);

async function mulai() {
  const tema = Simpan.get('as_tema') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'gelap' : 'terang');
  document.documentElement.dataset.tema = tema;
  if (API.demo) await Demo.siapkan();
  if (API.token) {
    const b = Simpan.get('as_boot', true);
    if (b) {   // muat ulang tab: tampil tanpa menunggu server
      Sesi.terapkan(b); Data.pulihkan(); Router.tampil(); prefetchUtama();
      Sesi.muat().catch(e => { if (e.code !== 'AUTH_REQUIRED') toast(e.message, 'bad'); });
    } else {
      try { await Sesi.muat(); Data.pulihkan(); Router.tampil(); prefetchUtama(); }
      catch (e) { toast(e.message, 'bad'); API.setToken(''); Router.tampil(); }
    }
  } else {
    Router.tampil();
    if (!API.demo) fetch(CFG.GAS_URL + '?w=1', { mode: 'no-cors' }).catch(() => { });   // bangunkan server selagi mengetik
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => { });
}
let promptPasang = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptPasang = e; });

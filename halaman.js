/* Halaman utama: masuk, beranda, daftar & rincian surat, formulir, disposisi, notifikasi, pencarian, menu. */
'use strict';
const kosong = (ikon, teks, tombol) => `<div class="kosong">${ik(ikon)}<p>${esc(teks)}</p>${tombol || ''}</div>`;
const daftarUnit = () => (Sesi.boot.ref.unit || []).map(u => u.nama);
const opsi = (arr, pilih, awal) => (awal != null ? `<option value="">${esc(awal)}</option>` : '') + arr.map(x => { const [v, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}" ${v === pilih ? 'selected' : ''}>${esc(t)}</option>`; }).join('');

/* ---------- masuk ---------- */
function halMasuk(el) {
  el.innerHTML = `<div class="masuk-hal"><form class="kartu" id="fMasuk">
    ${tombolTema('justify-self:end;align-self:flex-end')}
    <div style="text-align:center;display:grid;justify-items:center;gap:6px"><span class="logo" style="width:48px;height:48px">${ik('surat2')}</span><h1>Agenda Surat</h1><p class="kecil muted">Masuk untuk mengelola surat ${esc(Simpan.get('as_instansi') || 'BPU')}</p></div>
    <label class="f">Email<input class="inp" name="email" autocomplete="username" required></label>
    <label class="f">Kata Sandi<span class="baris" style="position:relative"><input class="inp" type="password" name="sandi" autocomplete="current-password" required><button type="button" class="ikonbtn" id="intip" aria-label="Lihat sandi" style="position:absolute;right:2px;bottom:0">${ik('mata')}</button></span></label>
    <button class="btn utama penuh">Masuk</button>
    <button type="button" class="btn polos" id="lupa">Lupa sandi?</button></form>
    ${API.demo ? `<div class="banner info"><div><b>Mode demo</b> — data contoh, tersimpan di peramban ini saja.<br>Admin: <b>admin@demo.id</b> · Staf: <b>staf@demo.id</b><br>Kata sandi: <b>demo1234</b><br>Superadmin: <b>super@demo.id</b></div></div>` : ''}
    <p class="kecil muted" style="text-align:center">Sistem Persuratan Resmi • PWA</p></div>`;
  $('#intip').onclick = () => { const i = $('[name=sandi]'); i.type = i.type === 'password' ? 'text' : 'password'; };
  $('#lupa').onclick = () => toast('Hubungi Superadmin untuk membuat kata sandi baru.');
  pasangGoogle($('#fMasuk'));
  $('#fMasuk').onsubmit = e => {
    e.preventDefault(); const f = e.target;
    sibuk($('.btn.utama', f), async () => {
      try {
        await masukDengan('auth.login', { email: f.email.value, sandi: f.sandi.value });
      } catch (er) { toast(er.message, 'bad'); }
    });
  };
}

/* ---------- beranda ---------- */
function grafikTren(tren) {
  const maks = Math.max(1, ...tren.map(t => Math.max(t.masuk, t.keluar)));
  return `<svg class="grafik" viewBox="0 0 300 150" role="img" aria-label="Tren surat 6 bulan">${tren.map((t, i) => {
    const x = i * 50 + 10, h1 = t.masuk / maks * 112, h2 = t.keluar / maks * 112;
    return `<rect x="${x}" y="${128 - h1}" width="13" height="${h1}" rx="3" fill="var(--primary)"><title>Masuk ${t.masuk}</title></rect><rect x="${x + 16}" y="${128 - h2}" width="13" height="${h2}" rx="3" fill="#5B8C6E"><title>Keluar ${t.keluar}</title></rect><text x="${x + 14}" y="144" text-anchor="middle">${BLN[+t.bulan.slice(5) - 1]}</text>`;
  }).join('')}</svg>`;
}
const persen = (a, b) => b ? `<span class="chip ${a >= b ? 'c-out' : 'c-dng'}">${a >= b ? '+' : ''}${Math.round((a - b) / b * 100)}%</span>` : '';
HAL.beranda = {
  judul: 'Beranda', muat: () => [['dash.data', {}]],
  gambar([d]) {
    const j = new Date().getHours(), salam = j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 18 ? 'Selamat sore' : 'Selamat malam';
    const tgl = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    const kotak = (h, kls, ikon, lencana, angka, label) => `<a class="kartu" href="${h}"><div class="baris antara"><span class="kotak ${kls}">${ik(ikon)}</span>${lencana}</div><strong>${angka}</strong><span class="kecil muted">${label}</span></a>`;
    return `<div class="tumpuk"><div><h1>${salam}, ${esc(Sesi.me.nama.split(' ')[0])}</h1><p class="kecil muted">${tgl}${Sesi.me.unit ? ' • ' + esc(Sesi.me.unit) : ''}</p></div>
    <div class="ringkas">
      ${[['', 'Umum', 'Surat Masuk'], ['gedung', 'Gedung', 'Peminjaman Gedung'], ['bus', 'Bus', 'Peminjaman Bus']].map(([k, x, label]) => { const v = (d.per || {})[x] || { n: 0, lalu: 0 }; return kotak('#/surat' + (k ? '?k=' + k : ''), 'c-in', KAT[k].ikon, persen(v.n, v.lalu), v.n, label + ' Bulan Ini'); }).join('')}
      ${kotak('#/surat?tab=keluar', 'c-out', 'keluar', persen(d.keluar, d.keluarLalu), d.keluar, 'Surat Keluar Bulan Ini')}
      ${kotak('#/disposisi?s=Semua', 'c-warn', 'jam', '<span class="kecil muted">Aktif</span>', d.belum, 'Disposisi Belum Selesai')}
      ${kotak('#/disposisi?s=Semua', 'c-dng', 'awas', d.tempo ? '<span class="chip c-dng">Segera</span>' : '', d.tempo, 'Jatuh Tempo')}
    </div>
    <div class="dua"><section class="tumpuk" style="margin-bottom:12px"><div class="baris antara"><h2>${Sesi.admin() ? 'Perlu Tindakan' : 'Tugas Saya'}</h2><a href="#/disposisi" class="btn polos">Lihat semua</a></div>
      ${d.tindakan.length ? `<div class="rapat">${d.tindakan.map(t => `<a href="#/surat/masuk/${t.id_surat}"><span class="tumbuh"><span class="baris kecil muted"><span class="chip c-in">Masuk</span><span class="potong">${esc(t.kepada_nama)}</span></span><span class="potong">${esc(t.perihal)}</span></span>${chipBatas(t)}</a>`).join('')}</div>` : `<div class="kartu">${kosong('centang', 'Tidak ada disposisi yang menunggu.')}</div>`}</section>
    <section class="kartu"><div class="baris antara" style="margin-bottom:8px"><h2>Tren 6 Bulan</h2><span class="kecil muted"><b style="color:var(--primary)">●</b> Masuk <b style="color:#5B8C6E">●</b> Keluar</span></div>${grafikTren(d.tren)}</section></div></div>
    <button class="fab" data-aksi="catat" aria-label="Catat surat baru">${ik('plus')}</button>`;
  }
};
AKSI.catat = () => lembar(`${judulLembar('Catat Surat Baru')}<div class="tumpuk"><a class="btn utama" href="#/catat/masuk">${ik('masuk')}Surat Masuk</a><a class="btn" href="#/catat/masuk?k=gedung">${ik('gedung')}Peminjaman Gedung</a><a class="btn" href="#/catat/masuk?k=bus">${ik('bus')}Peminjaman Bus</a><a class="btn hijau" href="#/catat/keluar">${ik('keluar')}Surat Keluar</a></div>`);

/* ---------- daftar surat ---------- */
const KAT = { '': { kategori: 'Umum', judul: 'Surat Masuk', ikon: 'masuk' }, gedung: { kategori: 'Gedung', judul: 'Peminjaman Gedung', ikon: 'gedung' }, bus: { kategori: 'Bus', judul: 'Peminjaman Bus', ikon: 'bus' } };
const kunciKat = q => q.k === 'gedung' || q.k === 'bus' ? q.k : '';
const katDari = s => s.kategori === 'Gedung' || s.kategori === 'Bus' ? s.kategori : 'Umum';
const bacaDetail = s => { try { return JSON.parse(s.detail || '{}') || {}; } catch (e) { return {}; } };
const rentang = d => d.tgl_mulai ? tglPendek(d.tgl_mulai) + (d.tgl_selesai && d.tgl_selesai !== d.tgl_mulai ? ' – ' + tglPendek(d.tgl_selesai) : '') : '';
const filterDaftar = (keluar, kat) => { const k = keluar ? 'suratKeluar' : 'suratMasuk' + (kat || ''); return Router.hst[k] || (Router.hst[k] = { cari: '', sifat: '', status: '' }); };
function kartuMasuk(s, cari) {
  const d = katDari(s) !== 'Umum' ? bacaDetail(s) : null;
  return `<a class="kartu" href="#/surat/masuk/${s.id}"><div class="baris antara kecil"><span class="mono">${esc(s.no_agenda)}</span><span class="muted">${tglPendek(s.tgl_diterima)}</span></div>
  <div class="baris" style="margin-top:4px;align-items:flex-start"><div class="tumbuh"><h3>${tandai(s.perihal, cari)}</h3><p class="kecil muted">${tandai(s.asal_surat, cari)}${cari ? ' · ' + tandai(s.no_surat, cari) : ''}</p>${d ? `<p class="kecil baris" style="gap:4px;margin-top:2px">${ik(KAT[katDari(s).toLowerCase()].ikon)}<span class="potong">${tandai(d.fasilitas, cari)} · ${rentang(d)}</span></p>` : ''}</div>${s.berkas ? `<span class="chip" title="Ada berkas">${ik('berkas')}</span>` : ''}</div>
  <div class="baris bungkus" style="margin-top:8px">${chipSifat(s.sifat)}${chipStatus(s.status)}</div></a>`;
}
function kartuKeluar(s, cari) {
  return `<a class="kartu" href="#/surat/keluar/${s.id}"><div class="baris antara kecil"><span class="mono" style="color:var(--out)">${tandai(s.no_surat, cari)}</span><span class="muted">${tglPendek(s.tgl_surat)}</span></div>
  <h3 style="margin-top:4px">${tandai(s.perihal, cari)}</h3><p class="kecil muted">Tujuan: ${tandai(s.tujuan, cari)}</p><div class="baris bungkus" style="margin-top:8px">${chipStatus(s.status)}${chipSifat(s.sifat)}</div></a>`;
}
function tandai(teks, cari) {
  const t = String(teks || ''); if (!cari) return esc(t);
  const i = t.toLowerCase().indexOf(cari.toLowerCase());
  return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + cari.length)) + '</mark>' + esc(t.slice(i + cari.length));
}
const cocok = (s, c) => !c || [s.no_agenda, s.no_surat, s.perihal, s.asal_surat, s.tujuan, s.keterangan, s.detail].some(v => String(v || '').toLowerCase().includes(c.toLowerCase()));
HAL.surat = {
  judul: 'Surat', muat: () => [['masuk.list', {}], ['keluar.list', {}]],
  gambar([m, k], q) {
    const keluar = q.tab === 'keluar', kk = keluar ? '' : kunciKat(q), kat = KAT[kk], f = filterDaftar(keluar, kk);
    const jumlah = keluar ? k.length : m.filter(s => katDari(s) === kat.kategori).length;
    const pindah = keluar ? '' : `<div class="seg hpsaja">${Object.entries(KAT).map(([v, x]) => `<a href="#/surat${v ? '?k=' + v : ''}" class="${v === kk ? 'on' : ''}">${x.judul}</a>`).join('')}</div>`;
    return `<div class="tumpuk"><div class="baris antara"><div><h1>${keluar ? 'Surat Keluar' : kat.judul}</h1><p class="kecil muted">${jumlah} surat</p></div><a class="btn ${keluar ? 'hijau' : 'utama'}" href="#/catat/${keluar ? 'keluar' : 'masuk' + (kk ? '?k=' + kk : '')}">${ik('plus')}${keluar ? 'Buat Surat' : 'Catat'}</a></div>${pindah}
    <div class="baris"><input class="inp tumbuh" style="margin:0" id="cariSurat" placeholder="Cari no. surat, perihal, ${keluar ? 'tujuan' : 'asal'}…" value="${esc(f.cari)}"><button class="btn" data-aksi="filterSurat" aria-label="Filter">${ik('filter')}${f.sifat || f.status ? '•' : ''}</button></div>
    <div class="daftar" id="daftarSurat"></div></div>`;
  },
  pasang(el, [m, k], q) {
    const keluar = q.tab === 'keluar', kk = keluar ? '' : kunciKat(q), f = filterDaftar(keluar, kk), semua = keluar ? k : m.filter(s => katDari(s) === KAT[kk].kategori);
    let batas = f.batas || 40;
    const isi = () => {
      const h = semua.filter(s => cocok(s, f.cari) && (!f.sifat || s.sifat === f.sifat) && (!f.status || s.status === f.status));
      $('#daftarSurat').innerHTML = h.length ? h.slice(0, batas).map(s => keluar ? kartuKeluar(s, f.cari) : kartuMasuk(s, f.cari)).join('') + (h.length > batas ? '<button class="btn" id="lagi">Tampilkan lagi</button>' : '')
        : kosong('masuk', semua.length ? 'Tidak ada surat yang cocok.' : 'Belum ada surat.');
      const l = $('#lagi'); if (l) l.onclick = () => { batas = f.batas = batas + 40; isi(); };
      // rincian surat teratas diambil lebih dulu agar terbuka seketika
      clearTimeout(HAL.surat._t);
      HAL.surat._t = setTimeout(() => Data.prefetch(h.slice(0, 8).map(s => ['surat.detail', { jenis: keluar ? 'keluar' : 'masuk', id: s.id }])), 250);
    };
    isi();
    $('#cariSurat').oninput = e => { f.cari = e.target.value; isi(); };
  },
  tinggal() { clearTimeout(this._t); }
};
AKSI.filterSurat = () => {
  const keluar = Router.q.tab === 'keluar', f = filterDaftar(keluar, keluar ? '' : kunciKat(Router.q));
  lembar(`${judulLembar('Filter')}<div class="tumpuk"><label class="f">Sifat<select class="inp" id="fSifat">${opsi(['Biasa', 'Penting', 'Segera', 'Rahasia'], f.sifat, 'Semua')}</select></label>
  <label class="f">Status<select class="inp" id="fStatus">${opsi(keluar ? ['Draf', 'Terkirim', 'Arsip'] : ['Baru', 'Didisposisi', 'Diproses', 'Selesai'], f.status, 'Semua')}</select></label>
  <div class="g2"><button class="btn" id="fReset">Reset</button><button class="btn utama" id="fOk">Terapkan Filter</button></div></div>`, (el, tutup) => {
    $('#fReset', el).onclick = () => { f.sifat = f.status = ''; tutup(); Router.segarkan(); };
    $('#fOk', el).onclick = () => { f.sifat = $('#fSifat', el).value; f.status = $('#fStatus', el).value; tutup(); Router.segarkan(); };
  });
};

/* ---------- rincian surat ---------- */
function rincianPinjam(s) {
  const d = bacaDetail(s), bus = katDari(s) === 'Bus';
  const baris = [[bus ? 'Keputusan' : 'Status', d.keputusan], ['Surat Balasan', d.nomor_balasan], [bus ? 'Bus' : 'Gedung', d.fasilitas], ['Lokasi', d.lokasi], ['Kegiatan', d.acara], ['Pemakaian', rentang(d)], ['Pemohon', d.pemohon], ['Instansi', d.instansi], ['No. HP', d.no_hp], ['Kategori', d.kategori_peminjam],
    ['Biaya', d.biaya ? 'Rp ' + Number(d.biaya).toLocaleString('id-ID') : ''], ['Tujuan', d.tujuan_perjalanan], ['Jam berangkat', d.jam_berangkat], ['Penumpang', d.jumlah_penumpang], ['Catatan', d.catatan_admin], ['ID SIM-Gedung', s.ref_id]].filter(x => x[1]);
  return `<div class="kartu"><h3 style="margin-bottom:8px">Rincian Peminjaman</h3><dl class="rinci">${baris.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl></div>`;
}
const barisDaftar = q => (Data.lihat(q.jenis === 'keluar' ? 'keluar.list' : 'masuk.list', {}) || []).find(s => s.id === q.id);
HAL.detail = {
  judul: 'Rincian', kembali: true, sempit: true,
  muat: q => [['surat.detail', { jenis: q.jenis, id: q.id }]],
  sebagian: q => !!barisDaftar(q),
  kepala: q => { const s = barisDaftar(q) || (Data.lihat('surat.detail', { jenis: q.jenis, id: q.id }) || {}).surat; return `<span class="mono">${esc(s ? s.no_agenda : '')}</span>`; },
  gambar([d], q) {
    const s = d ? d.surat : barisDaftar(q), masuk = q.jenis !== 'keluar';
    const tab = q.tab || 'rincian', tabs = masuk ? [['rincian', 'Rincian'], ['berkas', 'Berkas'], ['disposisi', 'Disposisi'], ['riwayat', 'Riwayat']] : [['rincian', 'Rincian'], ['berkas', 'Berkas'], ['riwayat', 'Riwayat']];
    const bolehUbah = Sesi.admin() || s.dibuat_oleh === Sesi.me.id;
    let isi = '';
    if (tab === 'rincian') {
      const baris = masuk ? [['No. Agenda', s.no_agenda], ['Nomor Surat', s.no_surat], ['Tgl. Surat', tglPendek(s.tgl_surat)], ['Tgl. Diterima', tglPendek(s.tgl_diterima)], ['Asal Surat', s.asal_surat], ['Jenis', s.jenis], ['Lampiran', s.lampiran]].concat(katDari(s) === 'Umum' ? [['Keterangan', s.keterangan]] : [])
        : [['No. Agenda', s.no_agenda], ['Nomor Surat', s.no_surat], ['Tgl. Surat', tglPendek(s.tgl_surat)], ['Tujuan', s.tujuan], ['Jenis', s.jenis], ['Penandatangan', s.penandatangan]];
      isi = `<div class="kartu"><dl class="rinci">${baris.map(([a, b]) => `<dt>${a}</dt><dd class="${a.startsWith('No') ? 'mono' : ''}">${esc(b || '-')}</dd>`).join('')}</dl></div>
      ${masuk && katDari(s) !== 'Umum' ? rincianPinjam(s) : ''}
      ${d && d.kaitan ? `<a class="kartu baris klik" href="#/surat/${d.kaitan.jenis}/${d.kaitan.id}">${ik('tautan')}<span class="tumbuh"><span class="kecil muted">${d.kaitan.jenis === 'keluar' ? 'Surat balasan' : 'Surat permohonan'}</span><span class="mono potong">${esc(d.kaitan.no_surat)}</span></span>${ik('kanan')}</a>` : ''}
      ${d && d.pembuat ? `<p class="kecil muted">Dicatat oleh ${esc(d.pembuat)}</p>` : ''}
      <div class="baris bungkus">${!masuk && bolehUbah && s.status !== 'Arsip' ? `<button class="btn utama" data-aksi="statusKeluar" data-v="${s.status === 'Draf' ? 'Terkirim' : 'Arsip'}">${s.status === 'Draf' ? 'Tandai Terkirim' : 'Arsipkan'}</button>` : ''}
      ${bolehUbah ? `<a class="btn" href="#/catat/${q.jenis}/${s.id}${masuk && katDari(s) !== 'Umum' ? '?k=' + katDari(s).toLowerCase() : ''}">${ik('ubah')}Ubah</a>` : ''}${Sesi.me.peran === 'superadmin' ? `<button class="btn bahaya" data-aksi="hapusSurat">${ik('sampah')}Hapus</button>` : ''}</div>`;
    } else if (tab === 'berkas') {
      isi = s.berkas ? `<div class="kartu tumpuk"><div class="baris">${ik('berkas')}<span class="mono tumbuh potong">${esc(d ? d.nama_berkas : 'Berkas surat')}</span></div>
      <div class="g2"><button class="btn utama" data-aksi="lihatBerkas">${ik('mata')}Lihat</button><button class="btn" data-aksi="unduhBerkas">${ik('unduh')}Unduh</button></div><div id="pratinjau"></div></div>`
        : `<div class="kartu">${kosong('berkas', 'Belum ada berkas.', bolehUbah ? `<a class="btn utama" href="#/catat/${q.jenis}/${s.id}${masuk && katDari(s) !== 'Umum' ? '?k=' + katDari(s).toLowerCase() : ''}">Unggah berkas</a>` : '')}</div>`;
    } else if (!d) isi = '<div class="sk"></div>';
    else if (tab === 'disposisi') {
      isi = `<div class="baris antara"><h2>Daftar Disposisi</h2>${Sesi.admin() ? `<button class="btn utama" data-aksi="buatDisposisi" data-id="${s.id}">${ik('plus')}Buat Disposisi</button>` : ''}</div>` +
        (d.disposisi.length ? d.disposisi.map(x => `<div class="kartu"><div class="baris antara" style="align-items:flex-start"><div><h3>${esc(x.kepada_nama)}</h3><p class="kecil muted">Dari: ${esc(x.dari)}</p></div>${chipStatus(x.status)}</div><p style="margin:8px 0">${esc(x.instruksi)}</p>
          ${x.catatan_tindak_lanjut ? `<p class="kecil muted">Catatan: ${esc(x.catatan_tindak_lanjut)}</p>` : ''}
          <div class="baris antara" style="border-top:1px solid var(--border);padding-top:8px;margin-top:8px">${x.status === 'Selesai' ? `<span class="chip c-out">Selesai ${tglPendek(x.tgl_selesai)}</span>` : chipBatas(x)}
          <span class="baris"><button class="btn polos" data-aksi="cetakDisposisi" data-id="${x.id}" aria-label="Cetak lembar disposisi">${ik('cetak')}</button>${x.status !== 'Selesai' ? `<button class="btn polos" data-aksi="tindak" data-id="${x.id}">Perbarui Status</button>` : ''}</span></div></div>`).join('') : `<div class="kartu">${kosong('cabang', 'Belum ada disposisi.')}</div>`);
    } else {
      isi = d.riwayat.length ? `<div class="kartu"><div class="linimasa">${d.riwayat.map(r => `<div><p>${esc(r.ringkasan)}</p><p class="kecil muted">${esc(r.pengguna)} • ${lalu(r.waktu)}</p></div>`).join('')}</div></div>` : `<div class="kartu">${kosong('riwayat', 'Belum ada riwayat.')}</div>`;
    }
    return `<div class="tumpuk"><div><div class="baris bungkus">${chipSifat(s.sifat)}${chipStatus(s.status)}</div><h1 style="margin:8px 0 4px;color:var(--ink)">${esc(s.perihal)}</h1>
    <p class="kecil muted">${masuk ? `Dari: ${esc(s.asal_surat)} • Diterima ${tglPendek(s.tgl_diterima)}` : `Kepada: ${esc(s.tujuan)} • ${tglPendek(s.tgl_surat)}`}</p></div>
    <div class="tab" style="margin-bottom:0;grid-template-columns:repeat(${tabs.length},1fr)">${tabs.map(([v, t]) => `<button data-aksi="tabDetail" data-v="${v}" class="${tab === v ? 'on' : ''}">${t}</button>`).join('')}</div>${isi}</div>`;
  }
};
const reqDetail = () => [['surat.detail', { jenis: Router.q.jenis, id: Router.q.id }]];
AKSI.tabDetail = el => { history.replaceState(null, '', `#/surat/${Router.q.jenis}/${Router.q.id}?tab=${el.dataset.v}`); Router.segarkan(); };
AKSI.statusKeluar = el => sibuk(el, async () => { await tulis('keluar.status', { id: Router.q.id, status: el.dataset.v }, { sesudah: reqDetail().concat([['keluar.list', {}]]) }); Router.segarkan(); });
AKSI.hapusSurat = async () => {
  const tertaut = (barisDaftar(Router.q) || {}).ref_id;
  if (!await yakin('Hapus permanen surat ini beserta disposisinya? Berkas dipindah ke Sampah Drive. Data tidak bisa dikembalikan.' + (tertaut ? ' Jadwal di SIM-Gedung TIDAK ikut dihapus.' : ''), 'Hapus permanen', true)) return;
  const jenis = Router.q.jenis;
  await tulis('surat.hapus', { jenis, id: Router.q.id }, { sesudah: [['masuk.list', {}], ['keluar.list', {}], ['dash.data', {}]] });
  Router.ganti('#/surat' + (jenis === 'keluar' ? '?tab=keluar' : ''));
};

/* ---------- disposisi ---------- */
HAL.disposisi = {
  judul: 'Disposisi', muat: () => [['disp.list', {}]],
  gambar([d], q) {
    const s = q.s || 'Baru', n = v => d.filter(x => x.status === v).length;
    const h = d.filter(x => s === 'Semua' || x.status === s);
    return `<div class="tumpuk"><div class="baris antara"><h1>Disposisi</h1>${Sesi.admin() ? `<button class="btn utama" data-aksi="pilihSurat">${ik('plus')}Buat</button>` : ''}</div>
    <div class="seg">${['Baru', 'Diproses', 'Selesai', 'Semua'].map(v => `<button data-aksi="tabDisp" data-v="${v}" class="${s === v ? 'on' : ''}">${v}${v !== 'Semua' && n(v) ? ` (${n(v)})` : ''}</button>`).join('')}</div>
    <div class="daftar">${h.length ? h.map(x => `<div class="kartu"><a href="#/surat/masuk/${x.id_surat}?tab=disposisi"><div class="baris antara">${chipBatas(x)}${chipStatus(x.status)}</div><h3 style="margin-top:6px">${esc(x.perihal)}</h3><p class="kecil muted">Dari: ${esc(x.dari)} → ${esc(x.kepada_nama)}</p><p style="margin-top:6px">${esc(x.instruksi)}</p></a>
      ${x.status !== 'Selesai' ? `<button class="btn penuh" style="margin-top:10px" data-aksi="tindak" data-id="${x.id}">Perbarui Status</button>` : ''}</div>`).join('') : kosong('cabang', 'Tidak ada disposisi di sini.')}</div></div>`;
  }
};
AKSI.tabDisp = el => Router.ganti('#/disposisi?s=' + el.dataset.v);
AKSI.pilihSurat = () => {
  const m = Data.lihat('masuk.list', {}) || [];
  Data.prefetch([['masuk.list', {}]]);
  lembar(`${judulLembar('Pilih surat masuk')}<input class="inp" id="cp" placeholder="Cari perihal atau nomor…"><div class="rapat" id="hp" style="margin-top:10px"></div>`, (el, tutup) => {
    const isi = () => $('#hp', el).innerHTML = m.filter(s => cocok(s, $('#cp', el).value)).slice(0, 15).map(s => `<button data-id="${s.id}"><span class="tumbuh"><span class="mono muted">${esc(s.no_agenda)}</span><span class="potong">${esc(s.perihal)}</span></span></button>`).join('') || '<div>Tidak ada surat.</div>';
    isi(); $('#cp', el).oninput = isi;
    $('#hp', el).onclick = e => { const b = e.target.closest('[data-id]'); if (!b) return; tutup(); formDisposisi(b.dataset.id); };
  });
};
AKSI.buatDisposisi = el => formDisposisi(el.dataset.id);
function tambahHari(n) { return new Date(Date.parse(hariIni()) + n * 864e5).toISOString().slice(0, 10); }
function formDisposisi(idSurat) {
  const unit = daftarUnit(), orang = Sesi.boot.orang, ins = (Sesi.boot.ref.instruksi || []).map(i => i.nama);
  lembar(`${judulLembar('Buat Disposisi')}<div class="tumpuk">
    <div><label class="f">Kepada <b>*</b></label><div class="baris bungkus" id="kpd" style="margin-top:6px">${unit.map(u => `<button type="button" class="btn" data-t="unit" data-v="${esc(u)}">${esc(u)}</button>`).join('')}</div>
    <select class="inp" id="kpdOrang">${opsi(orang.map(o => [o.id, o.nama + (o.unit ? ' — ' + o.unit : '')]), '', 'Tambah perorangan…')}</select></div>
    <div><label class="f">Instruksi Cepat</label><div class="baris bungkus" style="margin-top:6px">${ins.map(i => `<button type="button" class="chip" style="min-height:36px;border:0;cursor:pointer" data-ins="${esc(i)}">${esc(i)}</button>`).join('')}</div></div>
    <label class="f">Instruksi <b>*</b><textarea class="inp" id="ins"></textarea></label>
    <div><label class="f">Batas Waktu <b>*</b></label><div class="baris" style="margin-top:6px">${[['Besok', 1], ['3 hari', 3], ['1 minggu', 7]].map(([t, n]) => `<button type="button" class="btn" data-hari="${n}">${t}</button>`).join('')}</div><input class="inp" type="date" id="batas" min="${hariIni()}" value="${tambahHari(3)}"></div>
    <label class="f">Atas nama<input class="inp" id="dari" placeholder="Pimpinan"></label>
    <div class="g2"><button class="btn" data-tutup>Batal</button><button class="btn utama" id="kirim">Kirim Disposisi</button></div></div>`, (el, tutup) => {
    el.addEventListener('click', e => {
      const k = e.target.closest('[data-t]'); if (k) k.classList.toggle('utama');
      const i = e.target.closest('[data-ins]'); if (i) { const t = $('#ins', el); t.value = (t.value ? t.value + '. ' : '') + i.dataset.ins; }
      const h = e.target.closest('[data-hari]'); if (h) $('#batas', el).value = tambahHari(+h.dataset.hari);
    });
    $('#kpdOrang', el).onchange = e => {
      const s = e.target; if (!s.value) return;
      $('#kpd', el).insertAdjacentHTML('beforeend', `<button type="button" class="btn utama" data-t="orang" data-v="${esc(s.value)}">${esc(s.options[s.selectedIndex].text)}</button>`); s.value = '';
    };
    $('#kirim', el).onclick = e => {
      const kepada = $$('#kpd .utama', el).map(b => ({ tipe: b.dataset.t, id: b.dataset.v }));
      sibuk(e.target, async () => {
        try {
          await tulis('disp.buat', { id_surat: idSurat, kepada, instruksi: $('#ins', el).value, batas_waktu: $('#batas', el).value, dari: $('#dari', el).value },
            { sesudah: [['surat.detail', { jenis: 'masuk', id: idSurat }], ['disp.list', {}], ['dash.data', {}], ['masuk.list', {}]] });
          tutup(); Router.segarkan();
        } catch (er) { toast(er.message, 'bad'); }
      });
    };
  });
}
AKSI.tindak = el => {
  const id = el.dataset.id;
  lembar(`${judulLembar('Perbarui Tindak Lanjut')}<div class="tumpuk"><div class="seg"><button class="on" data-st="Diproses">Diproses</button><button data-st="Selesai">Selesai</button></div>
  <label class="f">Catatan<textarea class="inp" id="cat" placeholder="Apa yang sudah dilakukan?"></textarea></label><button class="btn utama" id="ok">Simpan</button></div>`, (lb, tutup) => {
    lb.addEventListener('click', e => { const b = e.target.closest('[data-st]'); if (b) $$('[data-st]', lb).forEach(x => x.classList.toggle('on', x === b)); });
    $('#ok', lb).onclick = async () => {
      const status = $('[data-st].on', lb).dataset.st, catatan = $('#cat', lb).value;
      tutup();
      // tampilkan perubahan seketika, kirim di latar; kembalikan bila gagal
      const daftar = Data.lihat('disp.list', {}) || [], det = Router.q.id ? Data.lihat('surat.detail', reqDetail()[0][1]) : null;
      const ubah = daftar.concat(det ? det.disposisi : []).filter(x => x.id === id), lama = ubah.map(x => x.status);
      ubah.forEach(x => x.status = status); Router.segarkan();
      try {
        await tulis('disp.status', { id, status, catatan }, { sesudah: [['disp.list', {}], ['dash.data', {}], ['masuk.list', {}]].concat(Router.q.id ? reqDetail() : []) });
      } catch (er) { ubah.forEach((x, i) => x.status = lama[i]); toast(er.message, 'bad'); }
      Router.segarkan();
    };
  });
};

/* ---------- notifikasi ---------- */
HAL.notifikasi = {
  judul: 'Notifikasi', sempit: true, muat: () => [['notif.list', {}]],
  gambar([n]) {
    const gaya = { tempo: ['c-dng', 'awas'], disposisi: ['c-warn', 'cabang'], masuk: ['c-in', 'masuk'], keluar: ['c-out', 'keluar'] };
    return `<div class="tumpuk"><div class="baris antara"><h1>Notifikasi</h1>${n.some(x => x.dibaca !== 'Ya') ? '<button class="btn polos" data-aksi="bacaSemua">Tandai semua dibaca</button>' : ''}</div>
    ${n.length ? `<div class="rapat">${n.map(x => { const g = gaya[x.jenis] || ['', 'lonceng']; return `<button data-aksi="bukaNotif" data-id="${x.id}" data-ke="${esc(x.tautan)}" style="${x.dibaca === 'Ya' ? 'opacity:.7' : ''}"><span class="logo ${g[0]}" style="width:40px;height:40px">${ik(g[1])}</span><span class="tumbuh"><b>${esc(x.judul)}</b><span class="potong">${esc(x.isi)}</span><span class="kecil muted">${lalu(x.waktu)}</span></span>${x.dibaca !== 'Ya' ? '<span style="color:var(--primary)">●</span>' : ''}</button>`; }).join('')}</div>` : kosong('lonceng', 'Belum ada notifikasi.')}</div>`;
  }
};
function tandaiBaca(id) {
  const n = Data.lihat('notif.list', {}) || []; let jml = 0;
  n.forEach(x => { if (x.dibaca !== 'Ya' && (!id || x.id === id)) { x.dibaca = 'Ya'; jml++; } });
  if (!jml) return;
  Sesi.boot.belum = id ? Math.max(0, Sesi.boot.belum - jml) : 0; Kerangka.gambar();
  tulis('notif.baca', { id: id || '' }, { diam: true, pesan: false, sesudah: [['notif.list', {}]] }).catch(() => { });
}
AKSI.bacaSemua = () => { tandaiBaca(); Router.segarkan(); };
AKSI.bukaNotif = el => { const ke = el.dataset.ke; Router.ke(/^#\/[\w\/?=&-]+$/.test(ke) ? ke : '#/beranda'); tandaiBaca(el.dataset.id); };

/* ---------- pencarian ---------- */
HAL.cari = {
  judul: 'Pencarian', kembali: true, samping: true, formulir: true, muat: () => [['masuk.list', {}], ['keluar.list', {}]],
  kepala: () => 'Pencarian',
  gambar() {
    const f = Router.hst.cari || (Router.hst.cari = { c: '', sifat: '', status: '', unit: '', klas: '', dari: '', sampai: '' });
    const sel = (n, arr, awal) => `<select class="inp" data-f="${n}" style="margin:0">${opsi(arr, f[n], awal)}</select>`;
    return `<div class="tumpuk"><input class="inp" style="margin:0" id="cq" placeholder="Nomor, perihal, asal / tujuan…" value="${esc(f.c)}">
    <details ${f.sifat || f.status || f.dari ? 'open' : ''}><summary class="btn">${ik('filter')}Filter</summary><div class="g2" style="margin-top:8px">
    <label class="kecil">Dari tanggal<input type="date" class="inp" data-f="dari" value="${f.dari}"></label><label class="kecil">Sampai<input type="date" class="inp" data-f="sampai" value="${f.sampai}"></label>
    ${sel('sifat', ['Biasa', 'Penting', 'Segera', 'Rahasia'], 'Semua sifat')}${sel('status', ['Baru', 'Didisposisi', 'Diproses', 'Selesai', 'Draf', 'Terkirim', 'Arsip'], 'Semua status')}</div></details>
    <div id="hasil" class="tumpuk"></div></div>`;
  },
  pasang(el, [m, k]) {
    const f = Router.hst.cari;
    const isi = () => {
      if (!f.c && !f.sifat && !f.status && !f.dari && !f.sampai) return $('#hasil').innerHTML = kosong('cari', 'Ketik kata kunci atau pilih filter.');
      const saring = (arr, tgl) => arr.filter(s => cocok(s, f.c) && (!f.sifat || s.sifat === f.sifat) && (!f.status || s.status === f.status) && (!f.dari || s[tgl] >= f.dari) && (!f.sampai || s[tgl] <= f.sampai));
      const a = saring(m, 'tgl_diterima'), b = saring(k, 'tgl_surat');
      $('#hasil').innerHTML = `${a.length ? `<h2>Surat Masuk (${a.length})</h2><div class="daftar">${a.slice(0, 30).map(s => kartuMasuk(s, f.c)).join('')}</div>` : ''}${b.length ? `<h2 style="color:var(--out)">Surat Keluar (${b.length})</h2><div class="daftar">${b.slice(0, 30).map(s => kartuKeluar(s, f.c)).join('')}</div>` : ''}${a.length + b.length ? '' : kosong('cari', 'Tidak ditemukan.')}`;
    };
    isi();
    $('#cq').oninput = e => { f.c = e.target.value; isi(); };
    el.onchange = e => { const x = e.target.closest('[data-f]'); if (x) { f[x.dataset.f] = x.value; isi(); } };
    if (!f.c) $('#cq').focus();
  },
  tinggal() { $('#isi').onchange = null; }
};

/* ---------- kalender kecil ---------- */
const Kalender = {
  geser: 0,
  html() {
    const now = hariIni(), d = new Date(Date.UTC(+now.slice(0, 4), +now.slice(5, 7) - 1 + this.geser, 1));
    const th = d.getUTCFullYear(), bl = d.getUTCMonth(), awal = d.getUTCDay(), jml = new Date(Date.UTC(th, bl + 1, 0)).getUTCDate();
    let sel = '';
    for (let i = 0; i < awal; i++) sel += '<span></span>';
    for (let t = 1; t <= jml; t++) {
      const iso = `${th}-${String(bl + 1).padStart(2, '0')}-${String(t).padStart(2, '0')}`;
      sel += `<span class="${iso === now ? 'kini' : ''}${(awal + t - 1) % 7 === 0 ? ' mgg' : ''}">${t}</span>`;
    }
    return `<div class="kalender" aria-label="Kalender"><div class="kal-atas"><button data-aksi="kalender" data-n="-1" aria-label="Bulan sebelumnya">‹</button><button data-aksi="kalender" data-n="0" title="Kembali ke bulan ini">${NAMA_BLN[bl]} ${th}</button><button data-aksi="kalender" data-n="1" aria-label="Bulan berikutnya">›</button></div>
    <div class="kal-isi">${['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((h, i) => `<b class="${i ? '' : 'mgg'}">${h}</b>`).join('')}${sel}</div></div>`;
  }
};
AKSI.kalender = el => { const n = +el.dataset.n; Kalender.geser = n ? Kalender.geser + n : 0; $$('.kalender').forEach(k => k.outerHTML = Kalender.html()); };

/* ---------- menu ---------- */
HAL.menu = {
  judul: 'Menu', sempit: true,
  gambar() {
    const su = Sesi.me.peran === 'superadmin';
    const item = (h, i, t, k, kls) => `<a href="${h}" class="${kls || ''}">${ik(i)}<span class="tumbuh"><b>${t}</b><span class="kecil muted potong">${k}</span></span>${ik('kanan')}</a>`;
    return `<div class="tumpuk"><h1>Menu</h1>
    <div class="rapat">${item('#/profil', 'akun', esc(Sesi.me.nama), esc(Sesi.me.peran + (Sesi.me.unit ? ' · ' + Sesi.me.unit : '')))}</div>
    <div class="rapat hp">${item('#/cari', 'cari', 'Pencarian', 'Cari dan saring semua surat')}${item('#/laporan', 'laporan', 'Laporan', 'Rekap, grafik, unduh Excel/PDF', 'hp')}${Sesi.admin() ? item('#/agenda', 'buku', 'Buku Agenda', 'Cetak resmi per periode', 'hp') : ''}${item('#/scan', 'qr', 'Pindai QR', 'Buka surat dari lembar disposisi', 'hp')}</div>
    ${su ? `<div class="rapat">${item('#/pengguna', 'orang', 'Pengguna', 'Akun, peran, unit, nomor WA')}${item('#/referensi', 'daftar', 'Referensi', 'Unit, jenis, instruksi, penandatangan')}${item('#/pengaturan', 'atur', 'Pengaturan', 'Instansi, nomor surat, WhatsApp, cadangan')}${item('#/ai', 'ai', 'Penyedia AI', 'Pembacaan nomor surat otomatis')}${item('#/log', 'log', 'Log Aktivitas', 'Jejak perubahan')}</div>` : ''}
    <div class="rapat"><button data-aksi="tema">${ik('bulan')}<span class="tumbuh"><b>Mode terang / gelap</b></span></button><button data-aksi="pasang">${ik('pasang')}<span class="tumbuh"><b>Pasang di layar utama</b></span></button><button class="hp" data-aksi="keluar">${ik('keluar-app')}<span class="tumbuh"><b>Keluar</b></span></button></div><div class="hp">${Kalender.html()}</div></div>`;
  }
};
AKSI.bukaMasuk = el => {
  const buka = el.getAttribute('aria-expanded') !== 'true';
  Kerangka.bukaMasuk = buka; el.setAttribute('aria-expanded', buka); el.nextElementSibling.hidden = !buka;
};
AKSI.tema = () => { const t = document.documentElement.dataset.tema === 'gelap' ? 'terang' : 'gelap'; document.documentElement.dataset.tema = t; Simpan.set('as_tema', t); };
AKSI.pasang = () => { if (promptPasang) { promptPasang.prompt(); promptPasang = null; } else toast('Buka menu peramban lalu pilih "Tambahkan ke layar utama". Di iPhone: tombol Bagikan → Tambah ke Layar Utama.'); };
AKSI.keluar = async () => { if (!await yakin('Keluar dari akun ini?', 'Keluar')) return; Sesi.bersih(); history.replaceState(null, '', '#/'); Router.tampil(); };

async function masukDengan(aksi, isi) {
        Data.hapusSemua();
        // login + kerangka + beranda dalam satu panggilan
        const res = await API.panggil(aksi, isi, { sesudah: [['auth.boot', {}], ['dash.data', {}]] });
        API.setToken(res.data.token);
        const [boot, dash] = res.sesudah || [];
        if (boot && boot.ok) Sesi.terapkan(boot.data); else await Sesi.muat();
        if (dash && dash.ok) Data.c[Data.kunci('dash.data', {})] = { d: dash.data, t: Date.now() };
        if (location.hash && location.hash !== '#/') Router.tampil(); else Router.ke('#/beranda');
        prefetchUtama();
}
async function pasangGoogle(form) {
  try {
    const id = (await API.panggil('auth.config', {})).data.googleClientId;
    if (!id) return;
    const pasang = () => {
      if (!form.isConnected) return;
      const el = document.createElement('div'); el.style.cssText = 'display:flex;justify-content:center;margin-top:12px';
      form.appendChild(el);
      google.accounts.id.initialize({ client_id: id, callback: r => masukDengan('auth.google', { idToken: r.credential }).catch(er => toast(er.message, 'bad')) });
      google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', width: 280, text: 'signin_with', locale: 'id' });
    };
    if (window.google && google.accounts) return pasang();
    const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.onload = pasang; document.head.appendChild(sc);
  } catch (e) { /* mode demo atau backend lama: tombol tidak ditampilkan */ }
}

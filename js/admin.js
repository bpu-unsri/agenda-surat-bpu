/* Profil, pengguna, referensi, pengaturan, penyedia AI, log aktivitas. */
'use strict';
const hanyaSuper = () => Sesi.me.peran === 'superadmin';
const tolak = `<div class="kosong">Halaman ini khusus Superadmin.</div>`;
const nilaiForm = f => Object.fromEntries(new FormData(f).entries());

HAL.profil = {
  judul: 'Profil', kembali: true, sempit: true, formulir: true,
  gambar() {
    const me = Sesi.boot.me;
    return `<div class="tumpuk"><form class="kartu tumpuk" id="fp"><div class="baris"><span class="avatar" style="width:48px;height:48px">${esc(inisial(me.nama))}</span><div><h3>${esc(me.nama)}</h3><p class="kecil muted">${esc(me.email)} · ${esc(me.peran)}${me.unit ? ' · ' + esc(me.unit) : ''}</p></div></div>
    <label class="f">Nomor WhatsApp<input class="inp" name="no_wa" inputmode="tel" value="${esc(me.no_wa)}" placeholder="08…"></label>
    <label class="baris" style="min-height:44px"><input type="checkbox" name="wa" ${me.terima_wa ? 'checked' : ''} style="width:20px;height:20px"> Terima pemberitahuan surat lewat WhatsApp</label>
    <p class="kecil muted">Pemberitahuan disposisi dan jatuh tempo tetap dikirim.</p><button class="btn utama">Simpan Profil</button></form>
    <form class="kartu tumpuk" id="fs"><h3>Ganti Kata Sandi</h3><label class="f">Sandi lama<input class="inp" type="password" name="lama" autocomplete="current-password" required></label><label class="f">Sandi baru (min. 8, huruf & angka)<input class="inp" type="password" name="baru" autocomplete="new-password" required></label><button class="btn">Ganti Sandi</button></form></div>`;
  },
  pasang() {
    $('#fp').onsubmit = e => { e.preventDefault(); const f = e.target; sibuk($('button', f), () => tulis('profil.simpan', { no_wa: f.no_wa.value, terima_wa: f.wa.checked }).catch(er => toast(er.message, 'bad'))); };
    $('#fs').onsubmit = e => {
      e.preventDefault(); const f = e.target;
      sibuk($('button', f), async () => { try { const r = await API.panggil('auth.gantiSandi', nilaiForm(f)); API.setToken(r.data.token); toast(r.pesan); f.reset(); } catch (er) { toast(er.message, 'bad'); } });
    };
  }
};

HAL.pengguna = {
  judul: 'Pengguna', kembali: true, muat: () => hanyaSuper() ? [['pengguna.list', {}]] : [],
  gambar([u]) {
    if (!u) return tolak;
    return `<div class="tumpuk"><div class="baris antara"><h1>Pengguna</h1><button class="btn utama" data-aksi="formPengguna">${ik('plus')}Tambah</button></div>
    <div class="daftar">${u.map(x => `<button class="kartu klik" data-aksi="formPengguna" data-id="${x.id}" style="text-align:left;cursor:pointer"><div class="baris antara"><h3>${esc(x.nama)}</h3><span class="chip ${x.aktif === 'Ya' ? 'c-out' : 'c-dng'}">${x.aktif === 'Ya' ? 'Aktif' : 'Nonaktif'}</span></div><p class="kecil muted">${esc(x.email)}</p><p class="kecil">${esc(x.peran)} · ${esc(x.unit || '—')} · ${esc(x.no_wa || 'tanpa WA')}</p></button>`).join('')}</div></div>`;
  }
};
AKSI.formPengguna = el => {
  const u = (Data.lihat('pengguna.list', {}) || []).find(x => x.id === el.dataset.id) || { peran: 'staf', aktif: 'Ya' };
  lembar(`${judulLembar(u.id ? 'Ubah Pengguna' : 'Tambah Pengguna')}<form class="tumpuk" id="fu">
    <label class="f">Nama<input class="inp" name="nama" value="${esc(u.nama)}" required></label><label class="f">Email<input class="inp" type="email" name="email" value="${esc(u.email)}" required></label>
    <label class="f">Nomor WhatsApp<input class="inp" name="no_wa" value="${esc(u.no_wa)}" inputmode="tel"></label>
    <div class="g2"><label class="f">Peran<select class="inp" name="peran">${opsi(['staf', 'admin', 'superadmin'], u.peran)}</select></label><label class="f">Unit<select class="inp" name="unit">${opsi(daftarUnit(), u.unit, '—')}</select></label></div>
    <label class="f">${u.id ? 'Sandi baru (kosongkan bila tidak diganti)' : 'Sandi awal'}<input class="inp" name="sandi" autocomplete="new-password" ${u.id ? '' : 'required'}></label>
    <label class="baris" style="min-height:44px"><input type="checkbox" name="ak" ${u.aktif === 'Ya' ? 'checked' : ''} style="width:20px;height:20px"> Akun aktif</label>
    <button class="btn utama">Simpan</button></form>`, (lb, tutup) => {
    $('#fu', lb).onsubmit = e => {
      e.preventDefault(); const f = e.target, d = nilaiForm(f); d.id = u.id || ''; d.aktif = f.ak.checked;
      sibuk($('button.utama', f), async () => { try { await tulis('pengguna.simpan', d, { sesudah: [['pengguna.list', {}]] }); tutup(); Router.segarkan(); } catch (er) { toast(er.message, 'bad'); } });
    };
  });
};

const REF = [['unit', 'Unit', 'Kode unit (untuk nomor surat)'], ['klasifikasi', 'Klasifikasi Arsip', 'Kode, mis. TU.01'], ['jenis', 'Jenis Surat', ''], ['instruksi', 'Instruksi Disposisi', ''], ['penandatangan', 'Penandatangan', '']];
HAL.referensi = {
  judul: 'Referensi', kembali: true, sempit: true, formulir: true,
  gambar() {
    if (!hanyaSuper()) return tolak;
    return `<div class="tumpuk"><h1>Referensi</h1>${REF.map(([t, judul, kode]) => `<div class="kartu tumpuk" style="gap:8px"><h3>${judul}</h3>
    <div class="baris bungkus">${(Sesi.boot.ref[t] || []).map(x => `<span class="chip">${x.kode ? esc(x.kode) + ' · ' : ''}${esc(x.nama)}<button data-aksi="hapusRef" data-t="${t}" data-n="${esc(x.nama)}" aria-label="Hapus" style="border:0;background:none;cursor:pointer;display:grid;min-width:24px;min-height:24px;place-items:center">${ik('x')}</button></span>`).join('')}</div>
    <form class="baris" data-ref="${t}">${kode ? `<input class="inp" name="kode" placeholder="${kode}" style="margin:0;max-width:40%">` : ''}<input class="inp" name="nama" placeholder="Nama" required style="margin:0"><button class="btn">${ik('plus')}</button></form></div>`).join('')}</div>`;
  },
  pasang() {
    $$('[data-ref]').forEach(f => f.onsubmit = e => { e.preventDefault(); sibuk($('button', f), async () => { try { await tulis('ref.simpan', Object.assign({ tipe: f.dataset.ref }, nilaiForm(f))); Router.segarkan(); } catch (er) { toast(er.message, 'bad'); } }); });
  }
};
AKSI.hapusRef = async el => { if (!await yakin(`Hapus "${el.dataset.n}" dari referensi?`, 'Hapus', true)) return; await tulis('ref.simpan', { tipe: el.dataset.t, nama: el.dataset.n, hapus: true }); Router.segarkan(); };

const ATUR = [['Instansi & Laporan', [['instansi', 'Nama instansi (singkat)'], ['kop', 'Kop surat (nama lengkap)'], ['alamat', 'Alamat'], ['pimpinan', 'Nama/jabatan pimpinan pemberi disposisi'], ['pengesah', 'Nama pengesah buku agenda'], ['jabatan_pengesah', 'Jabatan pengesah']]],
  ['Surat', [['format_nomor', 'Format nomor keluar: {urut} {kode_unit} {kode_klasifikasi} {bulan} {tahun}'], ['maks_mb', 'Batas ukuran berkas (MB)'], ['url_aplikasi', 'URL aplikasi (untuk tautan di WhatsApp)']]],
  ['WhatsApp (Fonnte)', [['wa_aktif', 'Kirim WhatsApp (Ya / Tidak)'], ['wa_masuk_tambahan', 'Nomor tambahan untuk surat masuk (pisahkan koma)'], ['wa_keluar_tambahan', 'Nomor tambahan untuk surat keluar'], ['tpl_masuk', 'Templat surat masuk', 1], ['tpl_keluar', 'Templat surat keluar', 1], ['tpl_disposisi', 'Templat disposisi', 1], ['tpl_ingat', 'Templat pengingat', 1]]]];
HAL.pengaturan = {
  judul: 'Pengaturan', kembali: true, sempit: true, formulir: true, muat: () => hanyaSuper() ? [['atur.ambil', {}]] : [],
  gambar([a]) {
    if (!a) return tolak;
    const v = Object.assign({}, a.nilai); if (!v.url_aplikasi) v.url_aplikasi = location.origin + location.pathname; if (!v.wa_aktif) v.wa_aktif = 'Ya';
    return `<form class="tumpuk" id="fa"><h1>Pengaturan</h1>${ATUR.map(([judul, isian]) => `<div class="kartu tumpuk"><h3>${judul}</h3>${judul.startsWith('Whats') ? `<label class="f">Token Fonnte ${a.fonnte ? `<span class="chip c-out">tersimpan ${esc(a.fonnte)}</span>` : '<span class="chip c-dng">belum diisi</span>'}<input class="inp" type="password" name="_fonnte" autocomplete="off" placeholder="${a.fonnte ? 'Isi hanya untuk mengganti' : 'Tempel token perangkat'}"></label>` : ''}
    ${isian.map(([k, l, panjang]) => `<label class="f">${l}${panjang ? `<textarea class="inp" name="${k}" rows="5">${esc(v[k])}</textarea>` : `<input class="inp" name="${k}" value="${esc(v[k])}">`}</label>`).join('')}</div>`).join('')}
    <button class="btn utama">Simpan Pengaturan</button>
    <div class="kartu tumpuk"><h3>Uji WhatsApp</h3><div class="baris"><input class="inp" id="nomorUji" placeholder="08…" style="margin:0"><button type="button" class="btn" data-aksi="ujiWa">Kirim uji</button></div>
    <div class="baris antara"><b>Antrean terakhir</b><button type="button" class="btn polos" data-aksi="ulangWa">Kirim ulang yang gagal</button></div>
    ${a.antrean.length ? a.antrean.map(w => `<div class="baris antara kecil"><span class="mono">${esc(w.tujuan)}</span><span class="tumbuh muted potong">${esc(w.galat)}</span><span class="chip ${w.status === 'Terkirim' ? 'c-out' : w.status === 'Gagal' ? 'c-dng' : 'c-warn'}">${esc(w.status)}</span></div>`).join('') : '<p class="muted kecil">Belum ada pesan.</p>'}</div>
    <div class="kartu tumpuk"><h3>Data</h3><button type="button" class="btn" data-aksi="cadangkan">${ik('unduh')}Buat cadangan spreadsheet</button><button type="button" class="btn" data-aksi="segarkanCache">${ik('segarkan')}Muat ulang data dari Sheets</button><p class="kecil muted">Pakai setelah mengubah data langsung di Google Sheets.</p></div></form>`;
  },
  pasang() {
    const f = $('#fa'); if (!f) return;
    f.onsubmit = e => {
      e.preventDefault(); const n = nilaiForm(f), token = n._fonnte; delete n._fonnte;
      sibuk($('button.utama', f), async () => { try { await tulis('atur.simpan', { nilai: n, fonnte: token }, { sesudah: [['atur.ambil', {}]] }); Router.tampil(); } catch (er) { toast(er.message, 'bad'); } });
    };
  }
};
AKSI.ujiWa = el => sibuk(el, () => tulis('wa.uji', { nomor: $('#nomorUji').value }, { sesudah: [['atur.ambil', {}]] }));
AKSI.ulangWa = el => sibuk(el, () => tulis('wa.ulang', {}, { sesudah: [['atur.ambil', {}]] }));
AKSI.cadangkan = el => sibuk(el, () => tulis('backup.buat', {}));
AKSI.segarkanCache = el => sibuk(el, async () => { await tulis('cache.bersihkan', {}); Data.hapusSemua(); prefetchUtama(); });

HAL.ai = {
  judul: 'Penyedia AI', kembali: true, sempit: true, formulir: true,
  gambar: () => hanyaSuper() ? '<div class="tumpuk"><h1>Penyedia AI</h1><div id="panelAi"></div></div>' : tolak,
  async pasang() {
    const el = $('#panelAi'); if (!el) return;
    await muatSkrip('js/ai-setup.js');
    AiSetup.pasang(el, {
      api: async (aksi, data) => { try { const r = await API.panggil(aksi, data, { diam: true, batasMs: 90000 }); return { success: true, data: r.data, message: r.pesan }; } catch (e) { return { success: false, message: e.message }; } },
      toast: (p, j) => toast(p, j),
      konfirmasi: (html, op) => { const d = document.createElement('div'); d.innerHTML = html; return yakin(d.textContent, op && op.ok, op && op.bahaya); }
    });
  }
};

HAL.log = {
  judul: 'Log Aktivitas', kembali: true, muat: () => hanyaSuper() ? [['log.list', {}]] : [],
  gambar([l]) {
    if (!l) return tolak;
    return `<div class="tumpuk"><h1>Log Aktivitas</h1><div class="gulir">${tabel(['Waktu', 'Pengguna', 'Aksi', 'Keterangan'], l.map(x => [x.waktu.replace('T', ' '), x.pengguna, x.aksi, x.ringkasan]))}</div></div>`;
  }
};

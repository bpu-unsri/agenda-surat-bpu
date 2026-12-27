/* Berkas: kamera, potong/putar/kontras, gabung halaman jadi PDF, formulir catat surat, pratinjau. */
'use strict';
function muatGambar(src) { return new Promise((ok, gagal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => gagal(new Error('Gambar tidak bisa dibuka.')); i.src = src; }); }
function keKanvas(sumber, lebar, tinggi, maks) {
  const s = Math.min(1, maks / Math.max(lebar, tinggi)), c = document.createElement('canvas');
  c.width = Math.round(lebar * s); c.height = Math.round(tinggi * s);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(sumber, 0, 0, c.width, c.height); return c;
}
const bacaDataUrl = file => new Promise((ok, gagal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => gagal(new Error('Berkas tidak bisa dibaca.')); r.readAsDataURL(file); });
const b64Dari = url => url.slice(url.indexOf(',') + 1);
const byteB64 = b64 => Math.floor(b64.length * 3 / 4);
function blobB64(b64, mime) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Blob([u], { type: mime }); }

/* PDF sederhana: satu JPEG per halaman A4 */
function buatPdf(halaman) {
  const enc = s => new TextEncoder().encode(s), bagian = [], posisi = []; let panjang = 0, n = 0;
  const tulis = x => { const b = typeof x === 'string' ? enc(x) : x; bagian.push(b); panjang += b.length; };
  const obj = (isi, biner) => { posisi[n] = panjang; tulis(`${++n} 0 obj\n${isi}`); if (biner) { tulis('\nstream\n'); tulis(biner); tulis('\nendstream'); } tulis('\nendobj\n'); };
  tulis('%PDF-1.4\n');
  obj('<< /Type /Catalog /Pages 2 0 R >>');
  obj(`<< /Type /Pages /Count ${halaman.length} /Kids [${halaman.map((h, i) => (3 + i * 3) + ' 0 R').join(' ')}] >>`);
  halaman.forEach((h, i) => {
    const landscape = h.w > h.h, W = landscape ? 842 : 595, H = landscape ? 595 : 842, s = Math.min(W / h.w, H / h.h), w = h.w * s, t = h.h * s, no = 3 + i * 3;
    obj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /I ${no + 2} 0 R >> >> /Contents ${no + 1} 0 R >>`);
    const isi = `q ${w.toFixed(2)} 0 0 ${t.toFixed(2)} ${((W - w) / 2).toFixed(2)} ${((H - t) / 2).toFixed(2)} cm /I Do Q`;
    obj(`<< /Length ${isi.length} >>`, enc(isi));
    const s2 = atob(b64Dari(h.url)), u = new Uint8Array(s2.length); for (let k = 0; k < s2.length; k++) u[k] = s2.charCodeAt(k);
    obj(`<< /Type /XObject /Subtype /Image /Width ${h.w} /Height ${h.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${u.length} >>`, u);
  });
  const xref = panjang;
  tulis(`xref\n0 ${n + 1}\n0000000000 65535 f \n` + posisi.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${n + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(bagian, { type: 'application/pdf' });
}

/* ---------- editor satu halaman: potong, putar, kontras ---------- */
function editorHalaman(wadah, kanvasAwal) {
  let asli = kanvasAwal, kontras = false, kotak = null;
  wadah.innerHTML = '<div class="potong-wadah"><canvas></canvas><div class="potong-kotak" hidden><i data-s="ka" style="left:0;top:0"></i><i data-s="kn" style="left:100%;top:0"></i><i data-s="bk" style="left:0;top:100%"></i><i data-s="bn" style="left:100%;top:100%"></i></div></div>';
  const bungkus = wadah.firstChild, cv = $('canvas', bungkus), kt = $('.potong-kotak', bungkus);
  const tajamkan = c => {
    const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), p = d.data, lut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) lut[i] = (i - 128) * 1.45 + 142;
    for (let i = 0; i < p.length; i += 4) { p[i] = lut[p[i]]; p[i + 1] = lut[p[i + 1]]; p[i + 2] = lut[p[i + 2]]; }
    x.putImageData(d, 0, 0);
  };
  const gambar = () => {
    cv.width = asli.width; cv.height = asli.height; cv.getContext('2d').drawImage(asli, 0, 0);
    if (kontras) tajamkan(cv);
    cv.style.maxWidth = '100%'; cv.style.maxHeight = Math.max(200, innerHeight - 250) + 'px';
  };
  const letak = () => { kt.hidden = !kotak; if (kotak) Object.assign(kt.style, { left: kotak.x * 100 + '%', top: kotak.y * 100 + '%', width: kotak.w * 100 + '%', height: kotak.h * 100 + '%' }); };
  kt.onpointerdown = e => {
    e.preventDefault(); const sudut = e.target.dataset.s, r = cv.getBoundingClientRect(), k0 = { ...kotak }, x0 = e.clientX, y0 = e.clientY;
    const gerak = ev => {
      const dx = (ev.clientX - x0) / r.width, dy = (ev.clientY - y0) / r.height, batas = (v, a, b) => Math.max(a, Math.min(b, v));
      if (!sudut) { kotak.x = batas(k0.x + dx, 0, 1 - k0.w); kotak.y = batas(k0.y + dy, 0, 1 - k0.h); }
      else {
        let x1 = k0.x, y1 = k0.y, x2 = k0.x + k0.w, y2 = k0.y + k0.h;
        if (sudut[0] === 'k') { if (sudut === 'ka') { x1 = batas(x1 + dx, 0, x2 - .1); y1 = batas(y1 + dy, 0, y2 - .1); } else { x2 = batas(x2 + dx, x1 + .1, 1); y1 = batas(y1 + dy, 0, y2 - .1); } }
        else { if (sudut === 'bk') { x1 = batas(x1 + dx, 0, x2 - .1); } else { x2 = batas(x2 + dx, x1 + .1, 1); } y2 = batas(y2 + dy, y1 + .1, 1); }
        kotak = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
      }
      letak();
    };
    const lepas = () => { removeEventListener('pointermove', gerak); removeEventListener('pointerup', lepas); };
    addEventListener('pointermove', gerak); addEventListener('pointerup', lepas);
  };
  const potongSekarang = () => {
    if (!kotak) return;
    const c = document.createElement('canvas'); c.width = Math.round(asli.width * kotak.w); c.height = Math.round(asli.height * kotak.h);
    c.getContext('2d').drawImage(asli, asli.width * kotak.x, asli.height * kotak.y, c.width, c.height, 0, 0, c.width, c.height);
    asli = c; kotak = null; gambar(); letak();
  };
  gambar();
  return {
    potong() { if (kotak) potongSekarang(); else { kotak = { x: .06, y: .06, w: .88, h: .88 }; letak(); } return !!kotak; },
    putar() { potongSekarang(); const c = document.createElement('canvas'); c.width = asli.height; c.height = asli.width; const x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(asli, 0, 0); asli = c; gambar(); },
    kontras() { kontras = !kontras; gambar(); return kontras; },
    hasil() { potongSekarang(); if (kontras) { kontras = false; const c = keKanvas(asli, asli.width, asli.height, 1e5); tajamkan(c); asli = c; gambar(); } return { url: asli.toDataURL('image/jpeg', .82), w: asli.width, h: asli.height }; }
  };
}
const tombolEdit = () => `<button class="btn" data-e="potong">${ik('potong')}Potong</button><button class="btn" data-e="putar">${ik('putar')}Putar</button><button class="btn" data-e="kontras">${ik('kontras')}Kontras</button>`;

/* ---------- kamera ---------- */
const Kamera = {
  el: null, aliran: null,
  async buka(selesai, pilihBerkas) {
    this.tutup();
    const el = this.el = document.createElement('div'); el.className = 'kamera'; document.body.appendChild(el);
    let arah = 'environment', senter = false, jumlah = 0;
    const layarBidik = () => {
      el.innerHTML = `<div class="bar"><button class="ikonbtn" data-k="tutup" aria-label="Tutup">${ik('x')}</button><b>Ambil Foto Surat</b><span class="baris"><button class="ikonbtn" data-k="senter" aria-label="Senter">${ik('kilat')}</button><button class="ikonbtn" data-k="balik" aria-label="Ganti kamera">${ik('putar-kamera')}</button></span></div>
      <div class="layar"><video autoplay playsinline muted></video><div class="bingkai"></div></div><div class="kecil" style="text-align:center;padding:6px">Posisikan surat di dalam bingkai agar teks terbaca jelas</div>
      <div class="bar" style="padding:16px 32px"><button class="btn" data-k="tutup">${jumlah ? 'Selesai (' + jumlah + ')' : 'Batal'}</button><button class="jepret" data-k="jepret" aria-label="Jepret"></button><button class="ikonbtn" data-k="galeri" aria-label="Pilih berkas">${ik('folder')}</button></div>`;
      if (this.aliran) $('video', el).srcObject = this.aliran;
    };
    const nyalakan = async () => {
      this.matikan();
      this.aliran = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: arah }, width: { ideal: 2560 }, height: { ideal: 1920 } }, audio: false });
      if (this.el !== el) return this.matikan();
      const v = $('video', el); if (v) v.srcObject = this.aliran;
    };
    let edit = null;
    el.onclick = async e => {
      const b = e.target.closest('[data-k],[data-e]'); if (!b) return;
      if (b.dataset.e) { edit[b.dataset.e](); return; }
      const k = b.dataset.k;
      if (k === 'tutup') this.tutup();
      else if (k === 'galeri') { this.tutup(); pilihBerkas(); }
      else if (k === 'balik') { arah = arah === 'environment' ? 'user' : 'environment'; nyalakan().catch(() => toast('Kamera tidak bisa diganti.', 'bad')); }
      else if (k === 'senter') { const t = this.aliran && this.aliran.getVideoTracks()[0]; if (t) { senter = !senter; t.applyConstraints({ advanced: [{ torch: senter }] }).catch(() => toast('Senter tidak didukung perangkat ini.')); } }
      else if (k === 'jepret') {
        const v = $('video', el); if (!v.videoWidth) return;
        const c = keKanvas(v, v.videoWidth, v.videoHeight, 1800);
        el.innerHTML = `<div class="bar"><button class="ikonbtn" data-k="ulang" aria-label="Ulangi">${ik('kembali')}</button><b>Periksa Foto</b><span style="width:44px"></span></div><div class="layar"></div>
        <div class="bar" style="justify-content:center;flex-wrap:wrap">${tombolEdit()}</div><div class="bar"><button class="btn" data-k="ulang">Ulangi</button><button class="btn" data-k="tambah">${ik('plus')}Halaman</button><button class="btn aksen" data-k="pakai">Gunakan Foto</button></div>`;
        edit = editorHalaman($('.layar', el), c);
      } else if (k === 'ulang') layarBidik();
      else if (k === 'tambah' || k === 'pakai') { selesai(edit.hasil()); jumlah++; if (k === 'pakai') this.tutup(); else layarBidik(); }
    };
    layarBidik();
    try { if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('tidak ada'); await nyalakan(); }
    catch (e) { if (this.el !== el) return; this.tutup(); toast('Kamera tidak tersedia atau izin ditolak. Pilih berkas saja.'); pilihBerkas(true); }
  },
  matikan() { if (this.aliran) { this.aliran.getTracks().forEach(t => t.stop()); this.aliran = null; } },
  tutup() { this.matikan(); if (this.el) { this.el.remove(); this.el = null; } }
};
function editorDialog(hal, simpan) {
  const el = document.createElement('div'); el.className = 'kamera'; document.body.appendChild(el);
  el.innerHTML = `<div class="bar"><button class="ikonbtn" data-x aria-label="Tutup">${ik('x')}</button><b>Sunting Halaman</b><span style="width:44px"></span></div><div class="layar"></div><div class="bar" style="justify-content:center;flex-wrap:wrap">${tombolEdit()}</div><div class="bar"><button class="btn" data-x>Batal</button><button class="btn aksen" data-ok>Simpan</button></div>`;
  let ed;
  muatGambar(hal.url).then(i => ed = editorHalaman($('.layar', el), keKanvas(i, i.width, i.height, 1800)));
  el.onclick = e => {
    const b = e.target.closest('[data-e]'); if (b && ed) return ed[b.dataset.e]();
    if (e.target.closest('[data-x]')) el.remove();
    else if (e.target.closest('[data-ok]') && ed) { simpan(ed.hasil()); el.remove(); }
  };
}

/* ---------- formulir catat / ubah ---------- */
/* Peminjaman Gedung & Bus: isian dan urutannya sama dengan Input Booking Manual di SIM-Gedung */
const daftarFasilitas = (g, bus) => ((g && g.daftar) || []).filter(x => (x.kategori === 'Bus Kampus') === bus);
const peminjamanDiputus = (s, d) => !!s.ref_id && (d.keputusan === 'Disetujui' || d.keputusan === 'Ditolak');
function formPinjam(s, d, g, admin, now, bus) {
  const diputus = peminjamanDiputus(s, d), daftar = daftarFasilitas(g, bus), apa = bus ? 'Bus' : 'Gedung', mati = diputus ? 'disabled' : '', wajib = diputus ? '' : 'required';
  const pilihan = (daftar.find(x => x.id === d.gedung_id) || daftar.find(x => x.nama === d.fasilitas) || {}).id || '';
  const bintang = ' <b>*</b>';
  const inp = (nama, label, perlu, nilai, extra) => `<label class="f">${label}${perlu ? bintang : ''}<input class="inp" name="${nama}" value="${esc(nilai || '')}" ${perlu ? wajib : ''} ${extra || ''}></label>`;
  const det = (n, label, perlu, extra, awal) => inp('detail_' + n, label, perlu, d[n] || awal, (extra || '') + ' ' + mati);
  const kategori = d.kategori_peminjam || 'Internal Unsri', status = d.keputusan || 'Menunggu Verifikasi';
  const opsiStatus = [['Menunggu Verifikasi', '⏳ Menunggu Verifikasi'], ['Disetujui', '✅ Disetujui (Kunci Jadwal Langsung)']].concat(status === 'Ditolak' ? [['Ditolak', '❌ Ditolak']] : []);
  const gedung = daftar.length
    ? `<label class="f">Pilih ${apa}${bintang}<select class="inp" name="detail_gedung_id" ${wajib} ${mati}><option value="">— Pilih ${apa.toLowerCase()} —</option>${daftar.map(x => `<option value="${esc(x.id)}" ${x.id === pilihan ? 'selected' : ''} ${!x.aktif && x.id !== pilihan ? 'disabled' : ''}>${esc(x.nama)} — ${esc(x.lokasi)}${x.aktif ? '' : ' (perawatan)'}</option>`).join('')}</select></label>`
    : det('fasilitas', 'Nama ' + apa, 1);
  const catatan = !g.tersambung ? `<div class="banner">Belum tersambung ke SIM-Gedung. Ketik nama ${apa.toLowerCase()}; jadwal tidak dibuat otomatis.</div>`
    : g.galat ? `<div class="banner">${esc(g.galat)}${daftar.length ? ' Daftar memakai salinan terakhir.' : ''}</div>`
    : diputus ? '<div class="banner">Jadwal sudah diputuskan. Ubah gedung, tanggal, atau keputusan di SIM-Gedung; di sini hanya data surat dan catatan.</div>'
    : !daftar.length && !s.ref_id ? `<div class="banner">Belum ada ${apa.toLowerCase()} di SIM-Gedung. Tambahkan lewat Kelola Data Gedung${bus ? ' dengan kategori Bus Kampus' : ''}; sementara itu jadwal tidak dibuat otomatis.</div>`
    : !s.id ? '<p class="kecil muted">Disimpan juga ke jadwal SIM-Gedung. Pemohon menerima WhatsApp bila notifikasi SIM-Gedung aktif.</p>' : '';
  return `<div class="kartu tumpuk"><h3>Data Peminjaman</h3>${catatan}${gedung}
    <div class="g2">${det('pemohon', 'Nama Peminjam', 1)}${det('no_hp', 'No. WhatsApp', 1, 'type="tel" inputmode="tel"')}</div>
    <div class="g2"><label class="f">Kategori${bintang}<select class="inp" name="detail_kategori_peminjam" ${mati}>${[['Internal Unsri', 'Internal UNSRI'], ['Umum', 'Umum / Eksternal']].map(([v, t]) => `<option value="${v}" ${v === kategori ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${det('instansi', 'Instansi / Unit', 1, '', s.asal_surat)}</div>
    ${det('acara', 'Nama Acara', 1)}
    ${inp('perihal', 'Perihal Surat', 0, s.perihal, 'maxlength="500" placeholder="Kosongkan untuk perihal otomatis"')}
    ${bus ? det('tujuan_perjalanan', 'Tujuan Perjalanan') + `<div class="g2">${det('jam_berangkat', 'Jam Berangkat', 0, 'type="time"')}${det('jumlah_penumpang', 'Jumlah Penumpang', 0, 'type="number" min="0"')}</div>` : ''}
    <div class="g2">${inp('no_surat', 'Nomor Surat Permohonan', 0, s.no_surat === '-' ? '' : s.no_surat, 'placeholder="2408/UN9.FT/SB2.AF.AF1/2026"')}${inp('tgl_surat', 'Tanggal Surat', 0, s.tgl_surat || now, 'type="date"' + (s.id ? '' : ' data-bawaan="1"'))}</div>
    <div class="g2">${det('tgl_mulai', 'Tanggal Mulai', 1, 'type="date"' + (s.id ? '' : ' data-bawaan="1"'), now)}${det('tgl_selesai', 'Tanggal Selesai', 1, 'type="date"' + (s.id ? '' : ' data-bawaan="1"'), now)}</div>
    <div class="g2">${det('biaya', 'Total Biaya (Rp)', 0, 'type="number" min="0"', '0')}<label class="f">Status Langsung${bintang}<select class="inp" name="detail_keputusan" ${mati}>${opsiStatus.map(([v, t]) => `<option value="${v}" ${v === status ? 'selected' : ''} ${v === 'Disetujui' && !admin && status !== v ? 'disabled' : ''}>${t}</option>`).join('')}</select></label></div>
    <div id="boxNomor" ${status === 'Disetujui' ? '' : 'hidden'}>${det('nomor_balasan', 'Nomor Surat Balasan (dari aplikasi penomoran)', 0, 'placeholder="0502/UN9.BPU/SB3.BPU3/2026"' + (status === 'Disetujui' && !diputus ? ' required' : ''))}</div></div>`;
}
/* total biaya = tarif gedung × jumlah hari, dan kotak nomor balasan mengikuti status */
function pasangFormPinjam(f, g, bus) {
  const hitung = () => {
    const x = f.detail_gedung_id && daftarFasilitas(g, bus).find(r => r.id === f.detail_gedung_id.value); if (!x) return;
    const m = f.detail_tgl_mulai.value, s = f.detail_tgl_selesai.value;
    const hari = m && s && s >= m ? Math.round((new Date(s + 'T00:00:00') - new Date(m + 'T00:00:00')) / 86400000) + 1 : 1;
    f.detail_biaya.value = (f.detail_kategori_peminjam.value === 'Internal Unsri' ? x.tarifInternal : x.tarifUmum) * hari;
  };
  f.addEventListener('change', e => {
    const n = e.target.name;
    if (['detail_gedung_id', 'detail_kategori_peminjam', 'detail_tgl_mulai', 'detail_tgl_selesai'].includes(n)) hitung();
    if (n === 'detail_keputusan') { const ya = e.target.value === 'Disetujui'; $('#boxNomor').hidden = !ya; f.detail_nomor_balasan.required = ya; }
  });
}
const Lampiran = { halaman: [], pdf: null, kosongkan() { this.halaman = []; this.pdf = null; }, ada() { return !!(this.pdf || this.halaman.length); } };
function gambarLampiran() {
  const el = $('#lampiran'); if (!el) return;
  const maks = Sesi.boot.atur.maks_mb, n = Lampiran.halaman.length;
  const rahasia = ($('#sifat .on') || {}).textContent === 'Rahasia';
  el.innerHTML = `<div class="baris antara"><h3>${['Gedung', 'Bus'].includes($('#fSurat').dataset.kat) ? 'Upload Berkas Fisik / Disposisi (Opsional)' : 'Berkas Surat'}</h3>${n > 1 ? `<span class="chip c-out">${n} halaman → 1 PDF</span>` : ''}</div>
  <div class="unggah"><div class="baris" style="justify-content:center;flex-wrap:wrap"><button type="button" class="btn" data-aksi="pilihBerkas">${ik('folder')}Pilih File</button><button type="button" class="btn utama" data-aksi="ambilFoto">${ik('kamera')}Ambil Foto</button></div><span class="kecil muted">PDF, JPG, PNG maksimal ${maks} MB</span></div>
  ${Lampiran.pdf ? `<div class="baris kartu">${ik('berkas')}<span class="tumbuh potong">${esc(Lampiran.pdf.nama)}</span><button type="button" class="ikonbtn" data-aksi="buangPdf" aria-label="Hapus berkas">${ik('sampah')}</button></div>` : ''}
  ${n ? `<div class="halaman-berkas">${Lampiran.halaman.map((h, i) => `<div class="hb" data-aksi="suntingHal" data-i="${i}"><img src="${h.url}" alt="Halaman ${i + 1}"><button type="button" data-aksi="buangHal" data-i="${i}" aria-label="Hapus halaman">${ik('x')}</button></div>`).join('')}</div>` : ''}
  ${Lampiran.ada() ? `<button type="button" class="btn aksen penuh" data-aksi="bacaAi" ${rahasia ? 'disabled' : ''}>${ik('ai')}Baca Nomor Surat Otomatis (AI)</button>
  <span class="kecil muted">${rahasia ? 'Surat rahasia tidak dikirim ke AI. Isi manual.' : 'Halaman pertama dikirim ke layanan AI. Hasilnya saran, periksa sebelum menyimpan.'}</span>` : ''}
  <input type="file" id="file" accept="application/pdf,image/jpeg,image/png" multiple hidden>`;
  $('#file').onchange = e => terimaBerkas(Array.from(e.target.files)).catch(er => toast(er.message, 'bad'));
}
async function terimaBerkas(files) {
  const maks = Sesi.boot.atur.maks_mb * 1048576;
  for (const f of files) {
    if (f.type === 'application/pdf') {
      if (f.size > maks) throw new Error(`${f.name}: melebihi ${Sesi.boot.atur.maks_mb} MB.`);
      Lampiran.pdf = { nama: f.name, b64: b64Dari(await bacaDataUrl(f)) }; Lampiran.halaman = [];
    } else if (f.type === 'image/jpeg' || f.type === 'image/png') {
      if (f.size > 25 * 1048576) throw new Error('Foto terlalu besar.');
      const url = URL.createObjectURL(f);
      try { const i = await muatGambar(url), c = keKanvas(i, i.width, i.height, 1800); Lampiran.halaman.push({ url: c.toDataURL('image/jpeg', .82), w: c.width, h: c.height }); Lampiran.pdf = null; }
      finally { URL.revokeObjectURL(url); }
    } else throw new Error('Format tidak didukung. Gunakan PDF, JPG, atau PNG.');
  }
  gambarLampiran();
}
AKSI.pilihBerkas = () => { const f = $('#file'); f.removeAttribute('capture'); f.click(); };
AKSI.ambilFoto = () => Kamera.buka(h => { Lampiran.halaman.push(h); Lampiran.pdf = null; gambarLampiran(); }, () => $('#file') && $('#file').click());
AKSI.buangHal = el => { Lampiran.halaman.splice(+el.dataset.i, 1); gambarLampiran(); };
AKSI.buangPdf = () => { Lampiran.pdf = null; gambarLampiran(); };
AKSI.suntingHal = el => { const i = +el.dataset.i; editorDialog(Lampiran.halaman[i], h => { Lampiran.halaman[i] = h; gambarLampiran(); }); };
async function paketBerkas() {
  if (Lampiran.pdf) return { b64: Lampiran.pdf.b64 };
  if (!Lampiran.halaman.length) return null;
  const maks = Sesi.boot.atur.maks_mb * 1048576;
  let hal = Lampiran.halaman;
  for (const mutu of [0, .65, .5, .38]) {
    if (mutu) hal = await Promise.all(Lampiran.halaman.map(async h => { const i = await muatGambar(h.url), c = keKanvas(i, h.w, h.h, mutu < .5 ? 1300 : 1600); return { url: c.toDataURL('image/jpeg', mutu), w: c.width, h: c.height }; }));
    const b64 = hal.length === 1 ? b64Dari(hal[0].url) : b64Dari(await bacaDataUrl(buatPdf(hal)));
    if (byteB64(b64) <= maks) return { b64 };
  }
  throw new Error(`Berkas melebihi ${Sesi.boot.atur.maks_mb} MB. Kurangi jumlah halaman.`);
}
AKSI.bacaAi = el => sibuk(el, async () => {
  const f = $('#fSurat');
  const kirim = Lampiran.pdf ? { b64: Lampiran.pdf.b64, mime: 'application/pdf' } : { b64: b64Dari(Lampiran.halaman[0].url), mime: 'image/jpeg' };
  if (!Lampiran.pdf && Lampiran.halaman.length > 1) kirim.lanjutan = await Promise.all(Lampiran.halaman.slice(1, 3).map(async h => b64Dari(keKanvas(await muatGambar(h.url), h.w, h.h, 1600).toDataURL('image/jpeg', .7))));
  const h = (await API.panggil('ai.baca', Object.assign(kirim, { sifat: ($('#sifat .on') || {}).textContent || 'Biasa' }), { batasMs: 90000 })).data;
  let terisi = 0;
  ['no_surat', 'tgl_surat', f.dataset.jenis === 'keluar' ? 'tujuan' : 'asal_surat', 'perihal', 'detail_acara', 'detail_tgl_mulai', 'detail_tgl_selesai'].forEach(n => {
    if (n === 'no_surat' && /^[\/.]/.test(h[n] || '')) return;   // nomor belum diberi nomor urut: jangan dipakai
    const i = f[n] || (n === 'asal_surat' ? f.detail_instansi : null);   // form peminjaman: asal surat = instansi
    const v = h[n.replace('detail_', '')];
    if (i && !i.disabled && v && (!i.value.trim() || i.dataset.bawaan)) { i.value = v; delete i.dataset.bawaan; i.classList.add('ai'); terisi++; if (n.startsWith('detail_tgl')) i.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  cekGanda();
  toast(terisi ? `${terisi} isian dibaca oleh ${h.penyedia}. Periksa kembali sebelum menyimpan.` : h.no_surat ? 'Nomor terbaca: ' + h.no_surat + ' (isian sudah terisi, tidak ditimpa).' : 'Tidak ada isian baru yang terbaca.');
});
function cekGanda() {
  const f = $('#fSurat'), el = $('#ganda'); if (!f || !el || f.dataset.jenis !== 'masuk') return;
  const n = v => String(v || '').toLowerCase().replace(/\s+/g, '');
  const asal = f.asal_surat || f.detail_instansi;
  const d = (Data.lihat('masuk.list', {}) || []).find(s => s.id !== f.dataset.id && n(f.no_surat.value) && n(s.no_surat) === n(f.no_surat.value) && n(s.asal_surat) === n(asal && asal.value));
  el.hidden = !d;
  if (d) el.innerHTML = `${ik('segitiga')}<div>Surat dengan nomor dan asal yang sama sudah tercatat. <a href="#/surat/masuk/${d.id}"><u><b>Lihat?</b></u></a></div>`;
}
HAL.catat = {
  judul: 'Catat Surat', kembali: true, sempit: true, formulir: true,
  muat: q => (q.id ? [['surat.detail', { jenis: q.jenis, id: q.id }]] : []).concat(q.jenis !== 'keluar' && kunciKat(q) ? [['gedung.daftar', {}]] : []),
  kepala: q => (q.id ? 'Ubah ' : q.jenis === 'keluar' ? 'Buat ' : 'Catat ') + (q.jenis === 'keluar' ? 'Surat Keluar' : KAT[kunciKat(q)].judul),
  gambar(data, q) {
    const d = q.id ? data[0] : null, pinjam = q.jenis !== 'keluar' && !!kunciKat(q), bus = kunciKat(q) === 'bus';
    const masuk = q.jenis !== 'keluar', s = d ? d.surat : {}, ref = Sesi.boot.ref, admin = Sesi.admin(), now = hariIni();
    const inp = (n, label, wajib, extra) => `<label class="f">${label}${wajib ? ' <b>*</b>' : ''}<input class="inp${n === 'no_surat' ? ' mono' : ''}" name="${n}" value="${esc(s[n] || '')}" ${wajib ? 'required' : ''} ${extra || ''}></label>`;
    const tgl = (n, label, def) => `<label class="f">${label} <b>*</b><input class="inp" type="date" name="${n}" value="${esc(s[n] || def)}" ${!s[n] && def ? 'data-bawaan="1"' : ''} required></label>`;
    const pilihJenis = `<label class="f">Jenis<select class="inp" name="jenis">${opsi((ref.jenis || []).map(j => j.nama), s.jenis, '—')}</select></label>`;
    const sifat = `<div><label class="f">Sifat Surat</label><div class="seg" id="sifat">${['Biasa', 'Penting', 'Segera', 'Rahasia'].map(v => `<button type="button" class="${(s.sifat || 'Biasa') === v ? 'on' : ''}">${v}</button>`).join('')}</div></div>`;
    const perihal = `<label class="f">Perihal <b>*</b><textarea class="inp" name="perihal" required>${esc(s.perihal || '')}</textarea></label>`;
    const lampiran = `<div><label class="f">Lampiran</label><div class="stepper"><button type="button" class="ikonbtn" data-l="-1" aria-label="Kurangi">${ik('minus')}</button><input name="lampiran" value="${esc(s.lampiran || 0)}" inputmode="numeric" style="width:40px;text-align:center;border:0;background:none;font-weight:700"><button type="button" class="ikonbtn" data-l="1" aria-label="Tambah">${ik('plus')}</button></div></div>`;
    const identitas = masuk ? `<div class="g2">${tgl('tgl_diterima', 'Tgl. Diterima', now)}${tgl('tgl_surat', 'Tgl. Surat', '')}</div>
      ${inp('no_surat', 'Nomor Surat', 1, 'placeholder="012/UN9.1.4/TU/2026"')}${inp('asal_surat', 'Asal Surat', 1)}${perihal}
      <div class="g2">${pilihJenis}${lampiran}</div>${sifat}
      <label class="f">Keterangan<input class="inp" name="keterangan" value="${esc(s.keterangan || '')}" placeholder="Pembawa Surat, No WA" maxlength="200"></label>`
      : `${q.id ? `<div class="kartu"><span class="kecil muted">Nomor Surat</span><div class="mono" style="font-size:15px">${esc(s.no_surat)}</div></div>` : `<div class="kartu" style="background:var(--out-bg);color:var(--out)"><span class="kecil">Nomor Surat</span><div class="mono" id="pratinjauNo" style="font-size:15px">…</div><span class="kecil">Dibuat otomatis saat disimpan</span></div>
      <label class="f">Nomor dari aplikasi penomoran<input class="inp mono" name="no_surat" placeholder="Kosongkan untuk nomor otomatis"></label>`}
      <div class="g2">${tgl('tgl_surat', 'Tgl. Surat', now)}${pilihJenis}</div>${inp('tujuan', 'Tujuan', 1)}${perihal}
      <label class="f">Penandatangan<input class="inp" name="penandatangan" list="dttd" value="${esc(s.penandatangan || '')}"><datalist id="dttd">${(ref.penandatangan || []).map(p => `<option value="${esc(p.nama)}">`).join('')}</datalist></label>${sifat}`;
    return `<form id="fSurat" class="tumpuk" data-jenis="${masuk ? 'masuk' : 'keluar'}" data-kat="${masuk ? KAT[kunciKat(q)].kategori : ''}" data-id="${esc(q.id)}" novalidate><div class="banner" id="ganda" hidden></div>
    ${pinjam ? formPinjam(s, bacaDetail(s), data[data.length - 1], admin, now, bus) : `<div class="kartu tumpuk"><h3>Identitas Surat</h3>${identitas}</div>`}
    <div class="kartu tumpuk" id="lampiran"></div>
    ${pinjam ? `<div class="kartu"><label class="f">Catatan Admin / No. Disposisi<input class="inp" name="detail_catatan_admin" value="${esc(bacaDetail(s).catatan_admin || '')}" placeholder="Disposisi WR II No. 12/2026"></label></div>` : ''}
    <div class="kaki-form"><button type="button" class="btn polos" data-aksi="kembali">Batal</button><button class="btn utama" id="simpan">Simpan</button></div></form>`;
  },
  pasang(el, h, q) {
    Lampiran.kosongkan(); gambarLampiran();
    Data.prefetch([['masuk.list', {}]]);
    const f = $('#fSurat');
    // penanda kirim ulang: bila jaringan putus lalu disimpan lagi, booking tidak menjadi ganda
    f.dataset.token = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const formRuang = f.dataset.kat === 'Gedung' || f.dataset.kat === 'Bus';
    if (formRuang) pasangFormPinjam(f, h[h.length - 1], f.dataset.kat === 'Bus');
    const pratinjau = debounce(async () => {
      const p = $('#pratinjauNo'); if (!p) return;
      try { p.textContent = (await API.panggil('keluar.pratinjau', { tgl: f.tgl_surat.value }, { diam: true })).data.no_surat; } catch (e) { p.textContent = '—'; }
    }, 150);
    pratinjau();
    f.addEventListener('click', e => {
      const sf = e.target.closest('#sifat button'); if (sf) { $$('#sifat button').forEach(x => x.classList.toggle('on', x === sf)); gambarLampiran(); }
      const l = e.target.closest('[data-l]'); if (l) f.lampiran.value = Math.max(0, (+f.lampiran.value || 0) + +l.dataset.l);
    });
    f.addEventListener('input', e => { e.target.classList.remove('ai', 'salah'); delete e.target.dataset.bawaan; if (['no_surat', 'asal_surat', 'detail_instansi'].includes(e.target.name)) cekGanda(); });
    f.addEventListener('change', e => { if (e.target.name === 'tgl_surat') pratinjau(); });
    f.onsubmit = ev => {
      ev.preventDefault();
      // perihal permohonan peminjaman diisi otomatis bila dikosongkan
      if (f.detail_fasilitas && f.perihal && !f.perihal.value.trim() && f.detail_fasilitas.value.trim()) f.perihal.value = 'Permohonan pemakaian ' + f.detail_fasilitas.value.trim() + (f.detail_acara.value.trim() ? ' – ' + f.detail_acara.value.trim() : '');
      const kurang = $$('[required]', f).filter(i => !i.value.trim());
      kurang.forEach(i => i.classList.add('salah'));
      if (kurang.length) { kurang[0].focus(); return toast('Lengkapi isian bertanda bintang.', 'bad'); }
      if (f.detail_tgl_mulai && f.detail_tgl_selesai.value < f.detail_tgl_mulai.value) { f.detail_tgl_selesai.classList.add('salah'); return toast('Tanggal selesai harus sama atau sesudah tanggal mulai.', 'bad'); }
      const jenis = f.dataset.jenis, d = Object.fromEntries(new FormData(f).entries());
      d.id = f.dataset.id; if ($('#sifat .on')) d.sifat = $('#sifat .on').textContent;
      if (formRuang) d.token = f.dataset.token;
      if (f.dataset.kat) d.kategori = f.dataset.kat;
      Object.keys(d).filter(k => k.startsWith('detail_')).forEach(k => { (d.detail = d.detail || {})[k.slice(7)] = d[k]; delete d[k]; });
      sibuk($('#simpan'), async () => {
        try {
          const berkas = await paketBerkas(); if (berkas) d.berkas = berkas;
          const kirim = () => tulis(jenis + '.simpan', d, { batasMs: 120000, sesudah: [[jenis + '.list', {}], ['dash.data', {}]] });
          let hasil;
          for (;;) {
            try { hasil = await kirim(); break; }
            catch (er) {
              if (er.code === 'DUPLICATE' && !d.paksa && await yakin(er.message + ' Tetap simpan?', 'Tetap simpan')) d.paksa = true;
              else if (er.code === 'SIM_OFFLINE' && !d.id && !d.tanpaSim && await yakin(er.message + ' Simpan di Agenda Surat saja? Jadwalnya harus diinput sendiri di SIM-Gedung.', 'Simpan di Agenda saja')) d.tanpaSim = true;
              else throw er;
            }
          }
          Lampiran.kosongkan();
          Router.ganti(`#/surat/${jenis}/${hasil.id}`);
        } catch (er) {
          if (er.code !== 'DUPLICATE') toast(er.message, 'bad');
          (er.fields || []).forEach(n => f[n] && f[n].classList.add('salah'));
        }
      });
    };
  },
  tinggal() { Kamera.tutup(); }
};

/* ---------- pratinjau & unduh berkas ---------- */
async function ambilBerkas() {
  const d = await Data.ambil('berkas.ambil', { jenis: Router.q.jenis, id: Router.q.id });
  return { nama: d.nama, mime: d.mime, url: URL.createObjectURL(blobB64(d.b64, d.mime)) };
}
AKSI.lihatBerkas = el => sibuk(el, async () => {
  const b = await ambilBerkas(), p = $('#pratinjau'); if (!p) return;
  p.innerHTML = b.mime === 'application/pdf'
    ? `<iframe src="${b.url}" title="Berkas surat" style="width:100%;height:70vh;border:1px solid var(--border);border-radius:8px"></iframe><a class="btn penuh" href="${b.url}" target="_blank" rel="noopener">${ik('cetak')}Buka di tab baru untuk mencetak</a>`
    : `<img src="${b.url}" alt="Berkas surat" style="width:100%;border-radius:8px"><button class="btn penuh" data-aksi="cetakGambar" data-u="${b.url}">${ik('cetak')}Cetak</button>`;
});
AKSI.unduhBerkas = el => sibuk(el, async () => { const b = await ambilBerkas(); unduh(b.url, b.nama); });
function unduh(url, nama) { const a = document.createElement('a'); a.href = url; a.download = nama; document.body.appendChild(a); a.click(); a.remove(); }

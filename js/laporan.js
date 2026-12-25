/* Laporan, buku agenda, lembar disposisi (QR), unduh Excel, pindai QR. */
'use strict';
function muatSkrip(src) { return muatSkrip.c[src] || (muatSkrip.c[src] = new Promise((ok, gagal) => { const s = document.createElement('script'); s.src = src + '?v=' + CFG.VERSI; s.onload = ok; s.onerror = () => { delete muatSkrip.c[src]; gagal(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); })); }
muatSkrip.c = {};

/* .xlsx minimal (ZIP tanpa kompresi) */
function buatXlsx(baris) {
  const enc = new TextEncoder(), crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = -1; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const xml = s => String(s == null ? '' : s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const kol = i => (i > 25 ? kol(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);
  const sheet = '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>' + baris[0].map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${i === 5 ? 50 : 20}" customWidth="1"/>`).join('') + '</cols><sheetData>' +
    baris.map((r, y) => `<row r="${y + 1}">${r.map((v, x) => `<c r="${kol(x)}${y + 1}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`).join('')}</row>`).join('') + '</sheetData></worksheet>';
  const R = 'http://schemas.openxmlformats.org/', berkas = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="${R}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${R}package/2006/relationships"><Relationship Id="rId1" Type="${R}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${R}spreadsheetml/2006/main" xmlns:r="${R}officeDocument/2006/relationships"><sheets><sheet name="Laporan" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${R}package/2006/relationships"><Relationship Id="rId1" Type="${R}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': sheet
  };
  const lokal = [], pusat = []; let off = 0, ukPusat = 0;
  const kepala = (n, isi) => { const b = new Uint8Array(n), v = new DataView(b.buffer); isi.forEach(([p, u, x]) => u === 2 ? v.setUint16(p, x, true) : v.setUint32(p, x, true)); return b; };
  Object.entries(berkas).forEach(([nama, teks]) => {
    const n = enc.encode(nama), d = enc.encode(teks), c = crc(d);
    lokal.push(kepala(30, [[0, 4, 0x04034b50], [4, 2, 20], [14, 4, c], [18, 4, d.length], [22, 4, d.length], [26, 2, n.length]]), n, d);
    pusat.push(kepala(46, [[0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [16, 4, c], [20, 4, d.length], [24, 4, d.length], [28, 2, n.length], [42, 4, off]]), n);
    off += 30 + n.length + d.length; ukPusat += 46 + n.length;
  });
  const jml = Object.keys(berkas).length;
  return new Blob([...lokal, ...pusat, kepala(22, [[0, 4, 0x06054b50], [8, 2, jml], [10, 2, jml], [12, 4, ukPusat], [16, 4, off]])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

function cetakHalaman(html, landscape) {
  let st = $('#gayaCetak'); if (!st) { st = document.createElement('style'); st.id = 'gayaCetak'; document.head.appendChild(st); }
  st.textContent = `@page{size:A4 ${landscape ? 'landscape' : 'portrait'};margin:14mm 12mm 16mm;@bottom-right{content:"Halaman " counter(page) " dari " counter(pages);font-size:9pt}}`;
  $('#cetak').innerHTML = html;
  setTimeout(() => window.print(), 60);
}
const kopSurat = () => { const a = Sesi.boot.atur; return `<div class="kop"><div style="font-size:14pt;font-weight:700">${esc(a.kop || a.instansi)}</div><div style="font-size:9pt">${esc(a.alamat)}</div></div>`; };
const ttd = () => { const a = Sesi.boot.atur, t = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()); return `<div class="ttd">..................., ${t}<br>${esc(a.jabatan_pengesah || 'Mengetahui')}<br><br><br><br><u>${esc(a.pengesah || '................................')}</u></div>`; };

function barisAgenda(list, masuk, disp) {
  const per = {}; disp.forEach(d => (per[d.id_surat] = per[d.id_surat] || []).push(d.kepada_nama + ' (' + d.status + ')'));
  return list.slice().sort((a, b) => a.no_agenda < b.no_agenda ? -1 : 1).map(s => [s.no_agenda, tglPendek(masuk ? s.tgl_diterima : s.tgl_surat), s.no_surat, tglPendek(s.tgl_surat), masuk ? s.asal_surat : s.tujuan, s.perihal, s.klasifikasi, (per[s.id] || []).join('; ') || s.status]);
}
const kepalaAgenda = masuk => ['No. Agenda', masuk ? 'Tgl. Diterima' : 'Tgl. Dibuat', 'No. Surat', 'Tgl. Surat', masuk ? 'Asal' : 'Tujuan', 'Perihal', 'Klasifikasi', 'Disposisi / Keterangan'];
const tabel = (kepala, baris) => `<table class="t"><thead><tr>${kepala.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${baris.map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${kepala.length}">Tidak ada data.</td></tr>`}</tbody></table>`;
const muatSemua = () => [['masuk.list', {}], ['keluar.list', {}], ['disp.list', {}]];

function batangKategori(judul, data) {
  const e = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 8), maks = Math.max(1, ...e.map(x => x[1]));
  return `<div class="kartu tumpuk" style="gap:6px"><h3>${judul}</h3>${e.map(([k, v]) => `<div class="batang"><span class="potong">${esc(k || '—')}</span><span><i style="width:${v / maks * 100}%"></i></span><b>${v}</b></div>`).join('') || '<p class="muted">Tidak ada data.</p>'}</div>`;
}
const hitung = (arr, f) => arr.reduce((o, s) => { const k = f(s); o[k] = (o[k] || 0) + 1; return o; }, {});
HAL.laporan = {
  judul: 'Laporan', samping: true, formulir: true, muat: muatSemua,
  gambar() {
    const f = Router.hst.laporan || (Router.hst.laporan = { j: 'masuk', dari: hariIni().slice(0, 4) + '-01-01', sampai: hariIni(), jenis: '', klas: '', unit: '', status: '', c: '' });
    const sel = (n, arr, awal) => `<select class="inp" data-f="${n}" style="margin:0">${opsi(arr, f[n], awal)}</select>`;
    return `<div class="tumpuk"><h1>Laporan</h1><div class="kartu g2">
    <select class="inp" data-f="j" style="margin:0">${opsi([['masuk', 'Surat Masuk'], ['keluar', 'Surat Keluar']], f.j)}</select><input class="inp" data-f="c" placeholder="Cari…" value="${esc(f.c)}" style="margin:0">
    <label class="kecil">Dari<input type="date" class="inp" data-f="dari" value="${f.dari}"></label><label class="kecil">Sampai<input type="date" class="inp" data-f="sampai" value="${f.sampai}"></label>
    ${sel('jenis', (Sesi.boot.ref.jenis || []).map(j => j.nama), 'Semua jenis')}${sel('klas', (Sesi.boot.ref.klasifikasi || []).map(k => k.kode), 'Semua klasifikasi')}
    ${sel('unit', daftarUnit(), 'Semua unit')}${sel('status', f.j === 'masuk' ? ['Baru', 'Didisposisi', 'Diproses', 'Selesai'] : ['Draf', 'Terkirim', 'Arsip'], 'Semua status')}</div>
    <div class="baris bungkus"><button class="btn hijau" id="xl">${ik('unduh')}Excel</button><button class="btn utama" id="pdf">${ik('cetak')}PDF / Cetak</button><span class="muted" id="jml"></span></div><div id="hasil" class="tumpuk"></div></div>`;
  },
  pasang(el, [m, k, d]) {
    const f = Router.hst.laporan; let baris = [], kepala = [];
    const isi = () => {
      const masuk = f.j === 'masuk', tgl = masuk ? 'tgl_diterima' : 'tgl_surat', unit = masuk ? 'unit_tujuan' : 'unit_pembuat';
      const h = (masuk ? m : k).filter(s => cocok(s, f.c) && (!f.dari || s[tgl] >= f.dari) && (!f.sampai || s[tgl] <= f.sampai) && (!f.jenis || s.jenis === f.jenis) && (!f.klas || s.klasifikasi === f.klas) && (!f.unit || s[unit] === f.unit) && (!f.status || s.status === f.status));
      kepala = kepalaAgenda(masuk); baris = barisAgenda(h, masuk, d);
      const ids = new Set(h.map(s => s.id)), disp = d.filter(x => ids.has(x.id_surat)), selesai = disp.filter(x => x.status === 'Selesai').length;
      $('#jml').textContent = h.length + ' surat';
      $('#hasil').innerHTML = `<div class="dua">${batangKategori('Per Bulan', hitung(h, s => String(s[tgl]).slice(0, 7)))}${batangKategori('Per Jenis', hitung(h, s => s.jenis))}${batangKategori('Per Unit', hitung(h, s => s[unit]))}
      ${masuk ? `<div class="kartu"><h3>Penyelesaian Disposisi</h3><strong style="font-size:28px;line-height:40px">${disp.length ? Math.round(selesai / disp.length * 100) : 0}%</strong><p class="muted">${selesai} dari ${disp.length} disposisi selesai</p></div>` : ''}</div>
      <div class="gulir">${tabel(kepala, baris.slice(0, 200))}</div>${baris.length > 200 ? '<p class="kecil muted">Layar menampilkan 200 baris pertama. Excel dan PDF memuat semuanya.</p>' : ''}`;
    };
    isi();
    el.onchange = e => { const x = e.target.closest('[data-f]'); if (!x) return; f[x.dataset.f] = x.value; if (x.dataset.f === 'j') { f.status = ''; Router.segarkan(); } else isi(); };
    $('[data-f=c]').oninput = e => { f.c = e.target.value; isi(); };
    $('#xl').onclick = () => unduh(URL.createObjectURL(buatXlsx([kepala].concat(baris))), `Laporan_Surat_${f.j}_${f.dari}_${f.sampai}.xlsx`);
    $('#pdf').onclick = () => cetakHalaman(`${kopSurat()}<h3 style="text-align:center">LAPORAN SURAT ${f.j.toUpperCase()}</h3><p style="text-align:center">${tglPendek(f.dari)} s.d. ${tglPendek(f.sampai)}</p>${tabel(kepala, baris)}`, true);
  },
  tinggal() { $('#isi').onchange = null; }
};

const NAMA_BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
HAL.agenda = {
  judul: 'Buku Agenda', samping: true, formulir: true, muat: muatSemua,
  gambar() {
    if (!Sesi.admin()) return '<div class="kosong">Buku agenda resmi khusus Admin dan Superadmin.</div>';
    const f = Router.hst.agenda || (Router.hst.agenda = { j: 'masuk', p: 'bulan', n: String(+hariIni().slice(5, 7)), th: hariIni().slice(0, 4) });
    const n = f.p === 'bulan' ? NAMA_BLN.map((b, i) => [String(i + 1), b]) : [['1', 'Triwulan I'], ['2', 'Triwulan II'], ['3', 'Triwulan III'], ['4', 'Triwulan IV']];
    const th = []; for (let y = +hariIni().slice(0, 4); y >= +hariIni().slice(0, 4) - 6; y--) th.push(String(y));
    const sel = (k, arr) => `<select class="inp" data-f="${k}" style="margin:0">${opsi(arr, f[k])}</select>`;
    return `<div class="tumpuk"><h1>Buku Agenda</h1><div class="kartu g2">${sel('j', [['masuk', 'Surat Masuk'], ['keluar', 'Surat Keluar']])}${sel('p', [['bulan', 'Bulanan'], ['triwulan', 'Triwulan'], ['tahun', 'Tahunan']])}${f.p === 'tahun' ? '' : sel('n', n)}${sel('th', th)}</div>
    <button class="btn utama" id="cetakAgenda">${ik('cetak')}Cetak / Simpan PDF (A4 lanskap)</button><div class="gulir" id="hasil"></div></div>`;
  },
  pasang(el, [m, k, d]) {
    if (!Sesi.admin()) return;
    const f = Router.hst.agenda, masuk = f.j === 'masuk', tgl = masuk ? 'tgl_diterima' : 'tgl_surat';
    const dalam = s => { const t = String(s[tgl]), bl = +t.slice(5, 7); return t.slice(0, 4) === f.th && (f.p === 'tahun' || (f.p === 'bulan' ? bl === +f.n : Math.ceil(bl / 3) === +f.n)); };
    const baris = barisAgenda((masuk ? m : k).filter(dalam), masuk, d);
    const periode = f.p === 'tahun' ? 'Tahun ' + f.th : f.p === 'bulan' ? NAMA_BLN[f.n - 1] + ' ' + f.th : 'Triwulan ' + ['I', 'II', 'III', 'IV'][f.n - 1] + ' ' + f.th;
    $('#hasil').innerHTML = tabel(kepalaAgenda(masuk), baris);
    el.onchange = e => { const x = e.target.closest('[data-f]'); if (!x) return; f[x.dataset.f] = x.value; if (x.dataset.f === 'p') f.n = '1'; Router.segarkan(); };
    $('#cetakAgenda').onclick = () => cetakHalaman(`${kopSurat()}<h3 style="text-align:center">BUKU AGENDA SURAT ${f.j.toUpperCase()}</h3><p style="text-align:center;margin-bottom:8px">Periode ${periode}</p>${tabel(kepalaAgenda(masuk), baris)}${ttd()}`, true);
  },
  tinggal() { $('#isi').onchange = null; }
};

AKSI.cetakDisposisi = async el => {
  await muatSkrip('js/qrcode.js');
  const d = Data.lihat('surat.detail', reqDetail()[0][1]), s = d.surat, x = d.disposisi.find(a => a.id === el.dataset.id);
  const q = qrcode(0, 'M'); q.addData(location.origin + location.pathname + '#/surat/masuk/' + s.id + '?tab=disposisi'); q.make();
  const b = (a, v) => `<tr><td style="width:32%">${a}</td><td>${esc(v || '-')}</td></tr>`;
  cetakHalaman(`${kopSurat()}<h3 style="text-align:center;margin-bottom:10px">LEMBAR DISPOSISI</h3><table>${b('No. Agenda', s.no_agenda)}${b('Nomor Surat', s.no_surat)}${b('Tanggal Surat', tglPendek(s.tgl_surat))}${b('Diterima', tglPendek(s.tgl_diterima))}${b('Asal', s.asal_surat)}${b('Perihal', s.perihal)}${b('Sifat', s.sifat)}${b('Diteruskan kepada', x.kepada_nama)}${b('Dari', x.dari)}${b('Batas waktu', tglPendek(x.batas_waktu))}</table>
  <table style="margin-top:10px"><tr><td style="height:110px"><b>Instruksi:</b><br>${esc(x.instruksi)}</td></tr><tr><td style="height:110px"><b>Catatan tindak lanjut:</b><br>${esc(x.catatan_tindak_lanjut)}</td></tr></table>
  <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:14px"><div style="width:110px">${q.createSvgTag({ cellSize: 3, margin: 0, scalable: true })}<div style="font-size:8pt">Pindai untuk melihat status</div></div>${ttd()}</div>`, false);
};
AKSI.cetakGambar = el => cetakHalaman(`<img src="${el.dataset.u}" style="max-width:100%;max-height:260mm">`, false);

/* ---------- pindai QR ---------- */
function keTautanSurat(teks) {
  const m = /#\/surat\/(masuk|keluar)\/([A-Za-z0-9]+)/.exec(teks);   // hanya berpindah di dalam aplikasi
  if (!m) return false;
  Router.ke(`#/surat/${m[1]}/${m[2]}?tab=disposisi`); return true;
}
HAL.scan = {
  judul: 'Pindai QR', kembali: true, samping: true, sempit: true, formulir: true,
  gambar: () => `<div class="tumpuk"><div class="kartu" style="padding:0;overflow:hidden"><video id="vq" autoplay playsinline muted style="width:100%;aspect-ratio:1;object-fit:cover;background:#000"></video></div><p class="muted" style="text-align:center">Arahkan kamera ke QR pada lembar disposisi.</p><label class="btn">${ik('gambar')}Pilih foto QR<input type="file" accept="image/*" id="fq" hidden></label></div>`,
  async pasang() {
    const v = $('#vq'), c = document.createElement('canvas'), ini = this.ke = (this.ke || 0) + 1;
    const baca = (sumber, w, h) => { const k = keKanvas(sumber, w, h, 800), d = k.getContext('2d').getImageData(0, 0, k.width, k.height), r = jsQR(d.data, d.width, d.height); return r && keTautanSurat(r.data); };
    await muatSkrip('js/jsQR.js');
    if (ini !== this.ke) return;
    $('#fq').onchange = async e => { const u = URL.createObjectURL(e.target.files[0]), i = await muatGambar(u); if (!baca(i, i.width, i.height)) toast('QR surat tidak ditemukan pada foto.', 'bad'); URL.revokeObjectURL(u); };
    try {
      const a = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
      if (ini !== this.ke) return a.getTracks().forEach(t => t.stop());
      this.aliran = a; v.srcObject = a;
      this.t = setInterval(() => { if (v.videoWidth) baca(v, v.videoWidth, v.videoHeight); }, 250);
    } catch (e) { toast('Kamera tidak tersedia. Pilih foto QR.'); }
  },
  tinggal() { this.ke = (this.ke || 0) + 1; clearInterval(this.t); if (this.aliran) { this.aliran.getTracks().forEach(t => t.stop()); this.aliran = null; } }
};

/* Mode demo: menjalankan backend yang SAMA (hasil salinan .gs) di peramban, dengan data contoh. */
'use strict';
const Demo = {
  srv: null, gas: null,
  async siapkan() {
    await muatSkrip('js/gas-tiruan.js'); await muatSkrip('js/demo-backend.js');
    const lama = Simpan.get('as_demo_' + CFG.VERSI);
    this.gas = BuatGas(lama, {
      email: 'super@demo.id',
      fetch: url => url.includes(':generateContent') ? [200, JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ no_surat: '005/CONTOH-AI/XII/2026', tgl_surat: hariIni(), asal_surat: 'Contoh hasil AI (mode demo)', tujuan: 'Contoh tujuan (mode demo)', perihal: 'Contoh bacaan AI - bukan isi surat Anda' }) }] } }] })] : [503, '{"error":{"message":"Mode demo tidak terhubung ke internet"}}']
    });
    this.srv = BuatServer(this.gas);
    if (!lama) { isiContoh(this.srv, this.gas, hariIni()); this.simpan(); }
  },
  simpan: debounce(function () { Simpan.set('as_demo_' + CFG.VERSI, Demo.gas.S); }, 400),
  async post(req) {
    await jeda(40);
    const res = JSON.parse(this.srv.doPost({ postData: { contents: JSON.stringify(req) } }).getContent());
    this.srv.jalankanAntrean();
    this.simpan();
    return res;
  }
};

/* Data contoh, dibuat lewat API yang sama dengan aplikasi asli. */
function isiContoh(srv, gas, now) {
  srv.setupAplikasi();
  const post = (action, payload, token) => { const r = JSON.parse(srv.doPost({ postData: { contents: JSON.stringify({ action, payload, token }) } }).getContent()); if (!r.ok) throw new Error(action + ': ' + r.error.message); return r.data; };
  const sandiAwal = gas.log.join('\n').match(/Kata sandi: (\S+)/)[1];
  let t = post('auth.login', { email: 'super@demo.id', sandi: sandiAwal }).token;
  t = post('auth.gantiSandi', { lama: sandiAwal, baru: 'demo1234' }, t).token;
  post('pengguna.simpan', { nama: 'Ratna Admin', email: 'admin@demo.id', peran: 'admin', unit: 'Bagian Tata Usaha', sandi: 'demo1234' }, t);
  post('pengguna.simpan', { nama: 'Budi Staf', email: 'staf@demo.id', peran: 'staf', unit: 'Bagian Keuangan', sandi: 'demo1234' }, t);
  post('atur.simpan', { nilai: { instansi: 'BPU', kop: 'BADAN PENGELOLA USAHA (BPU)', alamat: 'Alamat instansi — ubah di menu Pengaturan', jabatan_pengesah: 'Kepala BPU', wa_aktif: 'Tidak' } }, t);
  post('ai.kunci', { id: 'AI-001', nilai: 'kunci-demo-bukan-asli' }, t);
  const a = post('auth.login', { email: 'admin@demo.id', sandi: 'demo1234' }).token;
  const mundur = n => new Date(Date.parse(now) - n * 864e5).toISOString().slice(0, 10), maju = n => mundur(-n);
  const masuk = [['Sekretariat Daerah Provinsi', 'Undangan Rapat Koordinasi Evaluasi Kinerja Semester II', 'Undangan', 'TU.01', 'Segera', 'Bagian Tata Usaha', 0],
    ['Inspektorat', 'Hasil Pemeriksaan Internal Pengelolaan Aset', 'Pemberitahuan', 'KU.01', 'Rahasia', '', 1],
    ['Badan Kepegawaian', 'Permintaan Data Rekapitulasi Pegawai Tahun Anggaran 2026', 'Permohonan', 'KP.02', 'Penting', 'Bagian Tata Usaha', 2],
    ['Bank Mitra Cabang Utama', 'Permohonan Verifikasi SPJ Kegiatan Triwulan IV', 'Permohonan', 'KU.01', 'Biasa', 'Bagian Keuangan', 4],
    ['Dinas Komunikasi dan Informatika', 'Pemberitahuan Pemeliharaan Sistem Jaringan', 'Pemberitahuan', 'TU.01', 'Biasa', 'Subbagian Umum', 37],
    ['Universitas Mitra', 'Permohonan Kerja Sama Pemanfaatan Gedung', 'Permohonan', 'TU.01', 'Biasa', 'Bagian Tata Usaha', 68]];
  const idM = masuk.slice().reverse().map((m, i) => post('masuk.simpan', { tgl_diterima: mundur(m[6]), tgl_surat: mundur(m[6] + 1), no_surat: `${String(101 + i).padStart(3, '0')}/EXT/${m[3]}/2026`, asal_surat: m[0], perihal: m[1], jenis: m[2], klasifikasi: m[3], sifat: m[4], unit_tujuan: m[5], lampiran: i % 3 }, a).id).reverse();
  [['BAN-PT & Tim Asesor', 'Surat Tugas Pendampingan Akreditasi Lapangan', 'Surat Tugas', 'TU.01', 'Biasa', 'Bagian Tata Usaha', 0], ['KPPN Wilayah', 'Permohonan Pencairan Dana Operasional Triwulan I', 'Permohonan', 'KU.01', 'Penting', 'Bagian Keuangan', 1], ['Bank Mitra Cabang Utama', 'Surat Keterangan Aktif Bekerja Pegawai Kontrak', 'Keterangan', 'KP.02', 'Biasa', 'Bagian Tata Usaha', 33]]
    .reverse().forEach(k => post('keluar.simpan', { tgl_surat: mundur(k[6]), tujuan: k[0], perihal: k[1], jenis: k[2], klasifikasi: k[3], sifat: k[4], unit_pembuat: k[5], penandatangan: 'Kepala BPU' }, a));
  const disp = (i, unit, ins, hari) => post('disp.buat', { id_surat: idM[i], kepada: [{ tipe: 'unit', id: unit }], instruksi: ins, batas_waktu: maju(hari) }, a);
  disp(0, 'Bagian Tata Usaha', 'Hadiri/wakili dan siapkan bahan paparan capaian unit kerja.', 1);
  disp(2, 'Bagian Tata Usaha', 'Untuk diketahui dan arsipkan salinan daftar nominatif terbaru.', 5);
  disp(3, 'Bagian Keuangan', 'Segera tindak lanjuti dan cocokkan bukti pengeluaran.', 0);
  [['Gedung', '2408/UN9.FT/SB2.AF.AF1/2026', 'Fakultas Teknik', 'Permohonan pemakaian Auditorium – Seminar Nasional', { fasilitas: 'Auditorium Utama Indralaya', lokasi: 'Indralaya', acara: 'Seminar Nasional', tgl_mulai: maju(12), tgl_selesai: maju(13), pemohon: 'Panitia Seminar', no_hp: '081234567890', instansi: 'Fakultas Teknik', kategori_peminjam: 'Internal Unsri' }],
    ['Bus', '115/UN9.FP/TU/2026', 'Fakultas Pertanian', 'Permohonan pemakaian bus – Kuliah Lapangan', { fasilitas: 'Bus Kampus 01', tgl_mulai: maju(6), tgl_selesai: maju(6), acara: 'Kuliah Lapangan', instansi: 'Fakultas Pertanian', no_hp: '081234567891', kategori_peminjam: 'Internal Unsri', tujuan_perjalanan: 'Pagar Alam', jam_berangkat: '06:00', jumlah_penumpang: '40', pemohon: 'Koordinator Praktikum' }]]
    .forEach(x => post('masuk.simpan', { kategori: x[0], tgl_diterima: mundur(1), tgl_surat: mundur(2), no_surat: x[1], asal_surat: x[2], perihal: x[3], detail: x[4] }, a));
}

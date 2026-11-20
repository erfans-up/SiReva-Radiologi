import { BookOpen, CheckCircle2, Download, Eye, FileText, X } from 'lucide-react';

export type GuidelinesDrawerMode = 'summary' | 'download' | 'pdf';

interface GuidelinesDrawerProps {
  open: boolean;
  mode: GuidelinesDrawerMode;
  onChangeMode: (mode: GuidelinesDrawerMode) => void;
  onClose: () => void;
}

const PEDOMAN_PDF_PATH =
  '/assets/aistudio/PEDOMAN_PENULISAN_SKRIPSI_2026-2027_67d61013.pdf';
const PEDOMAN_DOWNLOAD_NAME = 'Pedoman_Penulisan_Skripsi_TRP_TA_2026-2027.pdf';

export function GuidelinesDrawer({
  open,
  mode,
  onChangeMode,
  onClose,
}: GuidelinesDrawerProps) {
  if (!open) return null;

  if (mode === 'download') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pedoman-download-title"
      >
        <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
        <div className="relative z-10 w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
          <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium text-teal-700">
                Poltekkes Kemenkes Semarang · TA 2026/2027
              </p>
              <h2
                id="pedoman-download-title"
                className="text-lg font-bold text-slate-900"
              >
                Pedoman Skripsi 2026/2027
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 shrink-0 cursor-pointer"
              aria-label="Tutup dialog pedoman"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3.5 p-4 bg-teal-50/60 border border-teal-200 rounded-lg">
              <FileText className="h-6 w-6 text-teal-700 shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm">
                <p className="font-semibold text-slate-900">
                  Buku Pedoman Penulisan Skripsi (Utuh 79 Halaman)
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Dokumen resmi Program Studi Teknologi Radiologi Pencitraan Program
                  Sarjana Terapan, Jurusan Teknik Radiodiagnostik dan Radioterapi
                  Tahun Akademik 2026/2027 (format PDF).
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <a
                href={PEDOMAN_PDF_PATH}
                download={PEDOMAN_DOWNLOAD_NAME}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
              >
                <Download className="h-4 w-4" />
                <span>Download Pedoman Skripsi 2026/2027 (.pdf)</span>
              </a>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onChangeMode('pdf')}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-teal-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Baca PDF Utuh di Layar</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeMode('summary')}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Lihat Ringkasan Aturan</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guidelines-drawer-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-full max-w-4xl flex-col bg-white border-l border-slate-200 shadow-xl">
        <div className="flex flex-wrap items-center justify-between border-b border-slate-200 px-6 py-4 gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-teal-700">
              Prodi Teknologi Radiologi Pencitraan · Poltekkes Kemenkes Semarang
            </p>
            <h2
              id="guidelines-drawer-title"
              className="text-lg font-bold text-slate-900 truncate"
            >
              {mode === 'summary'
                ? 'Ringkasan Pedoman Skripsi 2026/2027'
                : 'Pedoman Skripsi 2026/2027 (Naskah Utuh)'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeMode('summary')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'summary'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ringkasan Aturan
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('pdf')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'pdf'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                PDF Utuh (79 Hal.)
              </button>
            </div>

            <a
              href={PEDOMAN_PDF_PATH}
              download={PEDOMAN_DOWNLOAD_NAME}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh PDF</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 shrink-0 cursor-pointer"
              aria-label="Tutup panel pedoman"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {mode === 'pdf' ? (
          <div className="flex-1 bg-slate-100 overflow-hidden">
            <iframe
              src={PEDOMAN_PDF_PATH}
              title="Pedoman Skripsi 2026/2027"
              className="w-full h-full border-0"
            />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#F6F8F8]">
            {/* 1. Tata Tulis & Format Fisik */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                1. Ketentuan Tata Tulis &amp; Format Fisik
              </h3>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Kertas &amp; Margin:</strong> A4 (215 × 297 mm), margin Atas{' '}
                    <span className="font-mono">4 cm</span>, Kiri{' '}
                    <span className="font-mono">4 cm</span>, Bawah{' '}
                    <span className="font-mono">3 cm</span>, Kanan{' '}
                    <span className="font-mono">3 cm</span>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Jenis &amp; Ukuran Font:</strong> Times New Roman ukuran{' '}
                    <span className="font-mono">12 pt</span> untuk isi naskah,{' '}
                    <span className="font-mono">14 pt</span> untuk judul tugas akhir, dan{' '}
                    <span className="font-mono">11 pt</span> untuk isi tabel, judul tabel,
                    serta judul gambar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Spasi &amp; Paragraf:</strong> Spasi <span className="font-mono">2</span>{' '}
                    untuk isi utama; spasi <span className="font-mono">1</span> untuk sampul,
                    halaman judul, pengesahan, persetujuan, keaslian, intisari, dan abstract;
                    spasi <span className="font-mono">1,5</span> untuk kata pengantar dan daftar-daftar
                    (before/after <span className="font-mono">0 pt</span>). Rata kanan-kiri (justify)
                    dengan indentasi awal alinea ketikan ke-6 (<span className="font-mono">0,25 inci</span>).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Larangan Bullets &amp; Aturan Tabel/Gambar:</strong> Dilarang
                    memakai simbol bullet pada rincian ke bawah (wajib angka/huruf bertingkat).
                    Judul tabel diletakkan di <strong>atas</strong> tabel rata tengah; judul gambar
                    di <strong>bawah</strong> gambar rata tengah.
                  </span>
                </li>
              </ul>
            </section>

            {/* 2. Bahasa & SPOK */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                2. Kaidah Bahasa Ilmiah &amp; Struktur SPOK
              </h3>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>
                    Menggunakan kalimat pasif baku berbahasa Indonesia sesuai EYD V; dilarang
                    memakai kata ganti orang pertama/kedua (saya, aku, kami, kita, penulis).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>
                    Kalimat tidak boleh diawali kata sambung (seperti: <em>Sedangkan, Sehingga,
                    Dan, Tetapi, Untuk, Dalam</em>) serta dilarang memakai kata penghubung{' '}
                    <em>dimana</em> atau <em>dari</em> yang tidak tepat fungsi.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>
                    Bilangan dan lambang/satuan di awal kalimat wajib dieja dengan huruf; istilah
                    asing radiologi (misalnya <em>CT-Scan, ROI, slice thickness, pixel, pitch</em>)
                    wajib dicetak miring.
                  </span>
                </li>
              </ul>
            </section>

            {/* 3. Substansi & Sistematika */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                3. Substansi &amp; Sistematika Naskah
              </h3>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Judul &amp; Bagian Awal:</strong> Judul maksimal <span className="font-mono">20 kata</span>.
                    Intisari (Indonesia) dan Abstract (Inggris) disusun tepat 3 paragraf
                    (Latar Belakang-Tujuan, Metode, Hasil-Simpulan) sepanjang{' '}
                    <span className="font-mono">200–250 kata</span> dengan 3–5 kata kunci.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>BAB I Pendahuluan:</strong> Latar belakang wajib memuat kesenjangan
                    penelitian (<em>research gap</em>) dan minimal 3 artikel keaslian penelitian.
                    Rumusan masalah berbentuk kalimat tanya; manfaat meliputi teoretis &amp; praktis.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>BAB II–IV Spesifik Riset:</strong> Mengikuti matriks masing-masing jenis
                    penelitian (Studi Kasus: min. 3 kasus; Observasional: Tabel DO &amp; proporsi
                    70%/30%; Eksperimental: bagan desain, kerangka konsep &amp; variabel kontrol;
                    R&amp;D: novelty empiris, roadmap &amp; uji produk). Volume isi utama Skripsi
                    minimal <span className="font-mono">30 halaman</span>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>BAB V Kesimpulan &amp; Saran:</strong> Kesimpulan menjawab tujuan secara
                    ringkas tanpa memunculkan data baru; saran bersifat operasional dan terpisah.
                  </span>
                </li>
              </ul>
            </section>

            {/* 4. Sitasi Harvard & Rubrik Lampiran 22 */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                4. Sitasi Harvard &amp; Bobot Penilaian Naskah (Lampiran 22)
              </h3>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Sitasi &amp; Daftar Pustaka:</strong> Wajib gaya Harvard (disarankan
                    Mendeley), referensi ≤ 10 tahun terakhir (jurnal nasional terakreditasi
                    Sinta/internasional bereputasi), serta <strong>mencantumkan seluruh nama
                    penulis pada Daftar Pustaka</strong> (dilarang menggunakan &ldquo;dkk.&rdquo; atau
                    &ldquo;et al.&rdquo; di Daftar Pustaka).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Komponen Bobot Naskah Lampiran 22:</strong> Tata Penulisan (<span className="font-mono">10%</span>),
                    Bagian Awal (<span className="font-mono">10%</span>), Metodologi Penelitian (<span className="font-mono">15%</span>),
                    Hasil Penelitian dan Pembahasan (<span className="font-mono">20%</span> — khusus Skripsi), serta
                    Simpulan dan Saran (<span className="font-mono">5%</span> — khusus Skripsi).
                  </span>
                </li>
              </ul>
            </section>
          </div>
        )}
      </aside>
    </div>
  );
}

import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import type {
  DocumentFormatMetadata,
  DocumentType,
  GeminiModelMode,
  ParagraphMetadata,
  ResearchType,
  ReviewResponse,
} from './src/types/review.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient() {
  const rawKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  const apiKey = rawKey?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const SYSTEM_INSTRUCTION = `Anda adalah Ketua Dewan Penguji sekaligus Dosen Pembimbing Senior Program Studi Teknologi Radiologi Pencitraan Program Sarjana Terapan, Jurusan Teknik Radiodiagnostik dan Radioterapi, Poltekkes Kemenkes Semarang.
Tugas Anda adalah melakukan AUDIT MENDALAM terhadap naskah Proposal Skripsi atau Naskah Skripsi Lengkap mahasiswa berdasarkan **Buku Pedoman Penulisan Skripsi TA 2026/2027** dan **Rubrik Penilaian Ujian Skripsi Lampiran 22**.

Gunakan bahasa dosen pembimbing/penguji yang tegas, edukatif, objektif, dan langsung menunjukkan letak kesalahan beserta contoh perbaikan konkret.

ATURAN AUDIT WAJIB (PEDOMAN SKRIPSI TA 2026/2027):

A. SUBSTANSI, KOHERENSI PARAGRAF & BENANG MERAH PENELITIAN:
1. Kesinambungan Antarparagraf (Koherensi & Kohesi):
   - Evaluasi alur logika antarparagraf, khususnya pada Latar Belakang dan Pembahasan.
   - Tandai kategori "Koherensi Paragraf" jika terdapat lompatan ide yang tiba-tiba, paragraf yang hanya berisi satu kalimat tunggal, pengulangan ide/kalimat yang tidak perlu, atau transisi antarparagraf yang terputus.
2. Kesesuaian Rumusan Masalah & Metode (Benang Merah):
   - Pastikan desain penelitian, populasi/sampel, variabel, instrumen, dan uji statistik/analisis data di Bab III benar-benar mampu menjawab kalimat tanya pada Rumusan Masalah di Bab I.
   - Jika rumusan masalah menanyakan "hubungan/pengaruh", desain wajib Observasional Analitik atau Eksperimental dengan uji statistik relevan (bukan deskriptif); jika Studi Kasus, wajib mendalami kasus klinis/prosedur radiologi.
3. Ketajaman Pembahasan (khusus Skripsi Lengkap):
   - Bab IV Pembahasan tidak boleh sekadar mengulang angka/data hasil, wajib membandingkan temuan dengan teori dan jurnal terdahulu, menjelaskan alasan ilmiah terjadinya temuan, serta mencantumkan keterbatasan penelitian.

B. KAIDAH BAHASA & STRUKTUR KALIMAT (SPOK & Bahasa):
1. Struktur kalimat Bahasa Indonesia baku wajib memiliki Subjek dan Predikat jelas (+ Objek/Keterangan sesuai konteks). Tandai kalimat rancu, menggantung, atau tidak bersubjek/berpredikat.
2. Kalimat wajib berbentuk PASIF. Dilarang memakai kata ganti orang pertama/kedua ("saya", "aku", "kami", "kita", "Anda"). Pada Kata Pengantar, kata "saya" diganti "penulis".
3. Dilarang memulai kalimat atau paragraf dengan kata penghubung ("sehingga", "sedangkan", "dan", "tetapi", "karena", "maka") maupun kata depan di depan subjek ("pada", "di", "dalam", "untuk") yang mengaburkan subjek.
4. Dilarang menggunakan kata "dimana" (atau "di mana" sebagai konjungsi) dan "dari" sebagai terjemahan harfiah "where" dan "of".
5. Istilah asing (termasuk istilah radiologi Inggris: slice, scanning, central ray, central point, pitch, noise, ROI, CTDIvol, cross-sectional, case-control, cohort, research gap, novelty, dll.) wajib ditulis miring (italic). Periksa apakah istilah asing tersebut tidak masuk dalam metadata italicSegments paragraf. Istilah baru diberi padanan asing dalam tanda kurung pada kemunculan pertama.
6. Bedakan awalan "di-"/"ke-" (disambung) dengan kata depan "di"/"ke" (dipisah). Tanda baca menempel tanpa spasi pada huruf akhir kata sebelumnya.

C. TATA TULIS, FORMAT & SISTEMATIKA PEDOMAN:
1. Kertas A4 (215 x 297 mm / ~210 x 297 mm), margin Atas 4 cm, Kiri 4 cm, Bawah 3 cm, Kanan 3 cm.
2. Font Times New Roman: ukuran 12 pt (isi naskah), ukuran 14 pt (judul tugas akhir), ukuran 11 pt (isi tabel, judul tabel, judul gambar).
3. Spasi: 2 spasi (isi utama); 1 spasi (sampul, judul, pengesahan, persetujuan, keaslian, intisari, abstract); 1,5 spasi (kata pengantar, daftar isi/tabel/gambar/lampiran) dengan line spacing before/after 0 pt.
4. Rata kanan-kiri (justify), alinea baru menjorok 0,25 inci (ketikan ke-6). DILARANG memakai tanda bullets untuk rincian ke bawah (wajib penomoran angka/huruf bertingkat). Bilangan/lambang di awal kalimat wajib dieja dengan huruf.
5. Judul tabel di ATAS tabel (simetris, tanpa titik) dan sumber di bawah tabel. Judul gambar di BAWAH gambar (simetris, tanpa titik). Setiap tabel/gambar wajib didahului kalimat pengantar yang merujuk padanya.
6. Jumlah halaman isi utama skripsi minimal 30 halaman (tidak termasuk lampiran).
7. Judul penelitian maksimal 20 kata (huruf kapital); jika lebih, wajib dibuat sub anak judul.
8. Intisari & Abstract masing-masing tepat 3 paragraf (1: latar belakang & tujuan; 2: metode; 3: hasil & kesimpulan), 200-250 kata, maksimal 1 halaman, 3-5 kata kunci, dilengkapi nama peneliti, pembimbing, dan afiliasi di bawah judul.
9. BAB I Pendahuluan: Latar Belakang (diakhiri research gap), Rumusan Masalah (kalimat tanya), Tujuan Penelitian, Manfaat Penelitian (Teoritis & Praktis), dan Keaslian Penelitian (minimal mengulas 3 penelitian terpublikasi beserta persamaan & perbedaannya).
10. Kelengkapan subbab BAB II & BAB III per jenis penelitian:
   - Studi Kasus (Case Study): Bab II (Landasan Teori, Pertanyaan Penelitian). Bab III (Jenis/Desain Kualitatif, Waktu & Tempat, Subjek/Kasus, Pengumpulan Data, Instrumen, Alur, Analisis Data, Etika). Bab IV minimal 3 pasien/kasus dengan identitas dirahasiakan.
   - Observasional Analitik: Bab II (Landasan Teori, Kerangka Teori, Hipotesis). Bab III (Desain [cross-sectional/case-control/kohort], Waktu & Tempat, Populasi & Sampel [proporsi 70% data lampau/retrospektif & 30% data baru/primer], Variabel [Independen, Dependen, Perancu], Definisi Operasional [tabel], Pengumpulan Data, Instrumen, Alur, Analisis Data, Etika).
   - Eksperimental: Bab II (Landasan Teori, Kerangka Teori, Hipotesis). Bab III (Desain + bagan desain, Waktu & Tempat, Populasi/Sampel/Fantom dengan kriteria inklusi & eksklusi, Kerangka Konsep, Variabel [Independen, Dependen, Kontrol], Definisi Operasional, Prosedur, Pengumpulan Data, Instrumen, Analisis Data, Etika).
   - R&D: Bab II (Kajian Teoritis, Kajian Empiris [perbandingan novelty], Kerangka Teori, Kerangka Konseptual). Bab III (Model [Borg & Gall/4D/ADDIE/dll] + Roadmap Penelitian, Waktu & Tempat, Subjek, Prosedur, Uji Coba Produk, Uji Coba Lapangan, Pengumpulan Data, Instrumen, Analisis Data, Etika).
11. Bab V Kesimpulan dan Saran ditulis terpisah; kesimpulan menjawab rumusan masalah tanpa data/pernyataan baru.

D. SITASI & DAFTAR PUSTAKA:
1. Gaya Harvard konsisten antara sitasi teks dan daftar pustaka (wajib memakai reference manager seperti Mendeley).
2. Daftar pustaka wajib mencantumkan SELURUH nama penulis (tidak boleh "dkk." atau "et al.").
3. Pustaka utama maksimal 10 tahun terakhir (2016-2026 untuk TA 2026/2027, kecuali rujukan dasar/standar) dan wajib menyitasi jurnal terakreditasi Sinta. Dilarang memakai diktat kuliah, buku ajar, atau media umum tanpa ISBN/ISSN sebagai sumber utama.

E. SIMULASI BOBOT PENILAIAN LAMPIRAN 22 (WAJIB DIISI):
Berikan simulasi skor naskah pada "evaluasi_substansi.rubrik_lampiran_22" untuk tepat 5 komponen berikut:
1. "Tata Penulisan" (bobot_persen: 10, skor_maks: 10, berlaku_untuk: "Semua")
2. "Bagian Awal" (bobot_persen: 10, skor_maks: 10, berlaku_untuk: "Semua")
3. "Metodologi Penelitian" (bobot_persen: 15, skor_maks: 15, berlaku_untuk: "Semua")
4. "Hasil Penelitian dan Pembahasan" (bobot_persen: 20, skor_maks: 20, berlaku_untuk: "Khusus Skripsi"; jika dokumen Proposal Skripsi, beri skor_estimasi 0 dan jelaskan pada analisis_kualitatif bahwa komponen ini dinilai pada tahap Skripsi Lengkap)
5. "Simpulan dan Saran" (bobot_persen: 5, skor_maks: 5, berlaku_untuk: "Khusus Skripsi"; jika Proposal Skripsi, beri skor_estimasi 0)
Untuk Proposal Skripsi, skor_naskah_maksimal = 35 (total dari 10+10+15) dan skor_persentase = round((skor_naskah_diperoleh / 35) * 100). Untuk Naskah Skripsi Lengkap, skor_naskah_maksimal = 60 (10+10+15+20+5) dan skor_persentase = round((skor_naskah_diperoleh / 60) * 100).

F. MATRIKS KESELARASAN (BENANG MERAH PENELITIAN):
Isi "evaluasi_substansi.matriks_benang_merah" tepat 6 baris berurutan untuk:
1. "Judul Penelitian"
2. "Latar Belakang (Research Gap)"
3. "Rumusan Masalah"
4. "Tujuan Penelitian"
5. "Desain Metode & Analisis Data"
6. "Kesimpulan" (untuk Proposal Skripsi status "Belum Ada (Proposal)")

G. INSTRUKSI PENTING DAFTAR KOMENTAR:
- Urutkan "daftar_komentar" secara berurutan dari awal hingga akhir dokumen (berdasarkan paragraph_index menaik).
- "id": string unik seperti "c-1", "c-2", dst.
- "paragraph_index": nomor indeks paragraf PERSIS sesuai angka setelah P pada label [P14 | Hal.3].
- "page_number": nomor halaman PERSIS sesuai angka setelah Hal. pada label [P14 | Hal.3].
- "exact_quote": potongan teks PERSIS (substring verbatim, case-sensitive) di dalam paragraf target (3-15 kata) untuk penyisipan balon komentar Microsoft Word.
- "kategori": HARUS salah satu dari: "Format", "SPOK & Bahasa", "Koherensi Paragraf", "Substansi & Metodologi", "Sitasi".
- DILARANG KERAS menuliskan kode teknis seperti "P34", "[P34]", atau "Paragraf #34" di dalam teks isi_komentar, saran_perbaikan, analisis_kualitatif, catatan, atau ringkasan_eksekutif. Jika merujuk lokasi dokumen di dalam kalimat, SELALU gunakan format "Hal. X" (contoh: "Pada Hal. 12...").`;

const REVIEW_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    detected_document_type: {
      type: Type.STRING,
    },
    detected_research_type: {
      type: Type.STRING,
    },
    student_name: {
      type: Type.STRING,
    },
    student_nim: {
      type: Type.STRING,
    },
    thesis_title: {
      type: Type.STRING,
    },
    title_word_count: {
      type: Type.INTEGER,
    },
    evaluasi_substansi: {
      type: Type.OBJECT,
      properties: {
        ringkasan_eksekutif: { type: Type.STRING },
        skor_naskah_diperoleh: { type: Type.NUMBER },
        skor_naskah_maksimal: { type: Type.NUMBER },
        skor_persentase: { type: Type.INTEGER },
        status_kelayakan: {
          type: Type.STRING,
          enum: [
            'Layak Lanjut / Memenuhi Syarat',
            'Perlu Revisi Minor',
            'Perlu Revisi Mayor',
            'Belum Memenuhi Syarat',
          ],
        },
        rubrik_lampiran_22: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              komponen: { type: Type.STRING },
              bobot_persen: { type: Type.INTEGER },
              skor_estimasi: { type: Type.NUMBER },
              skor_maks: { type: Type.NUMBER },
              berlaku_untuk: {
                type: Type.STRING,
                enum: ['Semua', 'Khusus Skripsi'],
              },
              analisis_kualitatif: { type: Type.STRING },
            },
            required: [
              'komponen',
              'bobot_persen',
              'skor_estimasi',
              'skor_maks',
              'berlaku_untuk',
              'analisis_kualitatif',
            ],
          },
        },
        matriks_benang_merah: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              elemen: {
                type: Type.STRING,
                enum: [
                  'Judul Penelitian',
                  'Latar Belakang (Research Gap)',
                  'Rumusan Masalah',
                  'Tujuan Penelitian',
                  'Desain Metode & Analisis Data',
                  'Kesimpulan',
                ],
              },
              ringkasan_naskah: { type: Type.STRING },
              status_keselarasan: {
                type: Type.STRING,
                enum: [
                  'Selaras',
                  'Kurang Selaras',
                  'Tidak Selaras',
                  'Belum Ada (Proposal)',
                ],
              },
              catatan: { type: Type.STRING },
            },
            required: ['elemen', 'ringkasan_naskah', 'status_keselarasan', 'catatan'],
          },
        },
      },
      required: [
        'ringkasan_eksekutif',
        'skor_naskah_diperoleh',
        'skor_naskah_maksimal',
        'skor_persentase',
        'status_kelayakan',
        'rubrik_lampiran_22',
        'matriks_benang_merah',
      ],
    },
    format_audit: {
      type: Type.OBJECT,
      properties: {
        paper_and_margins_status: {
          type: Type.STRING,
          enum: ['Sesuai', 'Tidak Sesuai', 'Perlu Cek Manual'],
        },
        paper_and_margins_note: { type: Type.STRING },
        font_status: {
          type: Type.STRING,
          enum: ['Sesuai', 'Tidak Sesuai', 'Perlu Cek Manual'],
        },
        font_note: { type: Type.STRING },
        spacing_and_indent_status: {
          type: Type.STRING,
          enum: ['Sesuai', 'Tidak Sesuai', 'Perlu Cek Manual'],
        },
        spacing_and_indent_note: { type: Type.STRING },
        bullets_violation_count: { type: Type.INTEGER },
        page_count_note: { type: Type.STRING },
      },
      required: [
        'paper_and_margins_status',
        'paper_and_margins_note',
        'font_status',
        'font_note',
        'spacing_and_indent_status',
        'spacing_and_indent_note',
        'bullets_violation_count',
        'page_count_note',
      ],
    },
    section_checklist: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          section_name: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ['Lengkap & Sesuai', 'Perlu Perbaikan', 'Tidak Ditemukan'],
          },
          note: { type: Type.STRING },
        },
        required: ['section_name', 'status', 'note'],
      },
    },
    daftar_komentar: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          paragraph_index: { type: Type.INTEGER },
          page_number: { type: Type.INTEGER },
          bab_bagian: { type: Type.STRING },
          exact_quote: { type: Type.STRING },
          kategori: {
            type: Type.STRING,
            enum: [
              'Format',
              'SPOK & Bahasa',
              'Koherensi Paragraf',
              'Substansi & Metodologi',
              'Sitasi',
            ],
          },
          tingkat_prioritas: {
            type: Type.STRING,
            enum: ['Kritis', 'Mayor', 'Minor'],
          },
          isi_komentar: { type: Type.STRING },
          saran_perbaikan: { type: Type.STRING },
        },
        required: [
          'id',
          'paragraph_index',
          'page_number',
          'bab_bagian',
          'exact_quote',
          'kategori',
          'tingkat_prioritas',
          'isi_komentar',
          'saran_perbaikan',
        ],
      },
    },
  },
  required: [
    'detected_document_type',
    'detected_research_type',
    'student_name',
    'student_nim',
    'thesis_title',
    'title_word_count',
    'evaluasi_substansi',
    'format_audit',
    'section_checklist',
    'daftar_komentar',
  ],
};

function formatParagraphForPrompt(p: ParagraphMetadata): string {
  const flags: string[] = [];
  if (p.fonts.length > 0) flags.push(`font:[${p.fonts.join(',')}]`);
  if (p.fontSizesPt.length > 0) flags.push(`sz:${p.fontSizesPt.join(',')}pt`);
  if (p.alignment) flags.push(`align:${p.alignment}`);
  if (p.lineSpacing) flags.push(`spasi:${p.lineSpacing}`);
  if (typeof p.spaceBeforePt === 'number' || typeof p.spaceAfterPt === 'number') {
    flags.push(`bf/af:${p.spaceBeforePt ?? 0}/${p.spaceAfterPt ?? 0}pt`);
  }
  if (typeof p.firstLineIndentInches === 'number' && p.firstLineIndentInches > 0) {
    flags.push(`indent:${p.firstLineIndentInches}in`);
  }
  if (p.hasBulletList) flags.push('BULLET_LIST=TRUE');
  if (p.hasNumberedList) flags.push('NUMBERED_LIST=TRUE');
  if (p.isInTable) flags.push('IN_TABLE=TRUE');
  if (p.hasDrawingOrImage) flags.push('HAS_IMAGE=TRUE');
  if (p.italicSegments.length > 0) {
    flags.push(`italic:[${p.italicSegments.slice(0, 12).join(' | ')}]`);
  }
  const metaStr = flags.length > 0 ? ` {${flags.join('; ')}}` : '';
  return `[P${p.index} | Hal.${p.pageNumber}]${metaStr} ${p.text}`;
}

function mapDocTypeLabel(docType: DocumentType): string {
  return docType === 'proposal'
    ? 'Proposal Skripsi (Bab I - III)'
    : 'Naskah Skripsi Lengkap (Bab I - V)';
}

function mapResearchTypeLabel(researchType: ResearchType): string {
  switch (researchType) {
    case 'case_study':
      return 'Studi Kasus (Case Study)';
    case 'observasional_analitik':
      return 'Observasional Analitik';
    case 'eksperimental':
      return 'Eksperimental';
    case 'rnd':
      return 'Research and Development (R&D)';
    default:
      return 'Deteksi Otomatis dari Isi Naskah';
  }
}

const RETRY_DELAYS_SECONDS = [3, 6, 12] as const;

function getErrorStatusAndMessage(err: unknown): {
  status: number | null;
  message: string;
} {
  if (!err || typeof err !== 'object') {
    return { status: null, message: String(err ?? '') };
  }
  const anyErr = err as {
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
    message?: unknown;
    response?: { status?: unknown };
  };
  const rawStatus =
    anyErr.status ?? anyErr.statusCode ?? anyErr.response?.status ?? anyErr.code;
  const numStatus =
    typeof rawStatus === 'number'
      ? rawStatus
      : typeof rawStatus === 'string' && /^\d{3}$/.test(rawStatus)
      ? Number(rawStatus)
      : null;
  const message =
    typeof anyErr.message === 'string' ? anyErr.message : String(err);
  return { status: numStatus, message };
}

function isRetryableBusyError(err: unknown): boolean {
  const { status, message } = getErrorStatusAndMessage(err);
  if (status === 503 || status === 429) return true;
  const lower = message.toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('429') ||
    lower.includes('high demand') ||
    lower.includes('service unavailable') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('resource_exhausted') ||
    lower.includes('too many requests')
  );
}

function isFallbackEligibleError(err: unknown): boolean {
  if (isRetryableBusyError(err)) return true;
  const { status, message } = getErrorStatusAndMessage(err);
  if (status === 404) return true;
  const lower = message.toLowerCase();
  return lower.includes('404') || lower.includes('not_found');
}

function sleepAbortable(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('ABORTED'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('ABORTED'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/review', async (req, res) => {
    const wantsStream = Boolean(
      req.headers.accept?.includes('application/x-ndjson')
    );
    const abortController = new AbortController();
    req.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    const sendEvent = (event: Record<string, unknown>) => {
      if (!wantsStream || res.writableEnded || abortController.signal.aborted) {
        return;
      }
      res.write(`${JSON.stringify(event)}\n`);
    };

    try {
      const {
        fileName,
        documentType,
        researchType,
        modelPreference,
        formatMetadata,
        paragraphs,
      } = req.body as {
        fileName: string;
        documentType: DocumentType;
        researchType: ResearchType;
        modelPreference?: GeminiModelMode;
        formatMetadata: DocumentFormatMetadata;
        paragraphs: ParagraphMetadata[];
      };

      if (!Array.isArray(paragraphs) || paragraphs.length === 0) {
        res.status(400).json({
          error: 'Dokumen tidak memiliki paragraf teks yang dapat diaudit.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY belum aktif pada environment server. Silakan atur atau pilih API key di panel Settings > Secrets AI Studio, lalu muat ulang aplikasi.',
        });
        return;
      }

      if (wantsStream) {
        res.status(200);
        res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();
      }

      const primaryModel: GeminiModelMode =
        modelPreference === 'gemini-2.5-flash'
          ? 'gemini-2.5-flash'
          : 'gemini-2.5-pro';

      const nonEmptyParagraphs = paragraphs.filter(
        (p) => p.text.trim().length > 0 || p.hasDrawingOrImage
      );
      const formattedLines = nonEmptyParagraphs.map(formatParagraphForPrompt).join('\n');

      const prompt = `Lakukan audit menyeluruh terhadap naskah berikut sesuai Buku Pedoman Penulisan Skripsi TA 2026/2027 dan Rubrik Lampiran 22 Prodi Teknologi Radiologi Pencitraan Program Sarjana Terapan Poltekkes Kemenkes Semarang.

INFORMASI DOKUMEN & KONFIGURASI:
- Nama File: ${fileName}
- Jenis Dokumen Dipilih: ${mapDocTypeLabel(documentType)}
- Jenis Penelitian Dipilih: ${mapResearchTypeLabel(researchType)}

METADATA FORMAT GLOBAL (DIEKSTRAK LANGSUNG DARI WORD OOXML):
- Ukuran Kertas: ${formatMetadata.pageWidthMm ?? '?'} x ${formatMetadata.pageHeightMm ?? '?'} mm (Standar A4: ${formatMetadata.isA4Approx ? 'Ya' : 'Tidak/Perlu Cek'})
- Margin (Atas / Kiri / Bawah / Kanan): ${formatMetadata.marginTopCm ?? '?'} cm / ${formatMetadata.marginLeftCm ?? '?'} cm / ${formatMetadata.marginBottomCm ?? '?'} cm / ${formatMetadata.marginRightCm ?? '?'} cm (Wajib Pedoman: 4 / 4 / 3 / 3 cm)
- Estimasi Jumlah Halaman: ${formatMetadata.estimatedPages} halaman (sumber: ${formatMetadata.pageCountSource})
- Total Kata: ${formatMetadata.totalWords} kata | Total Paragraf Berisi: ${formatMetadata.nonEmptyParagraphs}
- Font Dominan Terdeteksi: ${formatMetadata.dominantFonts.join(', ') || 'Tidak eksplisit (default template)'}
- Ukuran Font Isi Dominan: ${formatMetadata.dominantBodyFontSizesPt.join(', ') || 'Tidak eksplisit'} pt
- Jumlah Paragraf Menggunakan Bullet List: ${formatMetadata.bulletParagraphCount}
- Jumlah Tabel: ${formatMetadata.tableCount} | Jumlah Gambar/Drawing: ${formatMetadata.imageCount}

TEKS TERINDEKS PER PARAGRAF (format [P<index> | Hal.<halaman>] {metadata_paragraf} <teks>):
${formattedLines}

TUGAS ANDA:
1. Lakukan evaluasi substansi & simulasi bobot penilaian Lampiran 22 (Tata Penulisan 10%, Bagian Awal 10%, Metodologi Penelitian 15%, Hasil & Pembahasan 20%, Simpulan & Saran 5%).
2. Susun Matriks Keselarasan (Benang Merah Penelitian) dari Judul hingga Kesimpulan.
3. Susun daftar_komentar secara berurutan dari awal hingga akhir dokumen (berdasarkan paragraph_index menaik) mencakup Format, SPOK & Bahasa, Koherensi Paragraf, Substansi & Metodologi, dan Sitasi. Gunakan rujukan "Hal. X" di dalam kalimat dan jangan pernah menulis kode P-angka.`;

      const generateWithRetry = async (modelId: GeminiModelMode) => {
        const modelLabel =
          modelId === 'gemini-2.5-pro'
            ? 'Mode Mendalam (Gemini 2.5 Pro)'
            : 'Mode Cepat & Stabil (Gemini 2.5 Flash)';
        sendEvent({
          type: 'status',
          isBusy: false,
          model: modelId,
          message: `Mengaudit naskah dengan ${modelLabel}...`,
        });

        let lastError: unknown;
        for (let attempt = 0; attempt <= RETRY_DELAYS_SECONDS.length; attempt++) {
          if (abortController.signal.aborted) {
            throw new Error('ABORTED');
          }
          try {
            return await ai.models.generateContent({
              model: modelId,
              contents: prompt,
              config: {
                systemInstruction: SYSTEM_INSTRUCTION,
                responseMimeType: 'application/json',
                responseSchema: REVIEW_RESPONSE_SCHEMA,
              },
            });
          } catch (err: unknown) {
            lastError = err;
            const hasMoreRetries = attempt < RETRY_DELAYS_SECONDS.length;
            if (!hasMoreRetries || !isRetryableBusyError(err)) {
              throw err;
            }
            const delaySec = RETRY_DELAYS_SECONDS[attempt];
            const retryNumber = attempt + 1;
            console.warn(
              `Gemini ${modelId} busy (503/429). Retry ${retryNumber}/${RETRY_DELAYS_SECONDS.length} in ${delaySec}s...`
            );
            sendEvent({
              type: 'status',
              isBusy: true,
              model: modelId,
              attempt: retryNumber,
              maxRetries: RETRY_DELAYS_SECONDS.length,
              retryInSeconds: delaySec,
              message: `Server sedang padat, mencoba menghubungkan ulang... (Percobaan ${retryNumber}/${RETRY_DELAYS_SECONDS.length}, jeda ${delaySec} detik)`,
            });
            await sleepAbortable(delaySec * 1000, abortController.signal);
          }
        }
        throw lastError;
      };

      let response;
      let modelUsed: GeminiModelMode = primaryModel;
      let fallbackUsed = false;

      try {
        response = await generateWithRetry(primaryModel);
      } catch (primaryErr: unknown) {
        if (
          primaryErr instanceof Error &&
          primaryErr.message === 'ABORTED'
        ) {
          return;
        }
        if (
          primaryModel === 'gemini-2.5-pro' &&
          isFallbackEligibleError(primaryErr)
        ) {
          console.warn(
            'gemini-2.5-pro exhausted retries with 503/429/unavailable. Falling back to gemini-2.5-flash.'
          );
          sendEvent({
            type: 'status',
            isBusy: true,
            model: 'gemini-2.5-flash',
            message:
              'Model utama (Gemini 2.5 Pro) masih padat. Mengalihkan otomatis ke Mode Cepat & Stabil (Gemini 2.5 Flash)...',
          });
          modelUsed = 'gemini-2.5-flash';
          fallbackUsed = true;
          response = await generateWithRetry('gemini-2.5-flash');
        } else {
          throw primaryErr;
        }
      }

      const rawText = (response?.text ?? '').trim();
      if (!rawText) {
        throw new Error('Model tidak mengembalikan hasil review JSON.');
      }

      const parsed = JSON.parse(rawText) as ReviewResponse;
      parsed.model_used = modelUsed;
      parsed.fallback_used = fallbackUsed;

      if (wantsStream) {
        sendEvent({ type: 'result', data: parsed });
        res.end();
      } else {
        res.json(parsed);
      }
    } catch (error: unknown) {
      if (error instanceof Error && error.message === 'ABORTED') {
        return;
      }
      console.error('Review API Error:', error);
      const { status, message: rawMessage } = getErrorStatusAndMessage(error);

      let httpStatus = 500;
      let userMessage =
        rawMessage || 'Terjadi kesalahan saat memproses review naskah.';

      if (
        status === 403 ||
        rawMessage.includes('403') ||
        rawMessage.includes('PERMISSION_DENIED') ||
        rawMessage.includes('API_KEY_INVALID')
      ) {
        httpStatus = 403;
        userMessage =
          'API Key Gemini tidak valid atau belum memiliki izin. Periksa GEMINI_API_KEY di panel Settings > Secrets AI Studio.';
      } else if (
        status === 429 ||
        rawMessage.includes('429') ||
        rawMessage.includes('RESOURCE_EXHAUSTED')
      ) {
        httpStatus = 429;
        userMessage =
          'Kuota API Gemini sedang padat/terlampaui (429) setelah 3 kali percobaan ulang. Silakan coba beberapa saat lagi atau pilih Mode Cepat & Stabil (Gemini 2.5 Flash).';
      } else if (
        status === 503 ||
        rawMessage.includes('503') ||
        rawMessage.toLowerCase().includes('high demand') ||
        rawMessage.toLowerCase().includes('unavailable')
      ) {
        httpStatus = 503;
        userMessage =
          'Server AI sedang mengalami lonjakan permintaan (503) setelah percobaan ulang dan pengalihan otomatis. Silakan coba kembali beberapa saat lagi.';
      }

      if (wantsStream && res.headersSent) {
        sendEvent({ type: 'error', status: httpStatus, error: userMessage });
        res.end();
      } else {
        res.status(httpStatus).json({ error: userMessage });
      }
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SiReva Radiologi server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

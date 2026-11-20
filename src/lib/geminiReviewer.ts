import { GoogleGenAI, Type } from '@google/genai';
import type {
  DocumentFormatMetadata,
  DocumentType,
  GeminiModelMode,
  ParagraphMetadata,
  ResearchType,
  ReviewResponse,
} from '../types/review';

const STORAGE_KEY = 'sireva_gemini_api_key';
const CUSTOM_MODEL_STORAGE_KEY = 'sireva_gemini_custom_model';
const USE_CUSTOM_MODEL_STORAGE_KEY = 'sireva_gemini_use_custom_model';

export const PRO_MODEL_ID = 'gemini-3.8-pro';
export const FLASH_MODEL_ID = 'gemini-3.8-flash';
export const DEFAULT_CUSTOM_MODEL_ID = 'gemini-3.8-flash';

const RETRY_DELAYS_SECONDS = [3, 6, 12] as const;

export function getStoredGeminiApiKey(): string {
  try {
    return (localStorage.getItem(STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(key: string): void {
  const cleaned = key.trim();
  if (!cleaned) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  localStorage.setItem(STORAGE_KEY, cleaned);
}

export function clearGeminiApiKey(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getStoredCustomModelId(): string {
  try {
    const val = (localStorage.getItem(CUSTOM_MODEL_STORAGE_KEY) || '').trim();
    return val || DEFAULT_CUSTOM_MODEL_ID;
  } catch {
    return DEFAULT_CUSTOM_MODEL_ID;
  }
}

export function saveCustomModelId(modelId: string): void {
  try {
    const cleaned = modelId.trim();
    if (!cleaned) {
      localStorage.removeItem(CUSTOM_MODEL_STORAGE_KEY);
      return;
    }
    localStorage.setItem(CUSTOM_MODEL_STORAGE_KEY, cleaned);
  } catch {
    // ignore storage errors
  }
}

export function getUseCustomModelDefault(): boolean {
  try {
    return localStorage.getItem(USE_CUSTOM_MODEL_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setUseCustomModelDefault(enabled: boolean): void {
  try {
    localStorage.setItem(USE_CUSTOM_MODEL_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

export function getEnvGeminiApiKey(): string {
  const raw = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? '';
  if (!raw || raw === 'MY_GEMINI_API_KEY') return '';
  return raw;
}

export function resolveEffectiveApiKey(): {
  apiKey: string;
  source: 'localStorage' | 'env' | 'none';
} {
  const stored = getStoredGeminiApiKey();
  if (stored) return { apiKey: stored, source: 'localStorage' };
  const envKey = getEnvGeminiApiKey();
  if (envKey) return { apiKey: envKey, source: 'env' };
  return { apiKey: '', source: 'none' };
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
11. Bab V Kesimpulan dan Saran ditulis terpisah; kesimpulan menjawab rumusan masalah tanpa data/perataan baru.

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

G. INSTRUKSI PENTING DAFTAR KOMENTAR & KEUTUHAN JSON:
- Urutkan "daftar_komentar" secara berurutan dari awal hingga akhir dokumen (berdasarkan paragraph_index menaik).
- Fokus pada temuan paling penting & representatif (maksimal 25-35 komentar paling substantif agar respons JSON utuh, tidak terpotong, dan mudah ditelaah dosen).
- "id": string unik seperti "c-1", "c-2", dst.
- "paragraph_index": nomor indeks paragraf PERSIS sesuai angka setelah P pada label [P14 | Hal.3].
- "page_number": nomor halaman PERSIS sesuai angka setelah Hal. pada label [P14 | Hal.3].
- "exact_quote": potongan teks PERSIS (substring verbatim, case-sensitive) di dalam paragraf target (3-15 kata) untuk penyisipan balon komentar Microsoft Word.
- "kategori": HARUS salah satu dari: "Format", "SPOK & Bahasa", "Koherensi Paragraf", "Substansi & Metodologi", "Sitasi".
- DILARANG KERAS menuliskan kode teknis seperti "P34", "[P34]", atau "Paragraf #34" di dalam teks isi_komentar, saran_perbaikan, analisis_kualitatif, catatan, atau ringkasan_eksekutif. Jika merujuk lokasi dokumen di dalam kalimat, SELALU gunakan format "Hal. X" (contoh: "Pada Hal. 12...").`;

const REVIEW_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    detected_document_type: { type: Type.STRING },
    detected_research_type: { type: Type.STRING },
    student_name: { type: Type.STRING },
    student_nim: { type: Type.STRING },
    thesis_title: { type: Type.STRING },
    title_word_count: { type: Type.INTEGER },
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

function cleanParagraphText(raw: string): string {
  return (raw || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatCleanedParagraphLine(p: ParagraphMetadata): string {
  const cleanedText = cleanParagraphText(p.text);
  const flags: string[] = [];
  if (p.fonts.length > 0) flags.push(`font:[${p.fonts.join(',')}]`);
  if (p.fontSizesPt.length > 0) flags.push(`sz:${p.fontSizesPt.join(',')}pt`);
  if (p.alignment) flags.push(`align:${p.alignment}`);
  if (p.lineSpacing) flags.push(`spasi:${p.lineSpacing}`);
  if (typeof p.firstLineIndentInches === 'number' && p.firstLineIndentInches > 0) {
    flags.push(`indent:${p.firstLineIndentInches}in`);
  }
  if (p.hasBulletList) flags.push('BULLET=1');
  if (p.isInTable) flags.push('TABEL=1');
  if (p.hasDrawingOrImage) flags.push('GAMBAR=1');
  if (p.italicSegments.length > 0) {
    flags.push(`italic:[${p.italicSegments.slice(0, 8).join('|')}]`);
  }
  const metaStr = flags.length > 0 ? ` {${flags.join(';')}}` : '';
  return `[P${p.index} | Hal.${p.pageNumber}]${metaStr} ${cleanedText}`;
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

function extractRawErrorDetails(err: unknown): {
  status: number | null;
  rawText: string;
} {
  if (!err || typeof err !== 'object') {
    return { status: null, rawText: String(err ?? 'Unknown error') };
  }
  const anyErr = err as {
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
    message?: unknown;
    error?: unknown;
    response?: { status?: unknown; statusText?: unknown; data?: unknown };
  };
  const rawStatus =
    anyErr.status ?? anyErr.statusCode ?? anyErr.response?.status ?? anyErr.code;
  const status =
    typeof rawStatus === 'number'
      ? rawStatus
      : typeof rawStatus === 'string' && /^\d{3}$/.test(rawStatus)
      ? Number(rawStatus)
      : null;

  const parts: string[] = [];
  if (typeof anyErr.message === 'string' && anyErr.message.trim()) {
    parts.push(anyErr.message.trim());
  }
  if (anyErr.error) {
    try {
      parts.push(
        typeof anyErr.error === 'string'
          ? anyErr.error
          : JSON.stringify(anyErr.error)
      );
    } catch {
      // ignore stringify error
    }
  }
  if (anyErr.response?.data) {
    try {
      parts.push(
        typeof anyErr.response.data === 'string'
          ? anyErr.response.data
          : JSON.stringify(anyErr.response.data)
      );
    } catch {
      // ignore stringify error
    }
  }
  const rawText = parts.join(' | ') || String(err);
  return { status, rawText };
}

function isRetryableBusyError(err: unknown): boolean {
  const { status, rawText } = extractRawErrorDetails(err);
  if (status === 503 || status === 429) return true;
  const lower = rawText.toLowerCase();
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
  const { status, rawText } = extractRawErrorDetails(err);
  if (status === 404) return true;
  const lower = rawText.toLowerCase();
  return lower.includes('404') || lower.includes('not_found');
}

function isNotFound404Error(err: unknown): boolean {
  const { status, rawText } = extractRawErrorDetails(err);
  if (status === 404) return true;
  const lower = rawText.toLowerCase();
  return (
    lower.includes('404') ||
    lower.includes('not_found') ||
    lower.includes('not found') ||
    lower.includes('is not found for api version')
  );
}

function parseGeminiVersionScore(id: string): number {
  const m = id.match(/gemini-(\d+(?:\.\d+)?)/i);
  if (!m) return 0;
  return Number.parseFloat(m[1]) || 0;
}

function isSuitableReviewModel(id: string): boolean {
  const lower = id.toLowerCase();
  if (!lower.startsWith('gemini')) return false;
  const blocked = [
    'embedding',
    'imagen',
    'veo',
    'tts',
    'transcribe',
    'live',
    'audio',
    'image',
    'lyria',
    'robotics',
    'computer-use',
    'aqa',
    'bisect',
  ];
  return !blocked.some((kw) => lower.includes(kw));
}

async function discoverAvailableGeminiModel(
  apiKey: string,
  preferTier: 'pro' | 'flash',
  triedModels: Set<string>
): Promise<{ modelId: string; availableList: string[] } | null> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
    apiKey
  )}`;
  const res = await fetch(url);
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Gagal mengambil daftar model aktif (Auto-Discovery). Status HTTP: ${res.status} ${res.statusText} | Respons mentah: ${errText}`
    );
  }

  const data = (await res.json()) as {
    models?: Array<{
      name?: string;
      supportedGenerationMethods?: string[];
    }>;
  };

  const candidates = (data.models ?? [])
    .filter(
      (m) =>
        Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes('generateContent')
    )
    .map((m) => (m.name ?? '').replace(/^models\//, '').trim())
    .filter((id) => id.length > 0 && isSuitableReviewModel(id));

  const untried = candidates.filter((id) => !triedModels.has(id));
  if (untried.length === 0) {
    return null;
  }

  const scoreModel = (id: string): number => {
    const lower = id.toLowerCase();
    const version = parseGeminiVersionScore(lower);
    let score = version * 100;

    const isProTier =
      lower.includes('pro') || lower.includes('neon') || lower.includes('carbon');
    const isFlashTier =
      (lower.includes('flash') && !lower.includes('lite')) ||
      lower.includes('hydrogen');
    const isLite = lower.includes('lite');

    if (preferTier === 'pro') {
      if (isProTier) score += 50;
      else if (isFlashTier) score += 25;
      else if (!isLite) score += 10;
    } else {
      if (isFlashTier) score += 50;
      else if (isProTier) score += 25;
      else if (!isLite) score += 10;
    }

    if (!lower.includes('exp') && !lower.includes('preview')) score += 5;
    if (lower.endsWith('-latest')) score += 2;
    return score;
  };

  untried.sort((a, b) => scoreModel(b) - scoreModel(a));
  return { modelId: untried[0], availableList: untried };
}

function stripMarkdownJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }
  return trimmed;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface ClientReviewStatus {
  message: string;
  isBusy: boolean;
}

export async function runClientSideGeminiReview(params: {
  apiKey: string;
  fileName: string;
  documentType: DocumentType;
  researchType: ResearchType;
  modelPreference: GeminiModelMode;
  customModelId?: string;
  formatMetadata: DocumentFormatMetadata;
  paragraphs: ParagraphMetadata[];
  onStatus?: (status: ClientReviewStatus) => void;
}): Promise<ReviewResponse> {
  const {
    apiKey,
    fileName,
    documentType,
    researchType,
    modelPreference,
    customModelId,
    formatMetadata,
    paragraphs,
    onStatus,
  } = params;

  const cleanedKey = apiKey.trim();
  if (!cleanedKey) {
    throw new Error(
      'Gemini API Key belum diatur. Klik ikon Pengaturan (gerigi) di sudut kanan atas untuk memasukkan Gemini API Key Anda.'
    );
  }

  const nonEmptyParagraphs = paragraphs.filter(
    (p) => cleanParagraphText(p.text).length > 0 || p.hasDrawingOrImage
  );
  if (nonEmptyParagraphs.length === 0) {
    throw new Error('Dokumen tidak memiliki paragraf teks yang dapat diaudit.');
  }

  const cleanedLines = nonEmptyParagraphs
    .map(formatCleanedParagraphLine)
    .join('\n');

  const prompt = `Lakukan audit menyeluruh terhadap naskah berikut sesuai Buku Pedoman Penulisan Skripsi TA 2026/2027 dan Rubrik Lampiran 22 Prodi Teknologi Radiologi Pencitraan Program Sarjana Terapan Poltekkes Kemenkes Semarang.

INFORMASI DOKUMEN & KONFIGURASI:
- Nama File: ${fileName}
- Jenis Dokumen Dipilih: ${mapDocTypeLabel(documentType)}
- Jenis Penelitian Dipilih: ${mapResearchTypeLabel(researchType)}

RINGKASAN METADATA FORMAT (EKSTRAKSI RINGKAS OOXML):
- Ukuran Kertas: ${formatMetadata.pageWidthMm ?? '?'} x ${formatMetadata.pageHeightMm ?? '?'} mm (Standar A4: ${formatMetadata.isA4Approx ? 'Ya' : 'Tidak/Perlu Cek'})
- Margin (Atas/Kiri/Bawah/Kanan): ${formatMetadata.marginTopCm ?? '?'}/${formatMetadata.marginLeftCm ?? '?'}/${formatMetadata.marginBottomCm ?? '?'}/${formatMetadata.marginRightCm ?? '?'} cm (Standar: 4/4/3/3 cm)
- Estimasi Halaman: ${formatMetadata.estimatedPages} hal (${formatMetadata.pageCountSource}) | Total Kata: ${formatMetadata.totalWords} | Paragraf Berisi: ${formatMetadata.nonEmptyParagraphs}
- Font Dominan: ${formatMetadata.dominantFonts.join(', ') || 'Default'} | Ukuran Isi: ${formatMetadata.dominantBodyFontSizesPt.join(', ') || '?'} pt
- Pelanggaran Bullet: ${formatMetadata.bulletParagraphCount} paragraf | Tabel: ${formatMetadata.tableCount} | Gambar: ${formatMetadata.imageCount}

TEKS PARAGRAF BERSIH TERINDEKS ([P<index> | Hal.<halaman>] {metadata_ringkas} <teks>):
${cleanedLines}

TUGAS ANDA:
1. Evaluasi substansi & simulasi bobot penilaian Lampiran 22 (Tata Penulisan 10%, Bagian Awal 10%, Metodologi Penelitian 15%, Hasil & Pembahasan 20%, Simpulan & Saran 5%).
2. Susun Matriks Keselarasan (Benang Merah Penelitian) 6 baris dari Judul hingga Kesimpulan.
3. Susun daftar_komentar berurutan dari awal hingga akhir dokumen (berdasarkan paragraph_index menaik) mencakup Format, SPOK & Bahasa, Koherensi Paragraf, Substansi & Metodologi, dan Sitasi. Gunakan rujukan "Hal. X" dan jangan menuliskan kode P-angka di dalam kalimat.`;

  const ai = new GoogleGenAI({ apiKey: cleanedKey });

  const initialModel =
    modelPreference === 'custom'
      ? (customModelId || '').trim() || FLASH_MODEL_ID
      : modelPreference === 'gemini-3.8-flash'
      ? FLASH_MODEL_ID
      : PRO_MODEL_ID;

  const preferTier: 'pro' | 'flash' = initialModel.toLowerCase().includes('flash')
    ? 'flash'
    : 'pro';

  const describeModel = (modelId: string) => {
    if (modelId === PRO_MODEL_ID) return `Mode Mendalam (${PRO_MODEL_ID})`;
    if (modelId === FLASH_MODEL_ID) return `Mode Cepat & Stabil (${FLASH_MODEL_ID})`;
    return modelId;
  };

  const triedModels = new Set<string>();

  const generateWithRetry = async (modelId: string) => {
    triedModels.add(modelId);
    onStatus?.({
      isBusy: false,
      message: `Mengirim naskah langsung dari browser ke ${describeModel(modelId)}...`,
    });

    let lastError: unknown;
    for (let attempt = 0; attempt <= RETRY_DELAYS_SECONDS.length; attempt++) {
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
        const retryNum = attempt + 1;
        onStatus?.({
          isBusy: true,
          message: `Server sedang padat, mencoba menghubungkan ulang... (Percobaan ${retryNum}/${RETRY_DELAYS_SECONDS.length}, jeda ${delaySec} detik)`,
        });
        await sleep(delaySec * 1000);
      }
    }
    throw lastError;
  };

  let response;
  let modelUsed = initialModel;
  let fallbackUsed = false;

  try {
    response = await generateWithRetry(initialModel);
  } catch (primaryErr: unknown) {
    // Path 1: HTTP 404 -> Auto-Discovery via v1beta/models
    if (isNotFound404Error(primaryErr)) {
      onStatus?.({
        isBusy: true,
        message: `Model ${initialModel} mengembalikan HTTP 404. Menjalankan Auto-Discovery model aktif dari API Key...`,
      });
      try {
        const discovered = await discoverAvailableGeminiModel(
          cleanedKey,
          preferTier,
          triedModels
        );
        if (!discovered) {
          const { status, rawText } = extractRawErrorDetails(primaryErr);
          throw new Error(
            `Model ${initialModel} tidak ditemukan (404) dan tidak ada model generateContent alternatif yang tersedia pada API Key ini. Status HTTP: ${status ?? 404} | Detail respons mentah: ${rawText}`
          );
        }
        onStatus?.({
          isBusy: true,
          message: `Auto-Discovery menemukan model aktif "${discovered.modelId}". Mengulang proses review secara otomatis...`,
        });
        modelUsed = discovered.modelId;
        fallbackUsed = true;
        response = await generateWithRetry(discovered.modelId);
      } catch (discoveryErr: unknown) {
        const { status, rawText } = extractRawErrorDetails(discoveryErr);
        throw new Error(
          `Gagal menjalankan review setelah Auto-Discovery model (model awal: ${initialModel}). Status HTTP: ${status ?? 'Tidak diketahui'} | Detail respons mentah: ${rawText}`
        );
      }
    } else if (
      initialModel === PRO_MODEL_ID &&
      isFallbackEligibleError(primaryErr)
    ) {
      // Path 2: 503/429 exhausted on Pro -> fallback to Flash (with 404 Auto-Discovery backup)
      onStatus?.({
        isBusy: true,
        message: `Model utama (${PRO_MODEL_ID}) masih padat setelah 3 percobaan. Mengalihkan otomatis ke ${FLASH_MODEL_ID}...`,
      });
      modelUsed = FLASH_MODEL_ID;
      fallbackUsed = true;
      try {
        response = await generateWithRetry(FLASH_MODEL_ID);
      } catch (fallbackErr: unknown) {
        if (isNotFound404Error(fallbackErr)) {
          onStatus?.({
            isBusy: true,
            message: `Model ${FLASH_MODEL_ID} mengembalikan HTTP 404. Menjalankan Auto-Discovery model aktif dari API Key...`,
          });
          const discovered = await discoverAvailableGeminiModel(
            cleanedKey,
            'flash',
            triedModels
          );
          if (!discovered) {
            const { status, rawText } = extractRawErrorDetails(fallbackErr);
            throw new Error(
              `Model fallback ${FLASH_MODEL_ID} tidak ditemukan (404) dan Auto-Discovery tidak menemukan model alternatif. Status HTTP: ${status ?? 404} | Detail respons mentah: ${rawText}`
            );
          }
          onStatus?.({
            isBusy: true,
            message: `Auto-Discovery menemukan model aktif "${discovered.modelId}". Mengulang proses review secara otomatis...`,
          });
          modelUsed = discovered.modelId;
          response = await generateWithRetry(discovered.modelId);
        } else {
          const { status, rawText } = extractRawErrorDetails(fallbackErr);
          throw new Error(
            `Gagal memanggil Gemini API (termasuk fallback ke ${FLASH_MODEL_ID}). Status HTTP: ${status ?? 'Tidak diketahui'} | Detail respons mentah: ${rawText}`
          );
        }
      }
    } else {
      const { status, rawText } = extractRawErrorDetails(primaryErr);
      throw new Error(
        `Gagal memanggil Gemini API (${initialModel}). Status HTTP: ${status ?? 'Tidak diketahui'} | Detail respons mentah: ${rawText}`
      );
    }
  }

  const rawText = (response?.text ?? '').trim();
  if (!rawText) {
    let rawSdkDump = '';
    try {
      rawSdkDump = JSON.stringify(response);
    } catch {
      rawSdkDump = String(response);
    }
    throw new Error(
      `Respons Gemini kosong dan tidak berisi JSON. Status HTTP: 200 OK | Respons mentah: ${rawSdkDump}`
    );
  }

  const cleanedJson = stripMarkdownJsonFences(rawText);
  try {
    const parsed = JSON.parse(cleanedJson) as ReviewResponse;
    parsed.model_used = modelUsed;
    parsed.fallback_used = fallbackUsed;
    return parsed;
  } catch (parseErr: unknown) {
    const parseMsg =
      parseErr instanceof Error ? parseErr.message : String(parseErr);
    const preview =
      rawText.length > 1500
        ? `${rawText.slice(0, 750)}\n...\n${rawText.slice(-750)}`
        : rawText;
    throw new Error(
      `Gagal melakukan parsing JSON dari respons Gemini. Status HTTP: 200 OK | Error Parser: ${parseMsg} | Teks respons mentah: ${preview}`
    );
  }
}

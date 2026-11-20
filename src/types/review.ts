export type DocumentType = 'proposal' | 'skripsi';

export type ResearchType =
  | 'auto'
  | 'case_study'
  | 'observasional_analitik'
  | 'eksperimental'
  | 'rnd';

export type GeminiModelMode = 'gemini-3.8-pro' | 'gemini-3.8-flash' | 'custom';

export type FindingCategory =
  | 'Format'
  | 'SPOK & Bahasa'
  | 'Koherensi Paragraf'
  | 'Substansi & Metodologi'
  | 'Sitasi';

export type FindingPriority = 'Kritis' | 'Mayor' | 'Minor';

export interface ParagraphMetadata {
  index: number;
  pageNumber: number;
  text: string;
  styleId?: string;
  alignment?: string;
  lineSpacing?: string;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
  firstLineIndentInches?: number;
  hasBulletList: boolean;
  hasNumberedList: boolean;
  fonts: string[];
  fontSizesPt: number[];
  italicSegments: string[];
  isInTable: boolean;
  hasDrawingOrImage: boolean;
}

export interface DocumentFormatMetadata {
  pageWidthMm: number | null;
  pageHeightMm: number | null;
  isA4Approx: boolean;
  marginTopCm: number | null;
  marginBottomCm: number | null;
  marginLeftCm: number | null;
  marginRightCm: number | null;
  estimatedPages: number;
  pageCountSource: 'app.xml' | 'estimated';
  totalParagraphs: number;
  nonEmptyParagraphs: number;
  totalWords: number;
  dominantFonts: string[];
  dominantBodyFontSizesPt: number[];
  bulletParagraphCount: number;
  tableCount: number;
  imageCount: number;
}

export interface ExtractedDocxData {
  fileName: string;
  fileSizeBytes: number;
  formatMetadata: DocumentFormatMetadata;
  paragraphs: ParagraphMetadata[];
}

export interface ReviewFinding {
  id: string;
  paragraph_index: number;
  page_number?: number;
  bab_bagian: string;
  exact_quote: string;
  kategori: FindingCategory;
  tingkat_prioritas: FindingPriority;
  isi_komentar: string;
  saran_perbaikan: string;
}

export interface CuratedComment extends ReviewFinding {
  active: boolean;
}

export interface RubricComponentItem {
  komponen: string;
  bobot_persen: number;
  skor_estimasi: number;
  skor_maks: number;
  berlaku_untuk: 'Semua' | 'Khusus Skripsi';
  analisis_kualitatif: string;
}

export interface BenangMerahItem {
  elemen:
    | 'Judul Penelitian'
    | 'Latar Belakang (Research Gap)'
    | 'Rumusan Masalah'
    | 'Tujuan Penelitian'
    | 'Desain Metode & Analisis Data'
    | 'Kesimpulan';
  ringkasan_naskah: string;
  status_keselarasan:
    | 'Selaras'
    | 'Kurang Selaras'
    | 'Tidak Selaras'
    | 'Belum Ada (Proposal)';
  catatan: string;
}

export interface EvaluasiSubstansi {
  ringkasan_eksekutif: string;
  skor_naskah_diperoleh: number;
  skor_naskah_maksimal: number;
  skor_persentase: number;
  status_kelayakan:
    | 'Layak Lanjut / Memenuhi Syarat'
    | 'Perlu Revisi Minor'
    | 'Perlu Revisi Mayor'
    | 'Belum Memenuhi Syarat';
  rubrik_lampiran_22: RubricComponentItem[];
  matriks_benang_merah: BenangMerahItem[];
}

export interface SectionChecklistItem {
  section_name: string;
  status: 'Lengkap & Sesuai' | 'Perlu Perbaikan' | 'Tidak Ditemukan';
  note: string;
}

export interface FormatAuditSummary {
  paper_and_margins_status: 'Sesuai' | 'Tidak Sesuai' | 'Perlu Cek Manual';
  paper_and_margins_note: string;
  font_status: 'Sesuai' | 'Tidak Sesuai' | 'Perlu Cek Manual';
  font_note: string;
  spacing_and_indent_status: 'Sesuai' | 'Tidak Sesuai' | 'Perlu Cek Manual';
  spacing_and_indent_note: string;
  bullets_violation_count: number;
  page_count_note: string;
}

export interface ReviewResponse {
  detected_document_type: string;
  detected_research_type: string;
  student_name: string;
  student_nim: string;
  thesis_title: string;
  title_word_count: number;
  evaluasi_substansi: EvaluasiSubstansi;
  format_audit: FormatAuditSummary;
  section_checklist: SectionChecklistItem[];
  daftar_komentar: ReviewFinding[];
  model_used?: string;
  fallback_used?: boolean;
}

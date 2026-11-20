import { useCallback, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Download,
  FileText,
  Loader2,
  Settings,
  Upload,
} from 'lucide-react';
import { extractDocxData, injectCommentsIntoDocx } from './lib/docxProcessor';
import {
  getStoredCustomModelId,
  getUseCustomModelDefault,
  resolveEffectiveApiKey,
  runClientSideGeminiReview,
} from './lib/geminiReviewer';
import {
  buildParagraphPageMap,
  normalizePageReferences,
  resolveFindingPageNumber,
} from './lib/pageReferenceHelper';
import { generateSampleProposalDocx } from './lib/sampleDocx';
import { ApiKeyModal } from './components/ApiKeyModal';
import {
  GuidelinesDrawer,
  type GuidelinesDrawerMode,
} from './components/GuidelinesDrawer';
import { ReviewResultsView } from './components/ReviewResultsView';
import type {
  CuratedComment,
  DocumentType,
  ExtractedDocxData,
  GeminiModelMode,
  ResearchType,
  ReviewResponse,
} from './types/review';

const RESEARCH_OPTIONS: Array<{
  id: ResearchType;
  label: string;
  desc: string;
}> = [
  {
    id: 'auto',
    label: 'Deteksi Otomatis',
    desc: 'Sistem mengidentifikasi desain penelitian dari naskah.',
  },
  {
    id: 'case_study',
    label: 'Studi Kasus (Case Study)',
    desc: 'Bab II: Pertanyaan Penelitian · Bab IV: min. 3 kasus.',
  },
  {
    id: 'observasional_analitik',
    label: 'Observasional Analitik',
    desc: 'Bab II: Kerangka Teori & Hipotesis · Bab III: Tabel DO & 70/30.',
  },
  {
    id: 'eksperimental',
    label: 'Eksperimental',
    desc: 'Bab III: Bagan Desain, Kerangka Konsep, Variabel Kontrol.',
  },
  {
    id: 'rnd',
    label: 'Research & Development (R&D)',
    desc: 'Bab II: Kajian Empiris Novelty · Bab III: Roadmap & Uji Produk.',
  },
];

const MATRIX_DETAILS: Record<
  Exclude<ResearchType, 'auto'>,
  {
    title: string;
    bab2: string[];
    bab3: string[];
    bab4: string;
  }
> = {
  case_study: {
    title: 'Studi Kasus (Case Study)',
    bab2: ['A. Landasan Teori', 'B. Pertanyaan Penelitian'],
    bab3: [
      'A. Jenis, Desain, dan Pendekatan Penelitian (Kualitatif)',
      'B. Waktu dan Tempat Penelitian',
      'C. Subjek Penelitian / Kasus yang Diteliti',
      'D. Metode Pengumpulan Data',
      'E. Instrumen Penelitian',
      'F. Alur Penelitian',
      'G. Analisis Data',
      'H. Etika Penelitian',
    ],
    bab4: 'Minimal menyajikan 3 pasien/kasus relevan dengan identitas dirahasiakan.',
  },
  observasional_analitik: {
    title: 'Observasional Analitik',
    bab2: ['A. Landasan Teori', 'B. Kerangka Teori', 'C. Hipotesis'],
    bab3: [
      'A. Jenis, Desain (Cross-sectional / Case-control / Kohort)',
      'B. Waktu dan Tempat Penelitian',
      'C. Populasi dan Sampel (Proporsi 70% data lampau & 30% data baru)',
      'D. Variabel Penelitian (Independen, Dependen, Perancu)',
      'E. Definisi Operasional (Wajib bentuk tabel)',
      'F. Metode Pengumpulan Data',
      'G. Instrumen Penelitian',
      'H. Alur Penelitian',
      'I. Analisis Data',
      'J. Etika Penelitian',
    ],
    bab4: 'Menjawab rumusan masalah dan hipotesis dilengkapi tabel serta grafik.',
  },
  eksperimental: {
    title: 'Penelitian Eksperimental',
    bab2: ['A. Landasan Teori', 'B. Kerangka Teori', 'C. Hipotesis'],
    bab3: [
      'A. Jenis & Desain (Wajib dilengkapi gambar/bagan desain)',
      'B. Waktu dan Tempat Penelitian',
      'C. Populasi, Sampel / Fantom (Kriteria inklusi & eksklusi)',
      'D. Kerangka Konsep',
      'E. Variabel Penelitian (Independen, Dependen, Kontrol)',
      'F. Definisi Operasional',
      'G. Prosedur Penelitian',
      'H. Metode Pengumpulan Data',
      'I. Instrumen Penelitian',
      'J. Analisis Data',
      'K. Etika Penelitian',
    ],
    bab4: 'Menjawab rumusan masalah/hipotesis eksperimen dengan uji statistik.',
  },
  rnd: {
    title: 'Research & Development (R&D)',
    bab2: [
      'A. Kajian Teoritis',
      'B. Kajian Empiris (Naratif / Tabel Perbandingan Novelty)',
      'C. Kerangka Teori',
      'D. Kerangka Konseptual',
    ],
    bab3: [
      'A. Jenis, Desain (Borg & Gall / 4D / ADDIE) & Peta Jalan (Roadmap)',
      'B. Waktu dan Tempat Penelitian',
      'C. Subjek Penelitian',
      'D. Prosedur Penelitian',
      'E. Uji Coba Produk',
      'F. Uji Coba Lapangan (Jika ada)',
      'G. Metode Pengumpulan Data',
      'H. Instrumen Penelitian',
      'I. Analisis Data',
      'J. Etika Penelitian',
    ],
    bab4: 'Deskripsi rancangan/spesifikasi, hasil pengujian lab, dan keterbatasan.',
  },
};

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [documentType, setDocumentType] = useState<DocumentType>('proposal');
  const [researchType, setResearchType] = useState<ResearchType>('auto');
  const [customModelId, setCustomModelId] = useState<string>(() =>
    getStoredCustomModelId()
  );
  const [modelMode, setModelMode] = useState<GeminiModelMode>(() =>
    getUseCustomModelDefault() ? 'custom' : 'gemini-3.8-pro'
  );
  const [isDragging, setIsDragging] = useState(false);

  const [originalBuffer, setOriginalBuffer] = useState<ArrayBuffer | null>(null);
  const [extracted, setExtracted] = useState<ExtractedDocxData | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [isRetryingBusy, setIsRetryingBusy] = useState(false);
  const [processStage, setProcessStage] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [reviewResult, setReviewResult] = useState<ReviewResponse | null>(null);
  const [curatedComments, setCuratedComments] = useState<CuratedComment[]>([]);
  const [isExportingWord, setIsExportingWord] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<GuidelinesDrawerMode>('download');
  const [apiKeyModalOpen, setApiKeyModalOpen] = useState(false);
  const [apiKeySource, setApiKeySource] = useState<'localStorage' | 'env' | 'none'>(
    () => resolveEffectiveApiKey().source
  );
  const [matrixTab, setMatrixTab] =
    useState<Exclude<ResearchType, 'auto'>>('case_study');

  const handleSettingsSaved = (opts: {
    customModelId: string;
    useCustomAsDefault: boolean;
  }) => {
    setApiKeySource(resolveEffectiveApiKey().source);
    setCustomModelId(opts.customModelId);
    if (opts.useCustomAsDefault) {
      setModelMode('custom');
    } else if (modelMode === 'custom') {
      setModelMode('gemini-3.8-pro');
    }
  };

  const openPedomanModal = (mode: GuidelinesDrawerMode) => {
    setDrawerMode(mode);
    setDrawerOpen(true);
  };

  const handleFileLoad = useCallback(async (file: File) => {
    setErrorMsg(null);
    if (!file.name.toLowerCase().endsWith('.docx')) {
      setErrorMsg(
        'Format file tidak didukung. Unggah dokumen Microsoft Word berformat .docx.'
      );
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const data = await extractDocxData(buffer, file.name, file.size);
      setOriginalBuffer(buffer);
      setExtracted(data);
      setReviewResult(null);
      setCuratedComments([]);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal membaca struktur XML file .docx.';
      setErrorMsg(msg);
    }
  }, []);

  const handleLoadSample = async () => {
    setErrorMsg(null);
    try {
      const sampleFile = await generateSampleProposalDocx();
      await handleFileLoad(sampleFile);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal membuat contoh naskah uji.'
      );
    }
  };

  const handleStartReview = async () => {
    if (!extracted || !originalBuffer) return;

    const { apiKey } = resolveEffectiveApiKey();
    if (!apiKey) {
      setErrorMsg(
        'Gemini API Key belum diatur. Silakan masukkan API Key Anda pada dialog Pengaturan (ikon gerigi di sudut kanan atas) agar review berjalan langsung dari browser.'
      );
      setApiKeyModalOpen(true);
      return;
    }

    setErrorMsg(null);
    setIsProcessing(true);
    setIsRetryingBusy(false);
    setProcessStage(
      modelMode === 'gemini-3.8-pro'
        ? 'Mengirim naskah langsung dari browser ke Mode Mendalam (gemini-3.8-pro)...'
        : modelMode === 'gemini-3.8-flash'
        ? 'Mengirim naskah langsung dari browser ke Mode Cepat & Stabil (gemini-3.8-flash)...'
        : `Mengirim naskah langsung dari browser ke Custom Model (${customModelId})...`
    );

    try {
      const rawReview = await runClientSideGeminiReview({
        apiKey,
        fileName: extracted.fileName,
        documentType,
        researchType,
        modelPreference: modelMode,
        customModelId,
        formatMetadata: extracted.formatMetadata,
        paragraphs: extracted.paragraphs,
        onStatus: (status) => {
          setProcessStage(status.message);
          setIsRetryingBusy(status.isBusy);
        },
      });

      const pageMap = buildParagraphPageMap(extracted);

      const normalizedComments = [...(rawReview.daftar_komentar ?? [])]
        .map((c, idx) => {
          const pg = resolveFindingPageNumber(c, pageMap);
          return {
            ...c,
            id: c.id && c.id.trim() ? c.id : `K-${idx + 1}`,
            page_number: pg,
            isi_komentar: normalizePageReferences(c.isi_komentar, pageMap, pg),
            saran_perbaikan: normalizePageReferences(c.saran_perbaikan, pageMap, pg),
          };
        })
        .sort((a, b) => a.paragraph_index - b.paragraph_index);

      const normalizedReview: ReviewResponse = {
        ...rawReview,
        evaluasi_substansi: {
          ...rawReview.evaluasi_substansi,
          ringkasan_eksekutif: normalizePageReferences(
            rawReview.evaluasi_substansi.ringkasan_eksekutif,
            pageMap
          ),
          rubrik_lampiran_22: rawReview.evaluasi_substansi.rubrik_lampiran_22.map(
            (r) => ({
              ...r,
              analisis_kualitatif: normalizePageReferences(
                r.analisis_kualitatif,
                pageMap
              ),
            })
          ),
          matriks_benang_merah:
            rawReview.evaluasi_substansi.matriks_benang_merah.map((b) => ({
              ...b,
              ringkasan_naskah: normalizePageReferences(b.ringkasan_naskah, pageMap),
              catatan: normalizePageReferences(b.catatan, pageMap),
            })),
        },
        format_audit: {
          ...rawReview.format_audit,
          paper_and_margins_note: normalizePageReferences(
            rawReview.format_audit.paper_and_margins_note,
            pageMap
          ),
          font_note: normalizePageReferences(rawReview.format_audit.font_note, pageMap),
          spacing_and_indent_note: normalizePageReferences(
            rawReview.format_audit.spacing_and_indent_note,
            pageMap
          ),
          page_count_note: normalizePageReferences(
            rawReview.format_audit.page_count_note,
            pageMap
          ),
        },
        section_checklist: rawReview.section_checklist.map((sec) => ({
          ...sec,
          note: normalizePageReferences(sec.note, pageMap),
        })),
        daftar_komentar: normalizedComments,
      };

      setReviewResult(normalizedReview);
      setCuratedComments(
        normalizedComments.map((c) => ({
          ...c,
          active: true,
        }))
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Terjadi kegagalan saat menjalankan audit otomatis.';
      setErrorMsg(msg);
    } finally {
      setIsProcessing(false);
      setIsRetryingBusy(false);
      setProcessStage('');
    }
  };

  const handleToggleComment = (id: string) => {
    setCuratedComments((prev) =>
      prev.map((c) => (c.id === id ? { ...c, active: !c.active } : c))
    );
  };

  const handleToggleAllComments = (active: boolean) => {
    setCuratedComments((prev) => prev.map((c) => ({ ...c, active })));
  };

  const handleDeleteComment = (id: string) => {
    setCuratedComments((prev) => prev.filter((c) => c.id !== id));
  };

  const handleRestoreDeletedComments = () => {
    if (!reviewResult) return;
    setCuratedComments(
      reviewResult.daftar_komentar.map((c) => ({
        ...c,
        active: true,
      }))
    );
  };

  const handleEditComment = (
    id: string,
    patch: { isi_komentar?: string; saran_perbaikan?: string }
  ) => {
    setCuratedComments((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const handleExportSelectedWord = async () => {
    if (!originalBuffer || !extracted) return;
    setErrorMsg(null);
    setIsExportingWord(true);
    try {
      const selectedComments = curatedComments.filter((c) => c.active);
      const blob = await injectCommentsIntoDocx(originalBuffer, selectedComments);
      const url = URL.createObjectURL(blob);
      const baseName = extracted.fileName.replace(/\.docx$/i, '');
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseName}_REVIEWED.docx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal menyisipkan komentar terpilih ke dalam file .docx.'
      );
    } finally {
      setIsExportingWord(false);
    }
  };

  const handleReset = () => {
    setReviewResult(null);
    setCuratedComments([]);
    setExtracted(null);
    setOriginalBuffer(null);
    setErrorMsg(null);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F8] text-slate-900">
      {/* Top Bar Contract: 3 zones, gap-8, single-line controls */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <svg
              viewBox="0 0 28 28"
              className="h-7 w-7 shrink-0"
              aria-hidden="true"
            >
              <rect width="28" height="28" rx="6" fill="#0F766E" />
              <path
                d="M14 6v16M6 14h16"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle
                cx="14"
                cy="14"
                r="4.5"
                fill="#0F766E"
                stroke="#99F6E4"
                strokeWidth="1.75"
              />
            </svg>
            <span>SiReva Radiologi</span>
          </a>

          {/* Zone 2: Clean Single-line Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#unggah-naskah"
              className="hover:text-teal-700 transition-colors whitespace-nowrap shrink-0"
            >
              Unggah Dokumen
            </a>
            <a
              href="#sistematika-riset"
              className="hover:text-teal-700 transition-colors whitespace-nowrap shrink-0"
            >
              Sistematika Riset
            </a>
            <button
              type="button"
              onClick={() => openPedomanModal('summary')}
              className="hover:text-teal-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ringkasan Pedoman Skripsi 2026/2027
            </button>
          </nav>

          {/* Zone 3: Settings Gear + Primary Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setApiKeyModalOpen(true)}
              title="Pengaturan Gemini API Key"
              aria-label="Pengaturan Gemini API Key"
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                apiKeySource === 'none'
                  ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">
                {apiKeySource === 'none' ? 'Atur API Key' : 'API Key'}
              </span>
            </button>

            {reviewResult ? (
              <button
                type="button"
                onClick={handleExportSelectedWord}
                disabled={isExportingWord}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isExportingWord ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>
                  Download Word ({curatedComments.filter((c) => c.active).length})
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openPedomanModal('download')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookOpen className="h-4 w-4" />
                <span>Pedoman Skripsi 2026/2027</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
        {/* Institutional Header Kicker & Title */}
        <section id="unggah-naskah" className="space-y-2">
          <p className="text-xs sm:text-sm font-medium text-teal-800">
            Prodi Teknologi Radiologi Pencitraan Program Sarjana Terapan · Jurusan Teknik
            Radiodiagnostik dan Radioterapi · Poltekkes Kemenkes Semarang
          </p>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 max-w-3xl text-balance">
            Sistem Review Otomatis Proposal &amp; Skripsi
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-3xl leading-relaxed">
            Audit kelayakan tata tulis, kaidah SPOK pasif, sistematika per jenis penelitian,
            dan sitasi Harvard sesuai Buku Pedoman TA 2026/2027, disertai penyisipan{' '}
            <strong className="font-semibold text-slate-800">
              Microsoft Word Comments
            </strong>{' '}
            langsung pada dokumen asli mahasiswa.
          </p>
        </section>

        {errorMsg ? (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 text-sm text-red-800"
          >
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-2 min-w-0 flex-1">
              <p className="font-semibold">Proses Review Tidak Dapat Dilanjutkan</p>
              <p className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-red-900 bg-white/70 border border-red-200 rounded-lg p-3">
                {errorMsg}
              </p>
              {apiKeySource === 'none' ||
              errorMsg.toLowerCase().includes('api key') ||
              errorMsg.includes('403') ||
              errorMsg.includes('400') ? (
                <button
                  type="button"
                  onClick={() => setApiKeyModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-900 bg-white border border-red-300 rounded-lg hover:bg-red-100 transition-colors cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Buka Pengaturan Gemini API Key</span>
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Active Review Results OR Upload & Configuration Workspace */}
        {reviewResult && extracted ? (
          <ReviewResultsView
            extracted={extracted}
            review={reviewResult}
            curatedComments={curatedComments}
            onToggleComment={handleToggleComment}
            onToggleAllComments={handleToggleAllComments}
            onDeleteComment={handleDeleteComment}
            onRestoreDeletedComments={handleRestoreDeletedComments}
            onEditComment={handleEditComment}
            onExportWord={handleExportSelectedWord}
            isExportingWord={isExportingWord}
            onReset={handleReset}
          />
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Column: Clean Drag & Drop .docx Upload */}
            <div className="lg:col-span-7 flex flex-col">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleFileLoad(file);
                }}
                className={`flex-1 flex flex-col justify-between rounded-xl border-2 border-dashed p-6 sm:p-8 transition-colors bg-white ${
                  isDragging
                    ? 'border-teal-600 bg-teal-50/40'
                    : extracted
                    ? 'border-teal-600/60'
                    : 'border-slate-300 hover:border-teal-600/60'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileLoad(file);
                  }}
                />

                {!extracted ? (
                  <div className="my-auto py-8 flex flex-col items-center text-center space-y-4">
                    <div className="h-14 w-14 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">
                      <Upload className="h-6 w-6" />
                    </div>
                    <div className="space-y-1.5 max-w-md">
                      <h2 className="text-lg font-bold text-slate-900">
                        Unggah Naskah Microsoft Word (.docx)
                      </h2>
                      <p className="text-sm text-slate-600">
                        Seret dan lepaskan file <span className="font-mono">.docx</span> di
                        sini. Tata letak, tabel, gambar, dan halaman pengesahan asli tetap
                        terjaga utuh.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Pilih File .docx
                      </button>
                      <button
                        type="button"
                        onClick={handleLoadSample}
                        className="px-4 py-2.5 text-sm font-medium text-teal-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Muat Contoh Naskah Uji (.docx)
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col justify-between h-full space-y-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="h-11 w-11 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shrink-0">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-teal-700">
                            Dokumen Siap Diaudit
                          </p>
                          <h2 className="text-base font-bold text-slate-900 truncate">
                            {extracted.fileName}
                          </h2>
                          <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                            {formatFileSize(extracted.fileSizeBytes)} ·{' '}
                            {extracted.formatMetadata.nonEmptyParagraphs} paragraf aktif ·{' '}
                            {extracted.formatMetadata.totalWords.toLocaleString('id-ID')} kata
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isProcessing}
                        className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        Ganti File
                      </button>
                    </div>

                    {/* Extracted OOXML Snapshot */}
                    <div className="border-t border-slate-200 pt-5 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                      <div>
                        <p className="text-slate-500">Kertas Terdeteksi</p>
                        <p className="mt-1 font-semibold font-mono tabular-nums text-slate-900">
                          {extracted.formatMetadata.pageWidthMm ?? '?'} x{' '}
                          {extracted.formatMetadata.pageHeightMm ?? '?'} mm
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Margin (A-Ki-B-Ka)</p>
                        <p className="mt-1 font-semibold font-mono tabular-nums text-slate-900">
                          {extracted.formatMetadata.marginTopCm ?? '?'}-
                          {extracted.formatMetadata.marginLeftCm ?? '?'}-
                          {extracted.formatMetadata.marginBottomCm ?? '?'}-
                          {extracted.formatMetadata.marginRightCm ?? '?'} cm
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Estimasi Halaman</p>
                        <p className="mt-1 font-semibold font-mono tabular-nums text-slate-900">
                          {extracted.formatMetadata.estimatedPages} halaman
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Font Dominan</p>
                        <p className="mt-1 font-semibold text-slate-900 truncate">
                          {extracted.formatMetadata.dominantFonts.join(', ') || 'Default'}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Ukuran Isi</p>
                        <p className="mt-1 font-semibold font-mono tabular-nums text-slate-900">
                          {extracted.formatMetadata.dominantBodyFontSizesPt.join(', ') ||
                            '?'}{' '}
                          pt
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Paragraf Bullet</p>
                        <p
                          className={`mt-1 font-semibold font-mono tabular-nums ${
                            extracted.formatMetadata.bulletParagraphCount > 0
                              ? 'text-red-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {extracted.formatMetadata.bulletParagraphCount} terdeteksi
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Configuration & Run Audit */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-6">
                {/* 1. Jenis Dokumen */}
                <div className="space-y-2.5">
                  <label className="block text-sm font-bold text-slate-900">
                    1. Jenis Dokumen
                  </label>
                  <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setDocumentType('proposal')}
                      disabled={isProcessing}
                      className={`px-3 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                        documentType === 'proposal'
                          ? 'bg-white text-teal-800 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Proposal Skripsi
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocumentType('skripsi')}
                      disabled={isProcessing}
                      className={`px-3 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                        documentType === 'skripsi'
                          ? 'bg-white text-teal-800 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Skripsi Lengkap
                    </button>
                  </div>
                </div>

                {/* 2. Jenis Penelitian */}
                <div className="space-y-2.5">
                  <label className="block text-sm font-bold text-slate-900">
                    2. Jenis Penelitian
                  </label>
                  <div className="space-y-2">
                    {RESEARCH_OPTIONS.map((opt) => {
                      const active = researchType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setResearchType(opt.id)}
                          disabled={isProcessing}
                          className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors flex items-start justify-between gap-3 ${
                            active
                              ? 'border-teal-700 bg-teal-50/50'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-semibold ${
                                active ? 'text-teal-900' : 'text-slate-800'
                              }`}
                            >
                              {opt.label}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">{opt.desc}</p>
                          </div>
                          {active ? (
                            <Check className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Pilihan Model AI */}
                <div className="space-y-2">
                  <label
                    htmlFor="model-mode-select"
                    className="block text-sm font-bold text-slate-900"
                  >
                    3. Mode Analisis Model AI
                  </label>
                  <select
                    id="model-mode-select"
                    value={modelMode}
                    onChange={(e) => setModelMode(e.target.value as GeminiModelMode)}
                    disabled={isProcessing}
                    className="w-full px-3.5 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-2 focus:outline-teal-700 disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    <option value="gemini-3.8-pro">
                      Mode Mendalam (Gemini 3.8 Pro)
                    </option>
                    <option value="gemini-3.8-flash">
                      Mode Cepat &amp; Stabil (Gemini 3.8 Flash)
                    </option>
                    <option value="custom">
                      Custom Model ({customModelId})
                    </option>
                  </select>
                  <p className="text-xs text-slate-500">
                    Dilengkapi auto-retry (3×), fallback ke{' '}
                    <span className="font-mono">gemini-3.8-flash</span>, serta{' '}
                    <strong>Auto-Discovery</strong> model aktif jika terjadi error 404.
                  </p>
                </div>
              </div>

              <div className="pt-2 space-y-3">
                <button
                  type="button"
                  onClick={handleStartReview}
                  disabled={!extracted || isProcessing}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500 transition-colors cursor-pointer"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>
                        {isRetryingBusy
                          ? 'Menghubungkan Ulang...'
                          : 'Sedang Mengaudit Naskah...'}
                      </span>
                    </>
                  ) : (
                    <span>Mulai Review Otomatis</span>
                  )}
                </button>

                {isProcessing && processStage ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`rounded-lg px-3.5 py-2.5 text-xs font-medium flex items-start gap-2 border ${
                      isRetryingBusy
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : 'bg-teal-50/70 border-teal-200 text-teal-900'
                    }`}
                  >
                    <Loader2 className="h-4 w-4 animate-spin shrink-0 mt-0.5" />
                    <span>{processStage}</span>
                  </div>
                ) : (
                  <p className="text-xs text-center text-slate-500">
                    Hasil berupa evaluasi Lampiran 22, kurasi komentar &amp; file .docx
                    berbalon komentar Word.
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {/* 4 Pillars of Pedoman TA 2026/2027 */}
        <section id="ringkasan-pedoman" className="space-y-4 pt-2">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 className="text-lg font-bold text-slate-900">
              Ringkasan Pedoman Skripsi 2026/2027
            </h2>
            <button
              type="button"
              onClick={() => openPedomanModal('summary')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Baca Ringkasan Lengkap &amp; Rubrik Lampiran 22
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-5 space-y-1.5">
              <p className="text-xs font-mono font-semibold text-teal-700">01.</p>
              <h3 className="text-sm font-bold text-slate-900">
                Tata Tulis &amp; Format Fisik
              </h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Kertas A4 margin 4-4-3-3 cm, Times New Roman 12/14/11 pt, spasi 2 / 1,5 /
                1, indentasi 0,25 inci, larangan bullets, serta penempatan judul
                tabel/gambar.
              </p>
            </div>

            <div className="p-5 space-y-1.5">
              <p className="text-xs font-mono font-semibold text-teal-700">02.</p>
              <h3 className="text-sm font-bold text-slate-900">
                Kaidah Bahasa &amp; SPOK
              </h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Kalimat pasif baku tanpa kata ganti orang pertama/kedua, larangan awal
                konjungsi atau kata &ldquo;dimana&rdquo;/&ldquo;dari&rdquo;, cetak miring
                istilah radiologi asing.
              </p>
            </div>

            <div className="p-5 space-y-1.5">
              <p className="text-xs font-mono font-semibold text-teal-700">03.</p>
              <h3 className="text-sm font-bold text-slate-900">
                Sistematika &amp; Substansi
              </h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Judul ≤ 20 kata, Intisari/Abstract 3 paragraf (200–250 kata), research gap
                &amp; ≥ 3 keaslian penelitian, serta urutan subbab khusus 4 jenis riset.
              </p>
            </div>

            <div className="p-5 space-y-1.5">
              <p className="text-xs font-mono font-semibold text-teal-700">04.</p>
              <h3 className="text-sm font-bold text-slate-900">
                Sitasi Harvard &amp; Pustaka
              </h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Konsistensi gaya Harvard (Mendeley), wajib mencantumkan seluruh penulis di
                Daftar Pustaka tanpa &ldquo;dkk.&rdquo;, sumber ≤ 10 tahun &amp; jurnal
                Sinta.
              </p>
            </div>
          </div>
        </section>

        {/* Research Type Sub-chapter Matrix */}
        <section id="sistematika-riset" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-slate-900">
              Matriks Sistematika Bab II–IV per Jenis Penelitian
            </h2>

            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
              {(
                [
                  ['case_study', 'Case Study'],
                  ['observasional_analitik', 'Observasional Analitik'],
                  ['eksperimental', 'Eksperimental'],
                  ['rnd', 'R&D'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMatrixTab(id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    matrixTab === id
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-teal-700">
                BAB II Tinjauan Pustaka
              </p>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {MATRIX_DETAILS[matrixTab].bab2.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-teal-700">
                BAB III Metode Penelitian
              </p>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {MATRIX_DETAILS[matrixTab].bab3.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-teal-700">
                Ketentuan Khusus BAB IV &amp; V
              </p>
              <p className="text-sm text-slate-700 leading-relaxed">
                {MATRIX_DETAILS[matrixTab].bab4}
              </p>
              <p className="text-xs text-slate-500 pt-2">
                BAB V Kesimpulan dan Saran selalu ditulis terpisah tanpa memunculkan data
                baru.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            Program Studi Teknologi Radiologi Pencitraan Program Sarjana Terapan ·
            Poltekkes Kemenkes Semarang
          </p>
          <p>Acuan: Buku Pedoman Penulisan Skripsi TA 2026/2027</p>
        </div>
      </footer>

      <GuidelinesDrawer
        open={drawerOpen}
        mode={drawerMode}
        onChangeMode={setDrawerMode}
        onClose={() => setDrawerOpen(false)}
      />

      <ApiKeyModal
        open={apiKeyModalOpen}
        onClose={() => setApiKeyModalOpen(false)}
        onSettingsSaved={handleSettingsSaved}
      />
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  FileCheck2,
  FileDown,
  Loader2,
  MinusCircle,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  buildParagraphPageMap,
  normalizePageReferences,
  resolveFindingPageNumber,
} from '../lib/pageReferenceHelper';
import { exportReviewToPdf } from '../lib/pdfExporter';
import type {
  CuratedComment,
  ExtractedDocxData,
  FindingCategory,
  FindingPriority,
  ReviewResponse,
} from '../types/review';

interface ReviewResultsViewProps {
  extracted: ExtractedDocxData;
  review: ReviewResponse;
  curatedComments: CuratedComment[];
  onToggleComment: (id: string) => void;
  onToggleAllComments: (active: boolean) => void;
  onDeleteComment: (id: string) => void;
  onRestoreDeletedComments: () => void;
  onEditComment: (
    id: string,
    patch: { isi_komentar?: string; saran_perbaikan?: string }
  ) => void;
  onExportWord: () => void;
  isExportingWord: boolean;
  onReset: () => void;
}

const CATEGORIES: Array<'Semua' | FindingCategory> = [
  'Semua',
  'Format',
  'SPOK & Bahasa',
  'Koherensi Paragraf',
  'Substansi & Metodologi',
  'Sitasi',
];

const PRIORITIES: Array<'Semua' | FindingPriority> = [
  'Semua',
  'Kritis',
  'Mayor',
  'Minor',
];

function StatusText({ status }: { status: string }) {
  const lower = status.toLowerCase();
  if (lower.includes('belum ada')) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500">
        <MinusCircle className="h-4 w-4 shrink-0" />
        <span>{status}</span>
      </span>
    );
  }
  if (
    (lower.includes('sesuai') ||
      lower.includes('selaras') ||
      lower.includes('layak')) &&
    !lower.includes('tidak') &&
    !lower.includes('kurang')
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>{status}</span>
      </span>
    );
  }
  if (
    lower.includes('minor') ||
    lower.includes('kurang') ||
    lower.includes('perbaikan') ||
    lower.includes('manual')
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>{status}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700">
      <XCircle className="h-4 w-4 shrink-0" />
      <span>{status}</span>
    </span>
  );
}

export function ReviewResultsView({
  extracted,
  review,
  curatedComments,
  onToggleComment,
  onToggleAllComments,
  onDeleteComment,
  onRestoreDeletedComments,
  onEditComment,
  onExportWord,
  isExportingWord,
  onReset,
}: ReviewResultsViewProps) {
  const [activeTab, setActiveTab] = useState<'evaluasi' | 'komentar' | 'format'>(
    'evaluasi'
  );
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | FindingCategory>(
    'Semua'
  );
  const [priorityFilter, setPriorityFilter] = useState<'Semua' | FindingPriority>(
    'Semua'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const pageMap = useMemo(() => buildParagraphPageMap(extracted), [extracted]);
  const ev = review.evaluasi_substansi;
  const isProposalDoc = review.detected_document_type
    .toLowerCase()
    .includes('proposal');

  const activeComments = useMemo(
    () => curatedComments.filter((c) => c.active),
    [curatedComments]
  );

  const countsByPriority = useMemo(() => {
    let kritis = 0;
    let mayor = 0;
    let minor = 0;
    for (const c of activeComments) {
      if (c.tingkat_prioritas === 'Kritis') kritis++;
      else if (c.tingkat_prioritas === 'Mayor') mayor++;
      else minor++;
    }
    return { kritis, mayor, minor };
  }, [activeComments]);

  const countsByCategory = useMemo(() => {
    const map: Record<string, number> = {
      Semua: curatedComments.length,
      Format: 0,
      'SPOK & Bahasa': 0,
      'Koherensi Paragraf': 0,
      'Substansi & Metodologi': 0,
      Sitasi: 0,
    };
    for (const c of curatedComments) {
      map[c.kategori] = (map[c.kategori] ?? 0) + 1;
    }
    return map;
  }, [curatedComments]);

  // Strictly sequential from start to end of document
  const sequentialComments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...curatedComments]
      .sort((a, b) => a.paragraph_index - b.paragraph_index)
      .filter((c) => {
        if (categoryFilter !== 'Semua' && c.kategori !== categoryFilter) {
          return false;
        }
        if (priorityFilter !== 'Semua' && c.tingkat_prioritas !== priorityFilter) {
          return false;
        }
        if (q) {
          const hay = `${c.bab_bagian} ${c.exact_quote} ${c.isi_komentar} ${c.saran_perbaikan}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [curatedComments, categoryFilter, priorityFilter, searchQuery]);

  const scoreColor =
    ev.skor_persentase >= 80
      ? 'text-emerald-700'
      : ev.skor_persentase >= 60
      ? 'text-amber-700'
      : 'text-red-700';

  const { formatMetadata } = extracted;
  const hasDeletedComments = curatedComments.length < review.daftar_komentar.length;

  return (
    <div id="hasil-review" className="space-y-8">
      {/* Top Document Summary & Primary Export Actions */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500">
              <span>{review.detected_document_type}</span>
              <span aria-hidden="true">·</span>
              <span>{review.detected_research_type}</span>
              <span aria-hidden="true">·</span>
              <span>{extracted.fileName}</span>
              {review.model_used ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-teal-700 font-semibold">
                    {review.model_used === 'gemini-2.5-flash'
                      ? review.fallback_used
                        ? 'Gemini 2.5 Flash (Fallback Otomatis)'
                        : 'Gemini 2.5 Flash'
                      : 'Gemini 2.5 Pro'}
                  </span>
                </>
              ) : null}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight text-balance">
              {review.thesis_title || extracted.fileName}
            </h2>
            <p className="text-sm text-slate-600">
              Mahasiswa:{' '}
              <span className="font-semibold text-slate-900">{review.student_name}</span>
              {review.student_nim && review.student_nim !== '-' ? (
                <>
                  {' '}
                  <span aria-hidden="true">·</span> NIM{' '}
                  <span className="font-mono tabular-nums">{review.student_nim}</span>
                </>
              ) : null}{' '}
              <span aria-hidden="true">·</span> Panjang judul:{' '}
              <span className="font-mono tabular-nums">{review.title_word_count}</span> kata
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Review Lain</span>
            </button>
            <button
              type="button"
              onClick={() => exportReviewToPdf(extracted, review, curatedComments)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileDown className="h-4 w-4" />
              <span>Download Rekap (.pdf)</span>
            </button>
            <button
              type="button"
              onClick={onExportWord}
              disabled={isExportingWord}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
            >
              {isExportingWord ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>
                Download Word (.docx) dengan Komentar Terpilih ({activeComments.length})
              </span>
            </button>
          </div>
        </div>

        {/* Executive Summary */}
        <div className="mt-6 pt-6 border-t border-slate-200">
          <p className="text-sm leading-relaxed text-slate-700">
            <span className="font-semibold text-slate-900">Catatan Dewan Penguji: </span>
            {normalizePageReferences(ev.ringkasan_eksekutif, pageMap)}
          </p>
        </div>

        {/* 4-Column KPI Row */}
        <div className="mt-6 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Simulasi Skor Naskah (Lampiran 22)
            </p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className={`text-3xl font-bold font-mono tabular-nums ${scoreColor}`}>
                {ev.skor_naskah_diperoleh}
              </span>
              <span className="text-sm font-mono tabular-nums text-slate-400">
                / {ev.skor_naskah_maksimal} ({ev.skor_persentase}%)
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {isProposalDoc
                ? 'Bobot Proposal: maks 35% naskah (Tata Tulis, Awal, Metode)'
                : 'Bobot Skripsi Lengkap: maks 60% naskah'}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Status Kelayakan</p>
            <div className="mt-2">
              <StatusText status={ev.status_kelayakan} />
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Evaluasi substansi, SPOK &amp; tata tulis
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">
              Komentar Aktif untuk Word
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono tabular-nums text-slate-900">
                {activeComments.length}
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                / {curatedComments.length} catatan
              </span>
            </div>
            <p className="mt-1 text-xs font-mono tabular-nums text-slate-500">
              Kritis: {countsByPriority.kritis} · Mayor: {countsByPriority.mayor} · Minor:{' '}
              {countsByPriority.minor}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Profil Fisik Dokumen</p>
            <p className="mt-1.5 text-sm font-semibold text-slate-900 font-mono tabular-nums">
              {formatMetadata.estimatedPages} hal ·{' '}
              {formatMetadata.totalWords.toLocaleString('id-ID')} kata
            </p>
            <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              Margin {formatMetadata.marginTopCm ?? '?'}-
              {formatMetadata.marginLeftCm ?? '?'}-{formatMetadata.marginBottomCm ?? '?'}-
              {formatMetadata.marginRightCm ?? '?'} cm ·{' '}
              {formatMetadata.bulletParagraphCount} bullet
            </p>
          </div>
        </div>
      </section>

      {/* Structured Panel Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setActiveTab('evaluasi')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'evaluasi'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Evaluasi Substansi &amp; Lampiran 22
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('komentar')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'komentar'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daftar Komentar Interaktif ({activeComments.length}/{curatedComments.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('format')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'format'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Audit Format &amp; Sistematika ({review.section_checklist.length})
          </button>
        </div>

        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800">
          <FileCheck2 className="h-4 w-4 shrink-0" />
          <span>
            {activeComments.length} komentar terpilih siap disisipkan ke .docx saat
            unduh
          </span>
        </p>
      </div>

      {/* PANEL 1: Evaluasi Substansi, Rubrik Lampiran 22 & Matriks Benang Merah */}
      {activeTab === 'evaluasi' ? (
        <section className="space-y-6">
          {/* Simulasi Bobot Penilaian Lampiran 22 */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Simulasi Bobot Penilaian Naskah (Acuan Lampiran 22 Pedoman)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Penilaian komponen naskah tertulis sebelum poin presentasi dan tanya
                  jawab ujian.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('komentar')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Kurasi Komentar Word ({activeComments.length})</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/70 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-6 py-3">Komponen Penilaian</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">Bobot</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">
                      Skor Estimasi
                    </th>
                    <th className="px-6 py-3">Analisis Kualitatif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {ev.rubrik_lampiran_22.map((row, idx) => {
                    const isNaProposal =
                      isProposalDoc && row.berlaku_untuk === 'Khusus Skripsi';
                    return (
                      <tr key={`${row.komponen}-${idx}`}>
                        <td className="px-6 py-4 align-top">
                          <p className="font-semibold text-slate-900">{row.komponen}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {row.berlaku_untuk === 'Khusus Skripsi'
                              ? 'Khusus Naskah Skripsi'
                              : 'Proposal & Skripsi'}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-center font-mono tabular-nums font-semibold text-slate-700 align-top">
                          {row.bobot_persen}%
                        </td>
                        <td className="px-4 py-4 text-center font-mono tabular-nums font-bold align-top whitespace-nowrap">
                          {isNaProposal ? (
                            <span className="text-xs font-medium text-slate-400">
                              N/A (Proposal)
                            </span>
                          ) : (
                            <span className="text-teal-800">
                              {row.skor_estimasi} / {row.skor_maks}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-slate-700 leading-relaxed align-top">
                          {normalizePageReferences(row.analisis_kualitatif, pageMap)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-slate-50 border-t border-slate-200">
                  <tr>
                    <td className="px-6 py-3.5 font-bold text-slate-900">
                      Total Skor Naskah Tertulis
                    </td>
                    <td className="px-4 py-3.5 text-center font-mono tabular-nums font-bold text-slate-900">
                      {ev.skor_naskah_maksimal}%
                    </td>
                    <td className="px-4 py-3.5 text-center font-mono tabular-nums font-bold text-teal-800">
                      {ev.skor_naskah_diperoleh} / {ev.skor_naskah_maksimal} (
                      {ev.skor_persentase}%)
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-600">
                      Status: <span className="font-semibold">{ev.status_kelayakan}</span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Matriks Keselarasan (Benang Merah Penelitian) */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                Matriks Keselarasan (Benang Merah Penelitian)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Konsistensi alur logika: Judul ↔ Latar Belakang (Research Gap) ↔ Rumusan
                Masalah ↔ Tujuan ↔ Desain Metode &amp; Analisis Data ↔ Kesimpulan.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/70 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-6 py-3 w-52">Komponen Benang Merah</th>
                    <th className="px-6 py-3">Ringkasan dari Naskah</th>
                    <th className="px-4 py-3 whitespace-nowrap">Keselarasan</th>
                    <th className="px-6 py-3">Catatan Evaluasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {ev.matriks_benang_merah.map((item, idx) => (
                    <tr key={`${item.elemen}-${idx}`}>
                      <td className="px-6 py-4 font-semibold text-slate-900 align-top">
                        {item.elemen}
                      </td>
                      <td className="px-6 py-4 text-slate-700 leading-relaxed align-top">
                        {normalizePageReferences(item.ringkasan_naskah, pageMap)}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap align-top">
                        <StatusText status={item.status_keselarasan} />
                      </td>
                      <td className="px-6 py-4 text-slate-700 leading-relaxed align-top">
                        {normalizePageReferences(item.catatan, pageMap)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : null}

      {/* PANEL 2: Daftar Komentar Interaktif (Kurasi Dosen) */}
      {activeTab === 'komentar' ? (
        <section className="space-y-5">
          {/* Interactive Filter, Search & Lecturer Control Toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      categoryFilter === cat
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat} ({countsByCategory[cat] ?? 0})
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="Filter prioritas komentar"
                  value={priorityFilter}
                  onChange={(e) =>
                    setPriorityFilter(e.target.value as 'Semua' | FindingPriority)
                  }
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-2 focus:outline-teal-700"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p === 'Semua' ? 'Semua Prioritas' : `Prioritas ${p}`}
                    </option>
                  ))}
                </select>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari kutipan atau catatan..."
                    className="pl-9 pr-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg w-56 sm:w-64 focus:outline-2 focus:outline-teal-700"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600">
                <span className="font-mono tabular-nums font-bold text-teal-800">
                  {activeComments.length} dari {curatedComments.length}
                </span>{' '}
                komentar aktif akan disematkan ke file Word (diurutkan berurutan dari awal
                hingga akhir naskah).
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleAllComments(true)}
                  className="px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors cursor-pointer"
                >
                  Centang Semua
                </button>
                <button
                  type="button"
                  onClick={() => onToggleAllComments(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Kosongkan Centang
                </button>
                {hasDeletedComments ? (
                  <button
                    type="button"
                    onClick={onRestoreDeletedComments}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Pulihkan Terhapus
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          {/* Sequential Comment Cards */}
          {sequentialComments.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700">
                Tidak ada komentar yang cocok dengan filter atau semua komentar telah
                dihapus.
              </p>
              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('Semua');
                    setPriorityFilter('Semua');
                    setSearchQuery('');
                  }}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800 underline cursor-pointer"
                >
                  Reset filter
                </button>
                {hasDeletedComments ? (
                  <button
                    type="button"
                    onClick={onRestoreDeletedComments}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-800 underline cursor-pointer"
                  >
                    Pulihkan komentar awal
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {sequentialComments.map((item, idx) => {
                const pageNum = resolveFindingPageNumber(item, pageMap);
                const isEditing = editingId === item.id;
                const priorityTextClass =
                  item.tingkat_prioritas === 'Kritis'
                    ? 'text-red-700'
                    : item.tingkat_prioritas === 'Mayor'
                    ? 'text-amber-700'
                    : 'text-slate-600';

                return (
                  <article
                    key={item.id}
                    className={`p-5 sm:p-6 space-y-3 transition-colors ${
                      item.active ? 'bg-white' : 'bg-slate-50/70 opacity-70'
                    }`}
                  >
                    {/* Card Header: Checkbox, Sequential Metadata, Edit & Delete */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <label className="flex items-start gap-3 cursor-pointer min-w-0">
                        <input
                          type="checkbox"
                          checked={item.active}
                          onChange={() => onToggleComment(item.id)}
                          aria-label={`Sematkan komentar #${idx + 1} ke file Word`}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700 cursor-pointer shrink-0"
                        />
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                          <span className="font-mono tabular-nums font-bold text-slate-900">
                            #{idx + 1}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-semibold text-slate-900">
                            {item.bab_bagian}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-slate-700">
                            Hal. {pageNum}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-semibold text-teal-800">
                            {item.kategori}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className={`font-semibold ${priorityTextClass}`}>
                            Prioritas {item.tingkat_prioritas}
                          </span>
                          {!item.active ? (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="font-medium text-slate-500">
                                Tidak diekspor
                              </span>
                            </>
                          ) : null}
                        </div>
                      </label>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingId(isEditing ? null : item.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          {isEditing ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-teal-700" />
                              <span>Selesai Edit</span>
                            </>
                          ) : (
                            <>
                              <Pencil className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteComment(item.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-red-700 bg-white border border-slate-300 rounded-md hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer"
                          aria-label={`Hapus komentar #${idx + 1}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>

                    {item.exact_quote ? (
                      <blockquote className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 italic">
                        &ldquo;{item.exact_quote}&rdquo;
                      </blockquote>
                    ) : null}

                    {isEditing ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                        <div className="space-y-1.5">
                          <label
                            htmlFor={`edit-note-${item.id}`}
                            className="block text-xs font-semibold text-slate-600"
                          >
                            Catatan Review (akan tampil di balon komentar Word)
                          </label>
                          <textarea
                            id={`edit-note-${item.id}`}
                            rows={3}
                            value={item.isi_komentar}
                            onChange={(e) =>
                              onEditComment(item.id, { isi_komentar: e.target.value })
                            }
                            className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-2 focus:outline-teal-700"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label
                            htmlFor={`edit-fix-${item.id}`}
                            className="block text-xs font-semibold text-teal-700"
                          >
                            Saran Perbaikan
                          </label>
                          <textarea
                            id={`edit-fix-${item.id}`}
                            rows={3}
                            value={item.saran_perbaikan}
                            onChange={(e) =>
                              onEditComment(item.id, {
                                saran_perbaikan: e.target.value,
                              })
                            }
                            className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-2 focus:outline-teal-700"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 text-sm leading-relaxed">
                        <div>
                          <p className="text-xs font-semibold text-slate-500 mb-1">
                            Catatan Review
                          </p>
                          <p className="text-slate-800">
                            {normalizePageReferences(item.isi_komentar, pageMap, pageNum)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-teal-700 mb-1">
                            Saran Perbaikan
                          </p>
                          <p className="text-slate-800">
                            {normalizePageReferences(
                              item.saran_perbaikan,
                              pageMap,
                              pageNum
                            )}
                          </p>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* PANEL 3: Audit Format Fisik & Kelengkapan Sistematika */}
      {activeTab === 'format' ? (
        <section className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900">
                Audit Tata Tulis &amp; Format Fisik (OOXML)
              </h3>
              <button
                type="button"
                onClick={() => exportReviewToPdf(extracted, review, curatedComments)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>Unduh Rekap PDF</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/70 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-6 py-3">Parameter Format</th>
                    <th className="px-6 py-3">Standar Pedoman TA 2026/2027</th>
                    <th className="px-6 py-3">Hasil Deteksi Naskah</th>
                    <th className="px-6 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      Kertas &amp; Margin
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      A4 (215x297 mm) · Atas 4, Kiri 4, Bawah 3, Kanan 3 cm
                    </td>
                    <td className="px-6 py-4 text-slate-800">
                      <span className="font-mono tabular-nums block">
                        {formatMetadata.pageWidthMm ?? '?'} x{' '}
                        {formatMetadata.pageHeightMm ?? '?'} mm ·{' '}
                        {formatMetadata.marginTopCm ?? '?'}-
                        {formatMetadata.marginLeftCm ?? '?'}-
                        {formatMetadata.marginBottomCm ?? '?'}-
                        {formatMetadata.marginRightCm ?? '?'} cm
                      </span>
                      <span className="text-xs text-slate-500">
                        {normalizePageReferences(
                          review.format_audit.paper_and_margins_note,
                          pageMap
                        )}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <StatusText status={review.format_audit.paper_and_margins_status} />
                    </td>
                  </tr>

                  <tr>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      Jenis &amp; Ukuran Huruf
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      Times New Roman · 12 pt isi, 14 pt judul, 11 pt tabel/gambar
                    </td>
                    <td className="px-6 py-4 text-slate-800">
                      <span className="font-mono tabular-nums block">
                        {formatMetadata.dominantFonts.join(', ') || 'Default'} ·{' '}
                        {formatMetadata.dominantBodyFontSizesPt.join(', ') || '?'} pt
                      </span>
                      <span className="text-xs text-slate-500">
                        {normalizePageReferences(review.format_audit.font_note, pageMap)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <StatusText status={review.format_audit.font_status} />
                    </td>
                  </tr>

                  <tr>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      Spasi &amp; Indentasi Alinea
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      2 spasi isi utama · 1,5/1 spasi bagian awal · 0,25 in alinea ·
                      justify
                    </td>
                    <td className="px-6 py-4 text-slate-700 text-xs">
                      {normalizePageReferences(
                        review.format_audit.spacing_and_indent_note,
                        pageMap
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <StatusText
                        status={review.format_audit.spacing_and_indent_status}
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      Larangan Tanda Bullets
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      0 paragraf bullet (wajib angka/huruf bertingkat)
                    </td>
                    <td className="px-6 py-4 font-mono tabular-nums text-slate-800">
                      {formatMetadata.bulletParagraphCount} paragraf terdeteksi memakai
                      bullet
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <StatusText
                        status={
                          formatMetadata.bulletParagraphCount === 0
                            ? 'Sesuai'
                            : 'Tidak Sesuai'
                        }
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      Volume Halaman
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      Minimal 30 halaman isi utama (untuk Skripsi Lengkap)
                    </td>
                    <td className="px-6 py-4 text-slate-800">
                      <span className="font-mono tabular-nums block">
                        Estimasi {formatMetadata.estimatedPages} halaman (
                        {formatMetadata.totalWords} kata)
                      </span>
                      <span className="text-xs text-slate-500">
                        {normalizePageReferences(
                          review.format_audit.page_count_note,
                          pageMap
                        )}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                        <AlertCircle className="h-4 w-4 text-slate-400" />
                        <span>Tercatat</span>
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                Kelengkapan Sistematika Bab &amp; Subbab
              </h3>
            </div>
            <div className="divide-y divide-slate-200">
              {review.section_checklist.map((sec, i) => (
                <div
                  key={`${sec.section_name}-${i}`}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {sec.section_name}
                    </p>
                    <p className="text-xs text-slate-600">
                      {normalizePageReferences(sec.note, pageMap)}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <StatusText status={sec.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}

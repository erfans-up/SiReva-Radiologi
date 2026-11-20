import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  CuratedComment,
  ExtractedDocxData,
  ReviewResponse,
} from '../types/review';
import {
  buildParagraphPageMap,
  normalizePageReferences,
  resolveFindingPageNumber,
} from './pageReferenceHelper';

function toPdfSafeText(input: string): string {
  return (input || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2194/g, '<->')
    .replace(/\u2022/g, '-')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function exportReviewToPdf(
  extracted: ExtractedDocxData,
  review: ReviewResponse,
  curatedComments: CuratedComment[]
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageMap = buildParagraphPageMap(extracted);
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2;
  const activeComments = curatedComments.filter((c) => c.active);

  // Header Banner
  doc.setFillColor(15, 118, 110);
  doc.rect(0, 0, pageWidth, 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('POLTEKKES KEMENKES SEMARANG', marginX, 9.5);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    'Program Studi Teknologi Radiologi Pencitraan Program Sarjana Terapan',
    marginX,
    14.5
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(
    'REKAPITULASI AUDIT, RUBRIK LAMPIRAN 22 & MATRIKS PERBAIKAN (TA 2026/2027)',
    marginX,
    21
  );

  // Document Metadata Block
  let y = 34;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  const titleLines = doc.splitTextToSize(
    toPdfSafeText(review.thesis_title || extracted.fileName),
    contentWidth
  );
  doc.text(titleLines, marginX, y);
  y += titleLines.length * 5.2 + 2;

  const { evaluasi_substansi: ev } = review;

  const metaRows = [
    [
      'Nama Mahasiswa / NIM',
      `${toPdfSafeText(review.student_name)} / ${toPdfSafeText(review.student_nim || '-')}`,
    ],
    ['Nama File Naskah', toPdfSafeText(extracted.fileName)],
    [
      'Jenis Dokumen & Riset',
      `${toPdfSafeText(review.detected_document_type)} - ${toPdfSafeText(review.detected_research_type)}`,
    ],
    [
      'Simulasi Skor Naskah',
      `${ev.skor_naskah_diperoleh} / ${ev.skor_naskah_maksimal} (${ev.skor_persentase}% - ${toPdfSafeText(ev.status_kelayakan)})`,
    ],
    [
      'Komentar Aktif Terpilih',
      `${activeComments.length} dari ${curatedComments.length} komentar - Estimasi ${extracted.formatMetadata.estimatedPages} halaman`,
    ],
    [
      'Tanggal Cetak Rekap',
      new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
    ],
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { cellWidth: 46, fontStyle: 'bold', fillColor: [248, 250, 252] },
      1: { cellWidth: contentWidth - 46 },
    },
    body: metaRows,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = ((doc as any).lastAutoTable?.finalY ?? y + 30) + 6;

  // Catatan Dewan Penguji
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 118, 110);
  doc.text('Catatan Umum Dewan Penguji', marginX, y);
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(30, 41, 59);
  const execText = toPdfSafeText(
    normalizePageReferences(ev.ringkasan_eksekutif, pageMap)
  );
  const execLines = doc.splitTextToSize(execText, contentWidth);
  doc.text(execLines, marginX, y);
  y += execLines.length * 4.4 + 6;

  // Bagian A: Simulasi Bobot Penilaian Lampiran 22
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('A. Simulasi Bobot Penilaian Naskah (Acuan Lampiran 22 Pedoman)', marginX, y);
  y += 3;

  const rubricBody = ev.rubrik_lampiran_22.map((r) => [
    toPdfSafeText(r.komponen),
    `${r.bobot_persen}%`,
    r.berlaku_untuk === 'Khusus Skripsi' &&
    review.detected_document_type.toLowerCase().includes('proposal')
      ? 'N/A (Proposal)'
      : `${r.skor_estimasi} / ${r.skor_maks}`,
    toPdfSafeText(normalizePageReferences(r.analisis_kualitatif, pageMap)),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Komponen Penilaian', 'Bobot', 'Skor Estimasi', 'Analisis Kualitatif']],
    body: rubricBody,
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 42, fontStyle: 'bold' },
      1: { cellWidth: 16, halign: 'center' },
      2: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: contentWidth - 84 },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = ((doc as any).lastAutoTable?.finalY ?? y + 40) + 7;

  // Bagian B: Matriks Keselarasan (Benang Merah Penelitian)
  if (y > 240) {
    doc.addPage();
    y = 18;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('B. Matriks Keselarasan (Benang Merah Penelitian)', marginX, y);
  y += 3;

  const benangBody = ev.matriks_benang_merah.map((b) => [
    toPdfSafeText(b.elemen),
    toPdfSafeText(normalizePageReferences(b.ringkasan_naskah, pageMap)),
    toPdfSafeText(b.status_keselarasan),
    toPdfSafeText(normalizePageReferences(b.catatan, pageMap)),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Komponen', 'Ringkasan Naskah', 'Status', 'Catatan Keselarasan']],
    body: benangBody,
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 34, fontStyle: 'bold' },
      1: { cellWidth: 58 },
      2: { cellWidth: 26, fontStyle: 'bold' },
      3: { cellWidth: contentWidth - 118 },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = ((doc as any).lastAutoTable?.finalY ?? y + 40) + 7;

  // Bagian C: Audit Format Fisik & Kelengkapan Sistematika
  if (y > 240) {
    doc.addPage();
    y = 18;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('C. Audit Tata Tulis, Format Fisik & Kelengkapan Sistematika', marginX, y);
  y += 3;

  const fm = extracted.formatMetadata;
  const formatBody = [
    [
      'Kertas & Margin',
      'A4 (215x297 mm) | 4-4-3-3 cm',
      `${fm.pageWidthMm ?? '?'}x${fm.pageHeightMm ?? '?'} mm | ${fm.marginTopCm ?? '?'}-${fm.marginLeftCm ?? '?'}-${fm.marginBottomCm ?? '?'}-${fm.marginRightCm ?? '?'} cm. ${toPdfSafeText(normalizePageReferences(review.format_audit.paper_and_margins_note, pageMap))}`,
      review.format_audit.paper_and_margins_status,
    ],
    [
      'Jenis & Ukuran Font',
      'Times New Roman (12/14/11 pt)',
      `${fm.dominantFonts.join(', ') || 'Default'} (${fm.dominantBodyFontSizesPt.join(', ') || '?'} pt). ${toPdfSafeText(normalizePageReferences(review.format_audit.font_note, pageMap))}`,
      review.format_audit.font_status,
    ],
    [
      'Spasi & Indentasi',
      '2 / 1,5 / 1 spasi, indent 0,25 in',
      toPdfSafeText(normalizePageReferences(review.format_audit.spacing_and_indent_note, pageMap)),
      review.format_audit.spacing_and_indent_status,
    ],
    [
      'Larangan Bullets',
      '0 paragraf bullet',
      `${fm.bulletParagraphCount} paragraf terdeteksi memakai tanda bullet`,
      fm.bulletParagraphCount === 0 ? 'Sesuai' : 'Tidak Sesuai',
    ],
    [
      'Volume Halaman',
      'Min. 30 hal. isi utama (Skripsi)',
      `Estimasi ${fm.estimatedPages} hal. (${fm.totalWords} kata). ${toPdfSafeText(normalizePageReferences(review.format_audit.page_count_note, pageMap))}`,
      'Tercatat',
    ],
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Parameter', 'Standar Pedoman', 'Hasil Deteksi', 'Status']],
    body: formatBody,
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 28, fontStyle: 'bold' },
      1: { cellWidth: 42 },
      2: { cellWidth: contentWidth - 94 },
      3: { cellWidth: 24, fontStyle: 'bold' },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = ((doc as any).lastAutoTable?.finalY ?? y + 40) + 7;

  // Bagian D: Daftar Komentar Kurasi Dosen
  if (y > 240) {
    doc.addPage();
    y = 18;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `D. Daftar Komentar Revisi Terpilih (${activeComments.length} Catatan Aktif)`,
    marginX,
    y
  );
  y += 3;

  const sortedComments = [...activeComments].sort(
    (a, b) => a.paragraph_index - b.paragraph_index
  );

  const findingsBody = sortedComments.map((f, idx) => {
    const pg = resolveFindingPageNumber(f, pageMap);
    const errText = toPdfSafeText(
      normalizePageReferences(f.isi_komentar, pageMap, pg)
    );
    const fixText = toPdfSafeText(
      normalizePageReferences(f.saran_perbaikan, pageMap, pg)
    );
    const quoteText = f.exact_quote ? `"${toPdfSafeText(f.exact_quote)}"` : '-';

    return [
      String(idx + 1),
      `Hal. ${pg}`,
      `${toPdfSafeText(f.bab_bagian)}\n[${f.kategori} - ${f.tingkat_prioritas}]`,
      quoteText,
      `Catatan: ${errText}\n\nSaran Perbaikan: ${fixText}`,
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [
      ['No', 'Hal.', 'Bab & Kategori', 'Kutipan Teks Asli', 'Catatan Review & Saran Perbaikan'],
    ],
    body: findingsBody,
    styles: {
      font: 'helvetica',
      fontSize: 7.8,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      valign: 'top',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 34 },
      3: { cellWidth: 43, fontStyle: 'italic' },
      4: { cellWidth: contentWidth - 100 },
    },
  });

  // Footer page numbering on all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'SiReva Radiologi · Prodi Teknologi Radiologi Pencitraan Poltekkes Kemenkes Semarang (TA 2026/2027)',
      marginX,
      290
    );
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - marginX, 290, {
      align: 'right',
    });
  }

  const baseName = extracted.fileName.replace(/\.docx$/i, '');
  doc.save(`${baseName}_Rekap_Revisi.pdf`);
}

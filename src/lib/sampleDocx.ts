import JSZip from 'jszip';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function makeParagraph(
  text: string,
  opts?: {
    bold?: boolean;
    center?: boolean;
    sizePt?: number;
    font?: string;
    lineMult?: number;
    indentIn?: number;
    bullet?: boolean;
  }
): string {
  const szHalf = (opts?.sizePt ?? 12) * 2;
  const font = opts?.font ?? 'Times New Roman';
  const line = Math.round((opts?.lineMult ?? 2) * 240);
  const jc = opts?.center ? 'center' : 'both';
  const ind = opts?.indentIn ? `<w:ind w:firstLine="${Math.round(opts.indentIn * 1440)}"/>` : '';
  const numPr = opts?.bullet ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' : '';
  const bTag = opts?.bold ? '<w:b/>' : '';

  return `<w:p>
    <w:pPr>
      ${numPr}
      <w:spacing w:before="0" w:after="0" w:line="${line}" w:lineRule="auto"/>
      ${ind}
      <w:jc w:val="${jc}"/>
    </w:pPr>
    <w:r>
      <w:rPr>
        <w:rFonts w:ascii="${font}" w:hAnsi="${font}"/>
        ${bTag}
        <w:sz w:val="${szHalf}"/>
      </w:rPr>
      <w:t xml:space="preserve">${escapeXml(text)}</w:t>
    </w:r>
  </w:p>`;
}

export async function generateSampleProposalDocx(): Promise<File> {
  const zip = new JSZip();

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>
</Relationships>`;

  const numbering = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:abstractNum w:abstractNumId="0">
    <w:lvl w:ilvl="0">
      <w:start w:val="1"/>
      <w:numFmt w:val="bullet"/>
      <w:lvlText w:val="•"/>
      <w:lvlJc w:val="left"/>
    </w:lvl>
  </w:abstractNum>
  <w:num w:numId="1">
    <w:abstractNumId w:val="0"/>
  </w:num>
</w:numbering>`;

  const bodyParagraphs = [
    makeParagraph(
      'ANALISIS PENGARUH VARIASI SLICE THICKNESS DAN PITCH FACTOR TERHADAP NOISE DAN KUALITAS INFORMASI CITRA PADA PEMERIKSAAN CT SCAN THORAX KLINIS NODUL PARU DI INSTALASI RADIOLOGI RSUD DR MOEWARDI',
      { bold: true, center: true, sizePt: 14, lineMult: 1 }
    ),
    makeParagraph('PROPOSAL SKRIPSI', { bold: true, center: true, sizePt: 12, lineMult: 1 }),
    makeParagraph('Disusun oleh: Aditya Pratama | NIM. P1337430223045', {
      center: true,
      sizePt: 12,
      lineMult: 1,
    }),
    makeParagraph('KATA PENGANTAR', { bold: true, center: true, sizePt: 12, lineMult: 1.5 }),
    makeParagraph(
      'Puji syukur saya panjatkan ke hadirat Tuhan Yang Maha Esa sehingga saya dapat menyelesaikan penyusunan proposal skripsi ini tepat pada waktunya.',
      { sizePt: 12, lineMult: 1.5, indentIn: 0.25 }
    ),
    makeParagraph('BAB I PENDAHULUAN', { bold: true, center: true, sizePt: 12, lineMult: 2 }),
    makeParagraph('A. Latar Belakang', { bold: true, sizePt: 12, lineMult: 2 }),
    makeParagraph(
      'Pada pemeriksaan CT scan thorax klinis nodul paru sering ditemukan perbedaan kualitas citra yang dipengaruhi oleh parameter scanning seperti slice thickness dan pitch factor. Dimana parameter tersebut menentukan besarnya nilai noise pada citra rekonstruksi. Sehingga kami tertarik untuk meneliti pengaruh kedua parameter tersebut.',
      { sizePt: 12, lineMult: 2, indentIn: 0.25 }
    ),
    makeParagraph(
      '3 pasien dengan klinis nodul paru umumnya memerlukan evaluasi detail agar lesi kecil tetap tervisualisasi dengan baik (Seeram, 2016). Adapun beberapa faktor yang mempengaruhi kualitas citra meliputi:',
      { sizePt: 12, lineMult: 2, indentIn: 0.25 }
    ),
    makeParagraph('Pengaturan kV dan mAs pada protokol thorax', {
      sizePt: 12,
      lineMult: 2,
      bullet: true,
    }),
    makeParagraph('Pemilihan slice thickness dan pitch factor', {
      sizePt: 12,
      lineMult: 2,
      bullet: true,
    }),
    makeParagraph('B. Rumusan Masalah', { bold: true, sizePt: 12, lineMult: 2 }),
    makeParagraph(
      'Untuk mengetahui apakah terdapat pengaruh variasi slice thickness dan pitch factor terhadap noise dan informasi citra CT scan thorax klinis nodul paru.',
      { sizePt: 12, lineMult: 2, indentIn: 0.25 }
    ),
    makeParagraph('C. Tujuan Penelitian', { bold: true, sizePt: 12, lineMult: 2 }),
    makeParagraph(
      'Penelitian ini bertujuan untuk menganalisis pengaruh slice thickness dan pitch factor terhadap noise citra CT scan thorax.',
      { sizePt: 12, lineMult: 2, indentIn: 0.25 }
    ),
    makeParagraph('D. Manfaat Penelitian', { bold: true, sizePt: 12, lineMult: 2 }),
    makeParagraph(
      'Hasil penelitian ini diharapkan dapat bermanfaat bagi instalasi radiologi rumah sakit dalam optimasi protokol pemeriksaan.',
      { sizePt: 12, lineMult: 2, indentIn: 0.25 }
    ),
    makeParagraph('E. Keaslian Penelitian', { bold: true, sizePt: 12, lineMult: 2 }),
    makeParagraph(
      'Penelitian oleh Bodelle (2015) meneliti rekonstruksi iteratif pada CT kepala, sedangkan penelitian penulis berfokus pada CT thorax klinis nodul paru.',
      { sizePt: 12, lineMult: 2, indentIn: 0.25 }
    ),
    makeParagraph('BAB II TINJAUAN PUSTAKA', { bold: true, center: true, sizePt: 12, lineMult: 2 }),
    makeParagraph('A. Landasan Teori', { bold: true, sizePt: 12, lineMult: 2 }),
    makeParagraph(
      'CT scan merupakan modalitas pencitraan radiodiagnostik yang menghasilkan gambaran irisan tubuh secara aksial dengan memanfaatkan sinar-X (Bushong, 2020).',
      { sizePt: 12, lineMult: 2, indentIn: 0.25 }
    ),
    makeParagraph('B. Kerangka Teori', { bold: true, sizePt: 12, lineMult: 2 }),
    makeParagraph('C. Hipotesis', { bold: true, sizePt: 12, lineMult: 2 }),
    makeParagraph(
      'Terdapat pengaruh variasi slice thickness dan pitch factor terhadap nilai noise dan kualitas informasi citra CT scan thorax.',
      { sizePt: 12, lineMult: 2, indentIn: 0.25 }
    ),
    makeParagraph('BAB III METODE PENELITIAN', { bold: true, center: true, sizePt: 12, lineMult: 2 }),
    makeParagraph('A. Jenis, Desain, dan Pendekatan Penelitian', {
      bold: true,
      sizePt: 12,
      lineMult: 2,
    }),
    makeParagraph(
      'Penelitian ini menggunakan jenis penelitian eksperimental dengan pendekatan post-test only pada fantom thorax.',
      { sizePt: 12, lineMult: 2, indentIn: 0.25 }
    ),
    makeParagraph('B. Waktu dan Tempat Penelitian', { bold: true, sizePt: 12, lineMult: 2 }),
    makeParagraph('Penelitian dilakukan pada bulan Januari 2027 di Instalasi Radiologi RSUD Dr. Moewardi.', {
      sizePt: 12,
      lineMult: 2,
      indentIn: 0.25,
    }),
    makeParagraph('DAFTAR PUSTAKA', { bold: true, center: true, sizePt: 12, lineMult: 2 }),
    makeParagraph(
      'Bushong, S. C. (2020). Radiologic Science for Technologists. Elsevier.',
      { sizePt: 12, lineMult: 1.5 }
    ),
    makeParagraph(
      'Hadi, S., dkk. (2014). Optimasi Protokol CT Scan Thorax. Jurnal Radiologi Indonesia.',
      { sizePt: 12, lineMult: 1.5 }
    ),
  ].join('\n');

  // Intentionally use non-compliant 3cm margins (1701 twips) on A4 so format checker flags it
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParagraphs}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1701" w:right="1701" w:bottom="1701" w:left="1701" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  zip.file('[Content_Types].xml', contentTypes);
  zip.file('_rels/.rels', rootRels);
  zip.file('word/_rels/document.xml.rels', docRels);
  zip.file('word/numbering.xml', numbering);
  zip.file('word/document.xml', documentXml);

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });

  return new File([blob], 'Contoh_Proposal_CT_Thorax_TRP.docx', {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

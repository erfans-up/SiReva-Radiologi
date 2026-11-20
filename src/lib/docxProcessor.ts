import JSZip from 'jszip';
import type {
  DocumentFormatMetadata,
  ExtractedDocxData,
  ParagraphMetadata,
  ReviewFinding,
} from '../types/review';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const XML_NS = 'http://www.w3.org/XML/1998/namespace';
const REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const CT_NS = 'http://schemas.openxmlformats.org/package/2006/content-types';
const COMMENTS_REL_TYPE =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments';
const COMMENTS_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml';

interface ResolvedStyle {
  basedOn?: string;
  font?: string;
  sizePt?: number;
  alignment?: string;
  lineSpacing?: string;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
  firstLineIndentInches?: number;
  numId?: string;
}

function getWAttr(el: Element | null | undefined, attrLocal: string): string | null {
  if (!el) return null;
  return (
    el.getAttributeNS(W_NS, attrLocal) ??
    el.getAttribute(`w:${attrLocal}`) ??
    el.getAttribute(attrLocal)
  );
}

function findDirectChild(parent: Element, localName: string): Element | null {
  for (let i = 0; i < parent.childNodes.length; i++) {
    const node = parent.childNodes[i];
    if (node.nodeType === 1) {
      const el = node as Element;
      if (el.localName === localName || el.tagName === `w:${localName}`) {
        return el;
      }
    }
  }
  return null;
}

function findDirectChildren(parent: Element, localName: string): Element[] {
  const result: Element[] = [];
  for (let i = 0; i < parent.childNodes.length; i++) {
    const node = parent.childNodes[i];
    if (node.nodeType === 1) {
      const el = node as Element;
      if (el.localName === localName || el.tagName === `w:${localName}`) {
        result.push(el);
      }
    }
  }
  return result;
}

function parseSpacing(spacingEl: Element | null): {
  lineSpacing?: string;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
} {
  if (!spacingEl) return {};
  const lineVal = getWAttr(spacingEl, 'line');
  const lineRule = getWAttr(spacingEl, 'lineRule') || 'auto';
  const beforeVal = getWAttr(spacingEl, 'before');
  const afterVal = getWAttr(spacingEl, 'after');

  let lineSpacing: string | undefined;
  if (lineVal) {
    const n = Number(lineVal);
    if (!Number.isNaN(n)) {
      if (lineRule === 'auto') {
        const mult = Math.round((n / 240) * 100) / 100;
        lineSpacing = `${mult} spasi`;
      } else {
        const pt = Math.round((n / 20) * 10) / 10;
        lineSpacing = `${pt}pt (${lineRule})`;
      }
    }
  }

  const spaceBeforePt =
    beforeVal && !Number.isNaN(Number(beforeVal))
      ? Math.round((Number(beforeVal) / 20) * 10) / 10
      : undefined;
  const spaceAfterPt =
    afterVal && !Number.isNaN(Number(afterVal))
      ? Math.round((Number(afterVal) / 20) * 10) / 10
      : undefined;

  return { lineSpacing, spaceBeforePt, spaceAfterPt };
}

function parseNumberingFormats(numberingXml: Document | null): Map<string, string> {
  // Maps numId -> primary format ("bullet" | "decimal" | ...)
  const numIdToFmt = new Map<string, string>();
  if (!numberingXml) return numIdToFmt;

  const abstractFmtMap = new Map<string, string>();
  const abstractNums = Array.from(numberingXml.getElementsByTagNameNS(W_NS, 'abstractNum'));
  for (const absEl of abstractNums) {
    const absId = getWAttr(absEl, 'abstractNumId');
    if (!absId) continue;
    const lvls = Array.from(absEl.getElementsByTagNameNS(W_NS, 'lvl'));
    // Prefer level 0, fallback to first lvl
    let lvl0 = lvls.find((l) => getWAttr(l, 'ilvl') === '0') ?? lvls[0];
    if (lvl0) {
      const numFmtEl = findDirectChild(lvl0, 'numFmt');
      const fmt = getWAttr(numFmtEl, 'val');
      if (fmt) abstractFmtMap.set(absId, fmt);
    }
  }

  const nums = Array.from(numberingXml.getElementsByTagNameNS(W_NS, 'num'));
  for (const numEl of nums) {
    const numId = getWAttr(numEl, 'numId');
    const absRef = findDirectChild(numEl, 'abstractNumId');
    const absId = getWAttr(absRef, 'val');
    if (numId && absId && abstractFmtMap.has(absId)) {
      numIdToFmt.set(numId, abstractFmtMap.get(absId)!);
    }
  }

  return numIdToFmt;
}

function parseStyles(stylesXml: Document | null): {
  defaultStyle: ResolvedStyle;
  stylesMap: Map<string, ResolvedStyle>;
} {
  const defaultStyle: ResolvedStyle = {};
  const stylesMap = new Map<string, ResolvedStyle>();
  if (!stylesXml) return { defaultStyle, stylesMap };

  const docDefaults = stylesXml.getElementsByTagNameNS(W_NS, 'docDefaults')[0];
  if (docDefaults) {
    const rPrDefault = docDefaults.getElementsByTagNameNS(W_NS, 'rPr')[0];
    if (rPrDefault) {
      const rFonts = findDirectChild(rPrDefault, 'rFonts');
      const sz = findDirectChild(rPrDefault, 'sz');
      defaultStyle.font =
        getWAttr(rFonts, 'ascii') ?? getWAttr(rFonts, 'hAnsi') ?? undefined;
      const szVal = getWAttr(sz, 'val');
      if (szVal && !Number.isNaN(Number(szVal))) {
        defaultStyle.sizePt = Number(szVal) / 2;
      }
    }
    const pPrDefault = docDefaults.getElementsByTagNameNS(W_NS, 'pPr')[0];
    if (pPrDefault) {
      const sp = parseSpacing(findDirectChild(pPrDefault, 'spacing'));
      defaultStyle.lineSpacing = sp.lineSpacing;
      defaultStyle.spaceBeforePt = sp.spaceBeforePt;
      defaultStyle.spaceAfterPt = sp.spaceAfterPt;
    }
  }

  const styleEls = Array.from(stylesXml.getElementsByTagNameNS(W_NS, 'style'));
  for (const st of styleEls) {
    const styleId = getWAttr(st, 'styleId');
    if (!styleId) continue;
    const basedOnEl = findDirectChild(st, 'basedOn');
    const pPr = findDirectChild(st, 'pPr');
    const rPr = findDirectChild(st, 'rPr');

    const resolved: ResolvedStyle = {
      basedOn: getWAttr(basedOnEl, 'val') ?? undefined,
    };

    if (pPr) {
      const jc = findDirectChild(pPr, 'jc');
      resolved.alignment = getWAttr(jc, 'val') ?? undefined;
      const sp = parseSpacing(findDirectChild(pPr, 'spacing'));
      resolved.lineSpacing = sp.lineSpacing;
      resolved.spaceBeforePt = sp.spaceBeforePt;
      resolved.spaceAfterPt = sp.spaceAfterPt;
      const ind = findDirectChild(pPr, 'ind');
      const firstLine = getWAttr(ind, 'firstLine');
      if (firstLine && !Number.isNaN(Number(firstLine))) {
        resolved.firstLineIndentInches = Math.round((Number(firstLine) / 1440) * 100) / 100;
      }
      const numPr = findDirectChild(pPr, 'numPr');
      if (numPr) {
        resolved.numId = getWAttr(findDirectChild(numPr, 'numId'), 'val') ?? undefined;
      }
    }

    if (rPr) {
      const rFonts = findDirectChild(rPr, 'rFonts');
      resolved.font =
        getWAttr(rFonts, 'ascii') ?? getWAttr(rFonts, 'hAnsi') ?? undefined;
      const sz = findDirectChild(rPr, 'sz');
      const szVal = getWAttr(sz, 'val');
      if (szVal && !Number.isNaN(Number(szVal))) {
        resolved.sizePt = Number(szVal) / 2;
      }
    }

    stylesMap.set(styleId, resolved);
  }

  return { defaultStyle, stylesMap };
}

function resolveStyleChain(
  styleId: string | undefined,
  defaultStyle: ResolvedStyle,
  stylesMap: Map<string, ResolvedStyle>
): ResolvedStyle {
  const chain: ResolvedStyle[] = [];
  let currId = styleId;
  const visited = new Set<string>();
  while (currId && stylesMap.has(currId) && !visited.has(currId)) {
    visited.add(currId);
    const s = stylesMap.get(currId)!;
    chain.unshift(s);
    currId = s.basedOn;
  }
  const merged: ResolvedStyle = { ...defaultStyle };
  for (const s of chain) {
    if (s.font !== undefined) merged.font = s.font;
    if (s.sizePt !== undefined) merged.sizePt = s.sizePt;
    if (s.alignment !== undefined) merged.alignment = s.alignment;
    if (s.lineSpacing !== undefined) merged.lineSpacing = s.lineSpacing;
    if (s.spaceBeforePt !== undefined) merged.spaceBeforePt = s.spaceBeforePt;
    if (s.spaceAfterPt !== undefined) merged.spaceAfterPt = s.spaceAfterPt;
    if (s.firstLineIndentInches !== undefined)
      merged.firstLineIndentInches = s.firstLineIndentInches;
    if (s.numId !== undefined) merged.numId = s.numId;
  }
  return merged;
}

function extractRunText(rEl: Element): string {
  let out = '';
  for (let i = 0; i < rEl.childNodes.length; i++) {
    const child = rEl.childNodes[i];
    if (child.nodeType !== 1) continue;
    const cel = child as Element;
    const ln = cel.localName;
    if (ln === 't' || ln === 'delText') {
      out += cel.textContent ?? '';
    } else if (ln === 'tab') {
      out += '\t';
    } else if (ln === 'br' || ln === 'cr') {
      out += ' ';
    }
  }
  return out;
}

function extractParagraphTextRecursive(el: Element): string {
  let out = '';
  for (let i = 0; i < el.childNodes.length; i++) {
    const child = el.childNodes[i];
    if (child.nodeType !== 1) continue;
    const cel = child as Element;
    const ln = cel.localName;
    if (ln === 'pPr' || ln === 'rPr') continue;
    if (ln === 't' || ln === 'delText') {
      out += cel.textContent ?? '';
    } else if (ln === 'tab') {
      out += '\t';
    } else if (ln === 'br' || ln === 'cr') {
      out += ' ';
    } else {
      out += extractParagraphTextRecursive(cel);
    }
  }
  return out;
}

function isRunItalic(rEl: Element): boolean {
  const rPr = findDirectChild(rEl, 'rPr');
  if (!rPr) return false;
  const iEl = findDirectChild(rPr, 'i');
  if (!iEl) return false;
  const val = getWAttr(iEl, 'val');
  return val !== '0' && val !== 'false';
}

function isInsideTable(pEl: Element): boolean {
  let curr: Node | null = pEl.parentNode;
  while (curr && curr.nodeType === 1) {
    const el = curr as Element;
    if (el.localName === 'tc' || el.localName === 'tbl') return true;
    curr = curr.parentNode;
  }
  return false;
}

export async function extractDocxData(
  buffer: ArrayBuffer,
  fileName: string,
  fileSizeBytes: number
): Promise<ExtractedDocxData> {
  const zip = await JSZip.loadAsync(buffer);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error(
      'File .docx tidak valid: bagian word/document.xml tidak ditemukan.'
    );
  }

  const parser = new DOMParser();
  const docXmlStr = await docFile.async('string');
  const docXml = parser.parseFromString(docXmlStr, 'application/xml');

  const stylesFile = zip.file('word/styles.xml');
  const stylesXml = stylesFile
    ? parser.parseFromString(await stylesFile.async('string'), 'application/xml')
    : null;

  const numberingFile = zip.file('word/numbering.xml');
  const numberingXml = numberingFile
    ? parser.parseFromString(await numberingFile.async('string'), 'application/xml')
    : null;

  const appPropsFile = zip.file('docProps/app.xml');
  let appPages: number | null = null;
  if (appPropsFile) {
    const appXml = parser.parseFromString(
      await appPropsFile.async('string'),
      'application/xml'
    );
    const pagesEl = appXml.getElementsByTagName('Pages')[0];
    if (pagesEl && pagesEl.textContent) {
      const parsed = Number(pagesEl.textContent.trim());
      if (!Number.isNaN(parsed) && parsed > 0) appPages = parsed;
    }
  }

  const { defaultStyle, stylesMap } = parseStyles(stylesXml);
  const numIdToFmt = parseNumberingFormats(numberingXml);

  // Page size & margins from sectPr
  const sectPrs = Array.from(docXml.getElementsByTagNameNS(W_NS, 'sectPr'));
  const lastSectPr = sectPrs[sectPrs.length - 1];
  let pageWidthMm: number | null = null;
  let pageHeightMm: number | null = null;
  let marginTopCm: number | null = null;
  let marginBottomCm: number | null = null;
  let marginLeftCm: number | null = null;
  let marginRightCm: number | null = null;

  if (lastSectPr) {
    const pgSz = findDirectChild(lastSectPr, 'pgSz');
    const wTwips = Number(getWAttr(pgSz, 'w'));
    const hTwips = Number(getWAttr(pgSz, 'h'));
    if (!Number.isNaN(wTwips) && wTwips > 0) {
      pageWidthMm = Math.round((wTwips / 56.6929) * 10) / 10;
    }
    if (!Number.isNaN(hTwips) && hTwips > 0) {
      pageHeightMm = Math.round((hTwips / 56.6929) * 10) / 10;
    }

    const pgMar = findDirectChild(lastSectPr, 'pgMar');
    const tTwips = Number(getWAttr(pgMar, 'top'));
    const bTwips = Number(getWAttr(pgMar, 'bottom'));
    const lTwips = Number(getWAttr(pgMar, 'left'));
    const rTwips = Number(getWAttr(pgMar, 'right'));
    if (!Number.isNaN(tTwips) && tTwips > 0)
      marginTopCm = Math.round((tTwips / 566.929) * 10) / 10;
    if (!Number.isNaN(bTwips) && bTwips > 0)
      marginBottomCm = Math.round((bTwips / 566.929) * 10) / 10;
    if (!Number.isNaN(lTwips) && lTwips > 0)
      marginLeftCm = Math.round((lTwips / 566.929) * 10) / 10;
    if (!Number.isNaN(rTwips) && rTwips > 0)
      marginRightCm = Math.round((rTwips / 566.929) * 10) / 10;
  }

  const isA4Approx =
    pageWidthMm !== null &&
    pageHeightMm !== null &&
    pageWidthMm >= 205 &&
    pageWidthMm <= 220 &&
    pageHeightMm >= 290 &&
    pageHeightMm <= 302;

  const allParagraphs = Array.from(docXml.getElementsByTagNameNS(W_NS, 'p'));
  const tableCount = docXml.getElementsByTagNameNS(W_NS, 'tbl').length;
  const imageCount =
    docXml.getElementsByTagNameNS(W_NS, 'drawing').length +
    docXml.getElementsByTagNameNS(W_NS, 'pict').length;

  const fontCounter = new Map<string, number>();
  const bodySizeCounter = new Map<number, number>();
  let totalWords = 0;
  let nonEmptyCount = 0;
  let bulletParagraphCount = 0;

  let trackedBreakPage = 1;
  let detectedExplicitPageBreaks = 0;
  const paragraphWordCounts: number[] = [];

  const paragraphs: ParagraphMetadata[] = [];

  for (let i = 0; i < allParagraphs.length; i++) {
    const pEl = allParagraphs[i];
    const pPr = findDirectChild(pEl, 'pPr');

    // Check if paragraph starts on a new page (pageBreakBefore)
    if (pPr && findDirectChild(pPr, 'pageBreakBefore')) {
      if (i > 0) {
        trackedBreakPage++;
        detectedExplicitPageBreaks++;
      }
    }

    // Check for lastRenderedPageBreak or manual <w:br w:type="page"/> before text in this paragraph
    const renderedBreaks = pEl.getElementsByTagNameNS(W_NS, 'lastRenderedPageBreak').length;
    const manualBreaks = Array.from(pEl.getElementsByTagNameNS(W_NS, 'br')).filter(
      (br) => getWAttr(br, 'type') === 'page'
    ).length;

    // Assign page number at start of paragraph (if break precedes content)
    const paraPageAtStart = trackedBreakPage;
    if (renderedBreaks > 0 || manualBreaks > 0) {
      const breakCount = Math.max(renderedBreaks, manualBreaks);
      trackedBreakPage += breakCount;
      detectedExplicitPageBreaks += breakCount;
    }

    const pStyleEl = pPr ? findDirectChild(pPr, 'pStyle') : null;
    const styleId = getWAttr(pStyleEl, 'val') ?? undefined;
    const inherited = resolveStyleChain(styleId, defaultStyle, stylesMap);

    const jcEl = pPr ? findDirectChild(pPr, 'jc') : null;
    const alignment = getWAttr(jcEl, 'val') ?? inherited.alignment;

    const spEl = pPr ? findDirectChild(pPr, 'spacing') : null;
    const sp = parseSpacing(spEl);
    const lineSpacing = sp.lineSpacing ?? inherited.lineSpacing;
    const spaceBeforePt = sp.spaceBeforePt ?? inherited.spaceBeforePt;
    const spaceAfterPt = sp.spaceAfterPt ?? inherited.spaceAfterPt;

    const indEl = pPr ? findDirectChild(pPr, 'ind') : null;
    const firstLineRaw = getWAttr(indEl, 'firstLine');
    const firstLineIndentInches =
      firstLineRaw && !Number.isNaN(Number(firstLineRaw))
        ? Math.round((Number(firstLineRaw) / 1440) * 100) / 100
        : inherited.firstLineIndentInches;

    const numPrEl = pPr ? findDirectChild(pPr, 'numPr') : null;
    const numId =
      (numPrEl ? getWAttr(findDirectChild(numPrEl, 'numId'), 'val') : null) ??
      inherited.numId;

    let hasBulletList = false;
    let hasNumberedList = false;
    if (numId && numId !== '0') {
      const fmt = numIdToFmt.get(numId);
      if (fmt === 'bullet') {
        hasBulletList = true;
      } else {
        hasNumberedList = true;
      }
    }

    const runs = Array.from(pEl.getElementsByTagNameNS(W_NS, 'r'));
    const pFonts = new Set<string>();
    const pSizes = new Set<number>();
    const italicSegments: string[] = [];

    for (const r of runs) {
      const rPr = findDirectChild(r, 'rPr');
      const rFonts = rPr ? findDirectChild(rPr, 'rFonts') : null;
      const fName =
        getWAttr(rFonts, 'ascii') ??
        getWAttr(rFonts, 'hAnsi') ??
        inherited.font;
      if (fName) pFonts.add(fName);

      const sz = rPr ? findDirectChild(rPr, 'sz') : null;
      const szVal = getWAttr(sz, 'val');
      const sPt =
        szVal && !Number.isNaN(Number(szVal))
          ? Number(szVal) / 2
          : inherited.sizePt;
      if (sPt) pSizes.add(sPt);

      if (isRunItalic(r)) {
        const t = extractRunText(r).trim();
        if (t.length > 0) italicSegments.push(t);
      }
    }

    if (pFonts.size === 0 && inherited.font) pFonts.add(inherited.font);
    if (pSizes.size === 0 && inherited.sizePt) pSizes.add(inherited.sizePt);

    const text = extractParagraphTextRecursive(pEl).replace(/\u00a0/g, ' ');
    const trimmed = text.trim();

    // Also catch literal unicode bullets typed manually at start of paragraph
    if (/^[•●○■□▪▫❖➢➤\-–—]\s+/.test(trimmed) && !hasNumberedList) {
      hasBulletList = true;
    }

    const inTable = isInsideTable(pEl);
    const hasDrawingOrImage =
      pEl.getElementsByTagNameNS(W_NS, 'drawing').length > 0 ||
      pEl.getElementsByTagNameNS(W_NS, 'pict').length > 0;

    let wordCount = 0;
    if (trimmed.length > 0) {
      nonEmptyCount++;
      wordCount = trimmed.split(/\s+/).filter(Boolean).length;
      totalWords += wordCount;

      if (hasBulletList) bulletParagraphCount++;
      for (const f of pFonts) {
        fontCounter.set(f, (fontCounter.get(f) ?? 0) + 1);
      }
      if (!inTable) {
        for (const s of pSizes) {
          bodySizeCounter.set(s, (bodySizeCounter.get(s) ?? 0) + 1);
        }
      }
    }
    paragraphWordCounts.push(wordCount);

    // Check section break inside pPr (nextPage/oddPage/evenPage) for following paragraph
    if (pPr) {
      const pSectPr = findDirectChild(pPr, 'sectPr');
      if (pSectPr) {
        const typeEl = findDirectChild(pSectPr, 'type');
        const sectType = getWAttr(typeEl, 'val');
        if (sectType !== 'continuous') {
          trackedBreakPage++;
          detectedExplicitPageBreaks++;
        }
      }
    }

    paragraphs.push({
      index: i,
      pageNumber: paraPageAtStart,
      text,
      styleId,
      alignment,
      lineSpacing,
      spaceBeforePt,
      spaceAfterPt,
      firstLineIndentInches,
      hasBulletList,
      hasNumberedList,
      fonts: Array.from(pFonts),
      fontSizesPt: Array.from(pSizes),
      italicSegments,
      isInTable: inTable,
      hasDrawingOrImage,
    });
  }

  const dominantFonts = Array.from(fontCounter.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([f]) => f);

  const dominantBodyFontSizesPt = Array.from(bodySizeCounter.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([s]) => s);

  const estimatedPages =
    appPages ??
    Math.max(
      detectedExplicitPageBreaks > 0 ? trackedBreakPage : 1,
      Math.round(totalWords / 280)
    );

  // If the .docx lacked Word's lastRenderedPageBreak cache, distribute page numbers proportionally across 1..estimatedPages
  if (detectedExplicitPageBreaks === 0 && paragraphs.length > 0) {
    let cumulativeWeight = 0;
    const weights = paragraphs.map((p, idx) => {
      const w = Math.max(8, paragraphWordCounts[idx] + (p.hasDrawingOrImage ? 60 : 4));
      return w;
    });
    const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;
    for (let i = 0; i < paragraphs.length; i++) {
      const ratio = cumulativeWeight / totalWeight;
      paragraphs[i].pageNumber = Math.min(
        estimatedPages,
        Math.max(1, Math.floor(ratio * estimatedPages) + 1)
      );
      cumulativeWeight += weights[i];
    }
  }

  const formatMetadata: DocumentFormatMetadata = {
    pageWidthMm,
    pageHeightMm,
    isA4Approx,
    marginTopCm,
    marginBottomCm,
    marginLeftCm,
    marginRightCm,
    estimatedPages,
    pageCountSource: appPages ? 'app.xml' : 'estimated',
    totalParagraphs: allParagraphs.length,
    nonEmptyParagraphs: nonEmptyCount,
    totalWords,
    dominantFonts,
    dominantBodyFontSizesPt,
    bulletParagraphCount,
    tableCount,
    imageCount,
  };

  return {
    fileName,
    fileSizeBytes,
    formatMetadata,
    paragraphs,
  };
}

function cloneRunWithText(docXml: Document, sourceRun: Element, newText: string): Element {
  const newRun = docXml.createElementNS(W_NS, 'w:r');
  const rPr = findDirectChild(sourceRun, 'rPr');
  if (rPr) {
    newRun.appendChild(rPr.cloneNode(true));
  }
  const tEl = docXml.createElementNS(W_NS, 'w:t');
  if (/^\s|\s$/.test(newText)) {
    tEl.setAttributeNS(XML_NS, 'xml:space', 'preserve');
  }
  tEl.textContent = newText;
  newRun.appendChild(tEl);
  return newRun;
}

function isSimpleTextRun(rEl: Element): boolean {
  for (let i = 0; i < rEl.childNodes.length; i++) {
    const child = rEl.childNodes[i];
    if (child.nodeType !== 1) continue;
    const ln = (child as Element).localName;
    if (ln !== 'rPr' && ln !== 't') {
      return false;
    }
  }
  return findDirectChildren(rEl, 't').length <= 1;
}

function findBestQuoteMatch(
  haystack: string,
  needle: string
): { start: number; end: number } | null {
  if (!needle) return null;
  let idx = haystack.indexOf(needle);
  if (idx !== -1) return { start: idx, end: idx + needle.length };

  const lowerHay = haystack.toLowerCase();
  const lowerNeedle = needle.toLowerCase();
  idx = lowerHay.indexOf(lowerNeedle);
  if (idx !== -1) return { start: idx, end: idx + needle.length };

  // Whitespace-flexible regex match
  const tokens = needle.trim().split(/\s+/).filter(Boolean);
  if (tokens.length > 0) {
    const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(escaped.join('\\s+'), 'i');
    const match = regex.exec(haystack);
    if (match && match.index !== undefined) {
      return { start: match.index, end: match.index + match[0].length };
    }
  }

  return null;
}

function insertCommentMarkersInParagraph(
  docXml: Document,
  pEl: Element,
  exactQuote: string,
  commentId: number
): void {
  const idStr = String(commentId);

  const rangeStart = docXml.createElementNS(W_NS, 'w:commentRangeStart');
  rangeStart.setAttributeNS(W_NS, 'w:id', idStr);

  const rangeEnd = docXml.createElementNS(W_NS, 'w:commentRangeEnd');
  rangeEnd.setAttributeNS(W_NS, 'w:id', idStr);

  const refRun = docXml.createElementNS(W_NS, 'w:r');
  const refEl = docXml.createElementNS(W_NS, 'w:commentReference');
  refEl.setAttributeNS(W_NS, 'w:id', idStr);
  refRun.appendChild(refEl);

  // Build map of direct <w:r> children of pEl
  const directRuns = findDirectChildren(pEl, 'r');
  if (directRuns.length > 0) {
    interface RunSpan {
      el: Element;
      text: string;
      start: number;
      end: number;
    }
    const spans: RunSpan[] = [];
    let fullText = '';
    for (const rEl of directRuns) {
      const t = extractRunText(rEl);
      spans.push({
        el: rEl,
        text: t,
        start: fullText.length,
        end: fullText.length + t.length,
      });
      fullText += t;
    }

    const match = findBestQuoteMatch(fullText, exactQuote);
    if (match && match.end > match.start) {
      const startSpanIdx = spans.findIndex(
        (s) => s.end > match.start && s.start <= match.start
      );
      const endSpanIdx = spans.findIndex(
        (s) => s.end >= match.end && s.start < match.end
      );

      if (startSpanIdx !== -1 && endSpanIdx !== -1) {
        const startSpan = spans[startSpanIdx];
        const endSpan = spans[endSpanIdx];

        const startOffset = match.start - startSpan.start;
        const endOffset = match.end - endSpan.start;

        // First split endSpan if match ends mid-run and it's a simple text run
        let targetEndEl = endSpan.el;
        let workingStartEl = startSpan.el;

        if (
          endOffset > 0 &&
          endOffset < endSpan.text.length &&
          isSimpleTextRun(endSpan.el)
        ) {
          const beforeText = endSpan.text.slice(0, endOffset);
          const afterText = endSpan.text.slice(endOffset);
          const beforeRun = cloneRunWithText(docXml, endSpan.el, beforeText);
          const afterRun = cloneRunWithText(docXml, endSpan.el, afterText);
          pEl.insertBefore(beforeRun, endSpan.el);
          pEl.insertBefore(afterRun, endSpan.el);
          pEl.removeChild(endSpan.el);
          targetEndEl = beforeRun;
          if (startSpanIdx === endSpanIdx) {
            workingStartEl = beforeRun;
          }
        }

        // Next split startSpan if match starts mid-run
        let targetStartEl = workingStartEl;
        const workingStartText = extractRunText(workingStartEl);
        if (
          startOffset > 0 &&
          startOffset < workingStartText.length &&
          isSimpleTextRun(workingStartEl)
        ) {
          const beforeText = workingStartText.slice(0, startOffset);
          const afterText = workingStartText.slice(startOffset);
          const beforeRun = cloneRunWithText(docXml, workingStartEl, beforeText);
          const afterRun = cloneRunWithText(docXml, workingStartEl, afterText);
          pEl.insertBefore(beforeRun, workingStartEl);
          pEl.insertBefore(afterRun, workingStartEl);
          pEl.removeChild(workingStartEl);
          targetStartEl = afterRun;
          if (workingStartEl === targetEndEl) {
            targetEndEl = afterRun;
          }
        }

        // Insert rangeStart before targetStartEl
        pEl.insertBefore(rangeStart, targetStartEl);

        // Insert rangeEnd and refRun immediately after targetEndEl
        const afterTarget = targetEndEl.nextSibling;
        if (afterTarget) {
          pEl.insertBefore(rangeEnd, afterTarget);
          pEl.insertBefore(refRun, afterTarget);
        } else {
          pEl.appendChild(rangeEnd);
          pEl.appendChild(refRun);
        }
        return;
      }
    }
  }

  // Fallback: wrap entire paragraph content (after pPr)
  const pPr = findDirectChild(pEl, 'pPr');
  if (pPr && pPr.nextSibling) {
    pEl.insertBefore(rangeStart, pPr.nextSibling);
  } else if (!pPr && pEl.firstChild) {
    pEl.insertBefore(rangeStart, pEl.firstChild);
  } else {
    pEl.appendChild(rangeStart);
  }
  pEl.appendChild(rangeEnd);
  pEl.appendChild(refRun);
}

export async function injectCommentsIntoDocx(
  originalBuffer: ArrayBuffer,
  findings: ReviewFinding[]
): Promise<Blob> {
  const zip = await JSZip.loadAsync(originalBuffer);
  const parser = new DOMParser();
  const serializer = new XMLSerializer();

  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('word/document.xml tidak ditemukan saat menyisipkan komentar.');
  }

  const docXml = parser.parseFromString(await docFile.async('string'), 'application/xml');
  const allParagraphs = Array.from(docXml.getElementsByTagNameNS(W_NS, 'p'));

  // Load or initialize word/comments.xml
  let commentsXml: Document;
  let commentsRoot: Element;
  let nextCommentId = 1;

  const existingCommentsFile = zip.file('word/comments.xml');
  if (existingCommentsFile) {
    commentsXml = parser.parseFromString(
      await existingCommentsFile.async('string'),
      'application/xml'
    );
    commentsRoot = commentsXml.documentElement;
    const existingComments = Array.from(commentsXml.getElementsByTagNameNS(W_NS, 'comment'));
    for (const c of existingComments) {
      const idVal = Number(getWAttr(c, 'id'));
      if (!Number.isNaN(idVal) && idVal >= nextCommentId) {
        nextCommentId = idVal + 1;
      }
    }
  } else {
    commentsXml = parser.parseFromString(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:comments xmlns:w="${W_NS}"></w:comments>`,
      'application/xml'
    );
    commentsRoot = commentsXml.documentElement;
  }

  const isoNow = new Date().toISOString();

  // Pre-cache paragraph texts for fallback matching if paragraph_index shifted
  const paragraphTexts = allParagraphs.map((p) =>
    extractParagraphTextRecursive(p).replace(/\u00a0/g, ' ')
  );

  for (const finding of findings) {
    let targetIdx = finding.paragraph_index;

    // Validate index & quote alignment
    if (
      targetIdx < 0 ||
      targetIdx >= allParagraphs.length ||
      (finding.exact_quote &&
        !findBestQuoteMatch(paragraphTexts[targetIdx], finding.exact_quote))
    ) {
      // Search nearby paragraphs first (+/- 10)
      let foundIdx = -1;
      for (let delta = 1; delta <= 10; delta++) {
        if (
          targetIdx + delta < allParagraphs.length &&
          findBestQuoteMatch(paragraphTexts[targetIdx + delta], finding.exact_quote)
        ) {
          foundIdx = targetIdx + delta;
          break;
        }
        if (
          targetIdx - delta >= 0 &&
          findBestQuoteMatch(paragraphTexts[targetIdx - delta], finding.exact_quote)
        ) {
          foundIdx = targetIdx - delta;
          break;
        }
      }
      // Search whole document if still not found
      if (foundIdx === -1 && finding.exact_quote) {
        foundIdx = paragraphTexts.findIndex(
          (t) => findBestQuoteMatch(t, finding.exact_quote) !== null
        );
      }
      if (foundIdx !== -1) {
        targetIdx = foundIdx;
      } else if (targetIdx < 0 || targetIdx >= allParagraphs.length) {
        // Clamp to first non-empty paragraph as last resort
        targetIdx = Math.max(
          0,
          paragraphTexts.findIndex((t) => t.trim().length > 0)
        );
      }
    }

    const pEl = allParagraphs[targetIdx];
    if (!pEl) continue;

    const commentId = nextCommentId++;
    insertCommentMarkersInParagraph(docXml, pEl, finding.exact_quote, commentId);

    // Build <w:comment> element
    const commentEl = commentsXml.createElementNS(W_NS, 'w:comment');
    commentEl.setAttributeNS(W_NS, 'w:id', String(commentId));
    commentEl.setAttributeNS(
      W_NS,
      'w:author',
      'Reviewer Skripsi TRP Poltekkes Semarang'
    );
    commentEl.setAttributeNS(W_NS, 'w:date', isoNow);
    commentEl.setAttributeNS(W_NS, 'w:initials', 'TRP');

    // Paragraph 1: [Kategori · Prioritas] + Penjelasan
    const p1 = commentsXml.createElementNS(W_NS, 'w:p');
    const rHeader = commentsXml.createElementNS(W_NS, 'w:r');
    const rHeaderPr = commentsXml.createElementNS(W_NS, 'w:rPr');
    rHeaderPr.appendChild(commentsXml.createElementNS(W_NS, 'w:b'));
    rHeader.appendChild(rHeaderPr);
    const tHeader = commentsXml.createElementNS(W_NS, 'w:t');
    tHeader.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    tHeader.textContent = `[${finding.kategori} · ${finding.tingkat_prioritas}] `;
    rHeader.appendChild(tHeader);
    p1.appendChild(rHeader);

    const rBody = commentsXml.createElementNS(W_NS, 'w:r');
    const tBody = commentsXml.createElementNS(W_NS, 'w:t');
    tBody.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    tBody.textContent = finding.isi_komentar;
    rBody.appendChild(tBody);
    p1.appendChild(rBody);
    commentEl.appendChild(p1);

    // Paragraph 2: Saran Perbaikan
    const p2 = commentsXml.createElementNS(W_NS, 'w:p');
    const rFixLabel = commentsXml.createElementNS(W_NS, 'w:r');
    const rFixPr = commentsXml.createElementNS(W_NS, 'w:rPr');
    rFixPr.appendChild(commentsXml.createElementNS(W_NS, 'w:b'));
    rFixLabel.appendChild(rFixPr);
    const tFixLabel = commentsXml.createElementNS(W_NS, 'w:t');
    tFixLabel.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    tFixLabel.textContent = 'Saran Perbaikan: ';
    rFixLabel.appendChild(tFixLabel);
    p2.appendChild(rFixLabel);

    const rFixText = commentsXml.createElementNS(W_NS, 'w:r');
    const tFixText = commentsXml.createElementNS(W_NS, 'w:t');
    tFixText.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    tFixText.textContent = finding.saran_perbaikan;
    rFixText.appendChild(tFixText);
    p2.appendChild(rFixText);
    commentEl.appendChild(p2);

    commentsRoot.appendChild(commentEl);
  }

  // Write updated word/document.xml & word/comments.xml
  zip.file('word/document.xml', serializer.serializeToString(docXml));
  zip.file('word/comments.xml', serializer.serializeToString(commentsXml));

  // Ensure [Content_Types].xml contains comments.xml override
  const ctFile = zip.file('[Content_Types].xml');
  if (ctFile) {
    const ctXml = parser.parseFromString(await ctFile.async('string'), 'application/xml');
    const overrides = Array.from(ctXml.getElementsByTagName('Override'));
    const hasCommentsOverride = overrides.some(
      (o) => o.getAttribute('PartName')?.toLowerCase() === '/word/comments.xml'
    );
    if (!hasCommentsOverride) {
      const overrideEl = ctXml.createElementNS(CT_NS, 'Override');
      overrideEl.setAttribute('PartName', '/word/comments.xml');
      overrideEl.setAttribute('ContentType', COMMENTS_CONTENT_TYPE);
      ctXml.documentElement.appendChild(overrideEl);
      zip.file('[Content_Types].xml', serializer.serializeToString(ctXml));
    }
  }

  // Ensure word/_rels/document.xml.rels contains relationship to comments.xml
  const relsPath = 'word/_rels/document.xml.rels';
  const relsFile = zip.file(relsPath);
  let relsXml: Document;
  if (relsFile) {
    relsXml = parser.parseFromString(await relsFile.async('string'), 'application/xml');
  } else {
    relsXml = parser.parseFromString(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"></Relationships>`,
      'application/xml'
    );
  }

  const rels = Array.from(relsXml.getElementsByTagName('Relationship'));
  const hasCommentsRel = rels.some((r) => r.getAttribute('Type') === COMMENTS_REL_TYPE);
  if (!hasCommentsRel) {
    let maxRId = 0;
    for (const r of rels) {
      const id = r.getAttribute('Id') ?? '';
      const m = /^rId(\d+)$/.exec(id);
      if (m) {
        const num = Number(m[1]);
        if (num > maxRId) maxRId = num;
      }
    }
    const newRel = relsXml.createElementNS(REL_NS, 'Relationship');
    newRel.setAttribute('Id', `rId${maxRId + 1}`);
    newRel.setAttribute('Type', COMMENTS_REL_TYPE);
    newRel.setAttribute('Target', 'comments.xml');
    relsXml.documentElement.appendChild(newRel);
    zip.file(relsPath, serializer.serializeToString(relsXml));
  }

  return await zip.generateAsync({
    type: 'blob',
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

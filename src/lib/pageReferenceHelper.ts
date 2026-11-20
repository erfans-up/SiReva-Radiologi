import type { ExtractedDocxData, ReviewFinding } from '../types/review';

export function buildParagraphPageMap(extracted: ExtractedDocxData): Map<number, number> {
  const map = new Map<number, number>();
  for (const p of extracted.paragraphs) {
    map.set(p.index, p.pageNumber);
  }
  return map;
}

export function resolveFindingPageNumber(
  finding: ReviewFinding,
  pageMap: Map<number, number>
): number {
  const fromDoc = pageMap.get(finding.paragraph_index);
  if (typeof fromDoc === 'number' && fromDoc > 0) return fromDoc;
  if (typeof finding.page_number === 'number' && finding.page_number > 0) {
    return finding.page_number;
  }
  return 1;
}

/**
 * Replaces any internal paragraph tokens like [P34], P34, or Paragraf #34
 * with user-friendly page references like "Hal. 12".
 */
export function normalizePageReferences(
  text: string,
  pageMap: Map<number, number>,
  fallbackPage?: number
): string {
  if (!text) return '';

  const lookup = (idxStr: string) => {
    const idx = Number(idxStr);
    const pg = pageMap.get(idx) ?? fallbackPage;
    return pg ? `Hal. ${pg}` : '';
  };

  let out = text;
  // [P34 | Hal.12] or [P34]
  out = out.replace(/\[P(\d+)(?:\s*\|\s*Hal\.?\s*(\d+))?\]/gi, (_m, pIdx, hal) => {
    if (hal) return `Hal. ${hal}`;
    const res = lookup(pIdx);
    return res || 'bagian ini';
  });
  // Paragraf #34 or Paragraf 34
  out = out.replace(/\bParagraf\s*#?(\d+)\b/gi, (_m, pIdx) => {
    const res = lookup(pIdx);
    return res || 'bagian terkait';
  });
  // Standalone P34 (e.g., "pada P34", "(P34)")
  out = out.replace(/(^|[\s(])P(\d{1,4})\b/g, (m, prefix, pIdx) => {
    const res = lookup(pIdx);
    return res ? `${prefix}${res}` : m;
  });

  return out;
}

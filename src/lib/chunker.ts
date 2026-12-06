export interface PageText {
  pageNumber: number | null;
  text: string;
}

export interface TextChunk {
  content: string;
  pageNumber: number | null;
  chunkIndex: number;
}

const DEFAULT_MAX_CHARS = 950;
const DEFAULT_OVERLAP_CHARS = 160;

/**
 * Splits extracted page-aware text into semantically coherent chunks while
 * preserving page numbers and adding short sentence-level overlap.
 */
export function chunkPages(
  pages: PageText[],
  maxChars = DEFAULT_MAX_CHARS,
  overlapChars = DEFAULT_OVERLAP_CHARS
): TextChunk[] {
  const chunks: TextChunk[] = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const cleaned = page.text
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (!cleaned) continue;

    const paragraphs = cleaned
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    let buffer = "";

    const flushBuffer = () => {
      const trimmed = buffer.trim();
      if (!trimmed) return;
      chunks.push({
        content: trimmed,
        pageNumber: page.pageNumber,
        chunkIndex: chunkIndex++,
      });
    };

    for (const para of paragraphs) {
      if (para.length > maxChars) {
        if (buffer.trim()) {
          flushBuffer();
          buffer = "";
        }
        const subChunks = splitLongParagraph(para, maxChars, overlapChars);
        for (const sub of subChunks) {
          chunks.push({
            content: sub,
            pageNumber: page.pageNumber,
            chunkIndex: chunkIndex++,
          });
        }
        continue;
      }

      const candidate = buffer ? `${buffer}\n\n${para}` : para;
      if (candidate.length <= maxChars) {
        buffer = candidate;
      } else {
        const prev = buffer.trim();
        flushBuffer();
        const overlap = extractTailOverlap(prev, overlapChars);
        buffer = overlap ? `${overlap}\n\n${para}` : para;
      }
    }

    if (buffer.trim()) {
      flushBuffer();
    }
  }

  return chunks;
}

function splitLongParagraph(
  paragraph: string,
  maxChars: number,
  overlapChars: number
): string[] {
  const sentences = paragraph
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= 1) {
    const slices: string[] = [];
    let start = 0;
    while (start < paragraph.length) {
      const end = Math.min(start + maxChars, paragraph.length);
      slices.push(paragraph.slice(start, end).trim());
      if (end >= paragraph.length) break;
      start = Math.max(0, end - overlapChars);
    }
    return slices;
  }

  const parts: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    const next = current ? `${current} ${sentence}` : sentence;
    if (next.length <= maxChars) {
      current = next;
    } else {
      if (current) parts.push(current.trim());
      const overlap = extractTailOverlap(current, overlapChars);
      current = overlap ? `${overlap} ${sentence}` : sentence;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function extractTailOverlap(text: string, overlapChars: number): string {
  if (!text || overlapChars <= 0) return "";
  if (text.length <= overlapChars) return text;
  const tail = text.slice(-overlapChars);
  const firstSpace = tail.indexOf(" ");
  return firstSpace > 0 ? tail.slice(firstSpace + 1).trim() : tail.trim();
}

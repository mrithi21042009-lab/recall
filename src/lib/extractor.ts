import path from "node:path";
import mammoth from "mammoth";
import { extractText } from "unpdf";
import type { PageText } from "./chunker";
import { getServerConfig } from "./env";

export interface ExtractedDocument {
  filename: string;
  fileType: string;
  pages: PageText[];
  fullText: string;
}

const ALLOWED_EXTENSIONS = new Set([".pdf", ".docx", ".txt", ".md"]);

export function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName || "untitled.txt").trim();
  return base.replace(/[^a-zA-Z0-9._-]/g, "_") || "untitled.txt";
}

export function validateUploadFile(file: File): {
  extension: string;
  normalizedType: string;
} {
  const { maxUploadSizeMb } = getServerConfig();
  const maxBytes = maxUploadSizeMb * 1024 * 1024;

  if (!file || file.size === 0) {
    throw new Error("Uploaded file is empty.");
  }
  if (file.size > maxBytes) {
    throw new Error(
      `File "${file.name}" exceeds the ${maxUploadSizeMb} MB limit.`
    );
  }

  const ext = path.extname(file.name).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(
      `Unsupported file format "${ext || file.type}". Supported formats: PDF, DOCX, TXT, MD.`
    );
  }

  const mimeMap: Record<string, string> = {
    ".pdf": "application/pdf",
    ".docx":
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".txt": "text/plain",
    ".md": "text/markdown",
  };

  return {
    extension: ext,
    normalizedType: file.type || mimeMap[ext] || "text/plain",
  };
}

export async function extractDocumentContent(
  buffer: Buffer,
  filename: string,
  fileType: string
): Promise<ExtractedDocument> {
  const ext = path.extname(filename).toLowerCase();
  let pages: PageText[] = [];

  if (ext === ".pdf" || fileType === "application/pdf") {
    const result = await extractText(new Uint8Array(buffer), {
      mergePages: false,
    });
    pages = (result.text || [])
      .map((pageText, index) => ({
        pageNumber: index + 1,
        text: (pageText || "").trim(),
      }))
      .filter((p) => p.text.length > 0);
  } else if (
    ext === ".docx" ||
    fileType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const result = await mammoth.extractRawText({ buffer });
    const raw = (result.value || "").trim();
    if (raw) {
      const formFeedPages = raw.split(/\f+/);
      pages = formFeedPages
        .map((text, idx) => ({
          pageNumber: formFeedPages.length > 1 ? idx + 1 : 1,
          text: text.trim(),
        }))
        .filter((p) => p.text.length > 0);
    }
  } else {
    const raw = buffer.toString("utf-8").trim();
    pages = splitTextByPageMarkers(raw);
  }

  const fullText = pages.map((p) => p.text).join("\n\n").trim();
  if (!fullText) {
    throw new Error(
      `No readable text could be extracted from "${filename}".`
    );
  }

  return {
    filename,
    fileType,
    pages,
    fullText,
  };
}

export function splitTextByPageMarkers(rawText: string): PageText[] {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const markerRegex = /(?:^|\n)\s*(?:---\s*Page\s*(\d+)\s*---|\[Page\s*(\d+)\])\s*(?:\n|$)/gi;
  const matches = [...normalized.matchAll(markerRegex)];

  if (matches.length === 0) {
    return [{ pageNumber: 1, text: normalized }];
  }

  const pages: PageText[] = [];
  let cursor = 0;
  let currentPage = 1;

  for (const match of matches) {
    const idx = match.index ?? 0;
    const before = normalized.slice(cursor, idx).trim();
    if (before) {
      pages.push({ pageNumber: currentPage, text: before });
    }
    const parsed = Number(match[1] || match[2]);
    currentPage = Number.isFinite(parsed) && parsed > 0 ? parsed : currentPage + 1;
    cursor = idx + match[0].length;
  }

  const tail = normalized.slice(cursor).trim();
  if (tail) {
    pages.push({ pageNumber: currentPage, text: tail });
  }

  return pages.length > 0 ? pages : [{ pageNumber: 1, text: normalized }];
}

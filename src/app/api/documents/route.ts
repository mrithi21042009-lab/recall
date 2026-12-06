import { NextResponse } from "next/server";
import {
  extractDocumentContent,
  sanitizeFilename,
  validateUploadFile,
} from "@/lib/extractor";
import { splitTextByPageMarkers } from "@/lib/extractor";
import { ingestDocument, listDocuments } from "@/lib/repository";

export async function GET() {
  try {
    const documents = await listDocuments();
    return NextResponse.json({ documents });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to list documents",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const projectName = String(formData.get("project_name") || "General");

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Missing uploaded file." },
          { status: 400 }
        );
      }

      const { normalizedType } = validateUploadFile(file);
      const safeName = sanitizeFilename(file.name);
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const extracted = await extractDocumentContent(
        buffer,
        safeName,
        normalizedType
      );

      const result = await ingestDocument({
        filename: extracted.filename,
        fileType: extracted.fileType,
        projectName,
        pages: extracted.pages,
        fullText: extracted.fullText,
        rawBuffer: buffer,
      });

      return NextResponse.json({
        document: result.document,
        chunks_created: result.chunksCreated,
        events_created: result.eventsCreated,
      });
    }

    const body = await request.json();
    const rawTitle = String(body?.title || "").trim();
    const rawContent = String(body?.content || "").trim();
    const projectName = String(body?.project_name || "General").trim();

    if (!rawTitle || !rawContent) {
      return NextResponse.json(
        { error: "Both title and content are required for manual text input." },
        { status: 400 }
      );
    }

    if (Buffer.byteLength(rawContent, "utf-8") > 2 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Manual text input exceeds 2 MB limit." },
        { status: 400 }
      );
    }

    const baseName = sanitizeFilename(
      rawTitle.endsWith(".txt") ? rawTitle : `${rawTitle}.txt`
    );
    const pages = splitTextByPageMarkers(rawContent);

    const result = await ingestDocument({
      filename: baseName,
      fileType: "text/plain",
      projectName,
      pages,
      fullText: rawContent,
    });

    return NextResponse.json({
      document: result.document,
      chunks_created: result.chunksCreated,
      events_created: result.eventsCreated,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to process document";
    const status = /empty|exceeds|unsupported|required|readable/i.test(message)
      ? 400
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

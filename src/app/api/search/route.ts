import { NextResponse } from "next/server";
import { semanticSearch } from "@/lib/repository";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const query = String(body?.query || "").trim();
    const topK = Number(body?.top_k || 6);

    if (!query) {
      return NextResponse.json(
        { error: "Search query cannot be empty." },
        { status: 400 }
      );
    }

    const results = await semanticSearch(
      query,
      Number.isFinite(topK) ? Math.min(Math.max(topK, 1), 15) : 6
    );
    return NextResponse.json({ results });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Semantic search failed",
      },
      { status: 500 }
    );
  }
}

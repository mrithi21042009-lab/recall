import { NextResponse } from "next/server";
import { listDocuments, listTimelineEvents } from "@/lib/repository";

export async function GET() {
  try {
    const [events, documents] = await Promise.all([
      listTimelineEvents(),
      listDocuments(),
    ]);
    const projects = Array.from(
      new Set([
        ...documents.map((d) => d.project_name),
        ...events.map((e) => e.project_name),
      ])
    ).sort();

    return NextResponse.json({ events, documents, projects });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load memory timeline",
      },
      { status: 500 }
    );
  }
}

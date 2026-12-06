import { NextResponse } from "next/server";
import { getConnectionsGraph } from "@/lib/repository";

export async function GET() {
  try {
    const graph = await getConnectionsGraph();
    return NextResponse.json(graph);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load knowledge connections",
      },
      { status: 500 }
    );
  }
}

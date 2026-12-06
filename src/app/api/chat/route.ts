import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { askEchoChat } from "@/lib/repository";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const question = String(body?.question || "").trim();
    const conversationId =
      String(body?.conversation_id || "").trim() || crypto.randomUUID();

    if (!question) {
      return NextResponse.json(
        { error: "Question cannot be empty." },
        { status: 400 }
      );
    }

    const turn = await askEchoChat({ conversationId, question });
    return NextResponse.json({ turn });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to generate chat answer",
      },
      { status: 500 }
    );
  }
}

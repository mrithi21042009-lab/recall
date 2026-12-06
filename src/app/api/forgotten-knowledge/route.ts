import { NextResponse } from "next/server";
import { discoverForgottenKnowledge } from "@/lib/repository";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const problem = String(body?.problem || "").trim();

    if (!problem) {
      return NextResponse.json(
        { error: "Please describe your current problem or challenge." },
        { status: 400 }
      );
    }

    const result = await discoverForgottenKnowledge(problem);
    return NextResponse.json({
      problem,
      discoveries: result.discoveries,
      ai_mode: result.aiMode,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Forgotten knowledge discovery failed",
      },
      { status: 500 }
    );
  }
}

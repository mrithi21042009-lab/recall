import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/repository";

export async function GET() {
  try {
    const data = await getDashboardData();
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load dashboard data",
      },
      { status: 500 }
    );
  }
}

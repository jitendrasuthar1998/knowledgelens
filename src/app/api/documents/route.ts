import { NextResponse } from "next/server";
import { listDocuments } from "@/lib/db/documents";

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ success: true, documents: [] }, { status: 200 });
  }

  try {
    const documents = await listDocuments();
    return NextResponse.json({ success: true, documents }, { status: 200 });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to list documents.";
    console.error("GET /api/documents error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Internal Server Error",
        message,
      },
      { status: 500 }
    );
  }
}


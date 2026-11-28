import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getDocumentById,
  getDocumentChunks,
  deleteDocument,
} from "@/lib/db/documents";

const uuidSchema = z.string().uuid();

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params;

  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      {
        success: false,
        error: "Bad Request",
        message: "Invalid document ID format.",
      },
      { status: 400 }
    );
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      {
        success: false,
        error: "Service Unavailable",
        message: "Database is not configured.",
      },
      { status: 503 }
    );
  }

  try {
    const [document, chunks] = await Promise.all([
      getDocumentById(id),
      getDocumentChunks(id),
    ]);

    if (!document) {
      return NextResponse.json(
        {
          success: false,
          error: "Not Found",
          message: "Document not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, document, chunks },
      { status: 200 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch document.";
    console.error("GET /api/documents/[id] error:", error);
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

export async function DELETE(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params;

  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      {
        success: false,
        error: "Bad Request",
        message: "Invalid document ID format.",
      },
      { status: 400 }
    );
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      {
        success: false,
        error: "Service Unavailable",
        message: "Database is not configured.",
      },
      { status: 503 }
    );
  }

  try {
    const deleted = await deleteDocument(id);

    if (!deleted) {
      return NextResponse.json(
        {
          success: false,
          error: "Not Found",
          message: "Document not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, deletedId: id },
      { status: 200 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to delete document.";
    console.error("DELETE /api/documents/[id] error:", error);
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


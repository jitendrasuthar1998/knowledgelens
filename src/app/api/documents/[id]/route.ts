import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getDocumentById,
  getDocumentChunks,
  deleteDocument,
} from "@/lib/db/documents";
import { requireAuth, UnauthorizedError } from "@/lib/auth/session";
import { isDemoEmail } from "@/lib/demo/seed";
import { invalidateBotCacheForUser } from "@/lib/db/widget-cache";

const uuidSchema = z.string().uuid();

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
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

      const [document, chunks] = await Promise.all([
        getDocumentById(id, user.id),
        getDocumentChunks(id, user.id),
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
      if (error instanceof UnauthorizedError) {
        return NextResponse.json(
          {
            success: false,
            error: "Unauthorized",
            message: error.message,
          },
          { status: 401 }
        );
      }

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
    try {
      const user = await requireAuth();
      if (isDemoEmail(user.email)) {
        return NextResponse.json(
          {
            success: false,
            error: "Forbidden",
            message: "Demo mode is read-only. Sample documents cannot be deleted.",
          },
          { status: 403 }
        );
      }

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

        const deleted = await deleteDocument(id, user.id);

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

        await invalidateBotCacheForUser(user.id).catch((cacheErr) => {
          console.error("[Widget Cache] Invalidation failed on delete:", cacheErr);
        });

        return NextResponse.json(
          { success: true, deletedId: id },
          { status: 200 }
        );
      } catch (error: unknown) {
        if (error instanceof UnauthorizedError) {
          return NextResponse.json(
            {
              success: false,
              error: "Unauthorized",
              message: error.message,
            },
            { status: 401 }
          );
        }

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

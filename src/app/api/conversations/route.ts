import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";
import { listConversations, createConversation } from "@/lib/db/conversations";
import { requireAuth, UnauthorizedError } from "@/lib/auth/session";
import { isDemoEmail } from "@/lib/demo/seed";

const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  documentId: z.string().uuid("documentId must be a valid UUID.").nullable().optional(),
});

export async function GET() {
  await connection();
  try {
    const user = await requireAuth();

    if (isDemoEmail(user.email) || !process.env.DATABASE_URL) {
      return NextResponse.json(
        { success: true, conversations: [] },
        { status: 200 }
      );
    }

    const conversations = await listConversations(user.id);
    return NextResponse.json(
      { success: true, conversations },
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

    console.error("GET /api/conversations error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Internal Server Error",
        message: "Failed to list conversations.",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();

    if (isDemoEmail(user.email)) {
      return NextResponse.json(
        {
          success: false,
          error: "Forbidden",
          message: "Demo conversations are session-only and not persisted.",
        },
        { status: 403 }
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

    let rawBody: unknown = {};
    try {
      rawBody = await req.json();
    } catch {
      rawBody = {};
    }

    const parsed = createConversationSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Unprocessable Entity",
          message: parsed.error.issues[0]?.message || "Invalid payload.",
        },
        { status: 422 }
      );
    }

    const conversation = await createConversation({
      userId: user.id,
      title: parsed.data.title,
      documentId: parsed.data.documentId ?? null,
    });

    return NextResponse.json(
      { success: true, conversation },
      { status: 201 }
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

    console.error("POST /api/conversations error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Internal Server Error",
        message: "Failed to create conversation.",
      },
      { status: 500 }
    );
  }
}


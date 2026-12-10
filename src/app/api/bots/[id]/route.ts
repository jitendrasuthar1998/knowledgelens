import { NextRequest, NextResponse } from "next/server";
import { requireAuth, UnauthorizedError } from "@/lib/auth/session";
import { isDemoEmail } from "@/lib/demo/seed";
import { deleteBot, updateBot } from "@/lib/db/bots";
import { botIdSchema, updateBotSchema } from "@/lib/validation/bot";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();

    if (isDemoEmail(user.email)) {
      return NextResponse.json(
        {
          success: false,
          error: "Forbidden",
          message: "Demo mode is read-only.",
        },
        { status: 403 }
      );
    }

    const { id } = await ctx.params;
    if (!botIdSchema.safeParse(id).success) {
      return NextResponse.json(
        {
          success: false,
          error: "Bad Request",
          message: "Invalid bot ID format.",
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

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: "Bad Request",
          message: "Request body must be valid JSON.",
        },
        { status: 400 }
      );
    }

    const parsed = updateBotSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Unprocessable Entity",
          message: parsed.error.issues[0]?.message || "Invalid bot settings.",
        },
        { status: 422 }
      );
    }

    const bot = await updateBot(id, user.id, parsed.data);
    if (!bot) {
      return NextResponse.json(
        {
          success: false,
          error: "Not Found",
          message: "Widget not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, bot }, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { success: false, error: "Unauthorized", message: error.message },
        { status: 401 }
      );
    }
    const err = error as Error;
    console.error("PATCH /api/bots/[id] error:", err);
    return NextResponse.json(
      {
        success: false,
        error: "Internal Server Error",
        message: err.message || "Failed to update widget.",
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
          message: "Demo mode is read-only.",
        },
        { status: 403 }
      );
    }

    const { id } = await ctx.params;
    if (!botIdSchema.safeParse(id).success) {
      return NextResponse.json(
        {
          success: false,
          error: "Bad Request",
          message: "Invalid bot ID format.",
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

    const deleted = await deleteBot(id, user.id);
    if (!deleted) {
      return NextResponse.json(
        {
          success: false,
          error: "Not Found",
          message: "Widget not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, deletedId: id }, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { success: false, error: "Unauthorized", message: error.message },
        { status: 401 }
      );
    }
    const err = error as Error;
    console.error("DELETE /api/bots/[id] error:", err);
    return NextResponse.json(
      {
        success: false,
        error: "Internal Server Error",
        message: err.message || "Failed to delete widget.",
      },
      { status: 500 }
    );
  }
}


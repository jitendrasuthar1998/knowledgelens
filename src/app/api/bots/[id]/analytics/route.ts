import { NextRequest, NextResponse } from "next/server";
import { requireAuth, UnauthorizedError } from "@/lib/auth/session";
import { isDemoEmail } from "@/lib/demo/seed";
import { botIdSchema } from "@/lib/validation/bot";
import { getBotAnalytics } from "@/lib/db/widget-analytics";

export async function GET(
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
          message: "Analytics are unavailable in demo mode.",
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

    const analytics = await getBotAnalytics(id, user.id);
    if (!analytics) {
      return NextResponse.json(
        {
          success: false,
          error: "Not Found",
          message: "Widget not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, analytics }, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { success: false, error: "Unauthorized", message: error.message },
        { status: 401 }
      );
    }
    const err = error as Error;
    console.error("GET /api/bots/[id]/analytics error:", err);
    return NextResponse.json(
      {
        success: false,
        error: "Internal Server Error",
        message: err.message || "Failed to load analytics.",
      },
      { status: 500 }
    );
  }
}


import { NextRequest, NextResponse } from "next/server";
import { requireAuth, UnauthorizedError } from "@/lib/auth/session";
import { isDemoEmail } from "@/lib/demo/seed";
import { createBot, listBotsByUser } from "@/lib/db/bots";
import { createBotSchema } from "@/lib/validation/bot";

export async function GET() {
  try {
    const user = await requireAuth();

    if (isDemoEmail(user.email)) {
      return NextResponse.json({ success: true, bots: [] }, { status: 200 });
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

    const bots = await listBotsByUser(user.id);
    return NextResponse.json({ success: true, bots }, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { success: false, error: "Unauthorized", message: error.message },
        { status: 401 }
      );
    }
    const err = error as Error;
    console.error("GET /api/bots error:", err);
    return NextResponse.json(
      {
        success: false,
        error: "Internal Server Error",
        message: err.message || "Failed to fetch embed widgets.",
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
          message:
            "Demo mode is read-only. Sign up free to create your own embeddable widget.",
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

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      rawBody = {};
    }

    const parsed = createBotSchema.safeParse(rawBody);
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

    const bot = await createBot({
      userId: user.id,
      ...parsed.data,
    });

    return NextResponse.json({ success: true, bot }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { success: false, error: "Unauthorized", message: error.message },
        { status: 401 }
      );
    }
    const err = error as Error;
    console.error("POST /api/bots error:", err);
    return NextResponse.json(
      {
        success: false,
        error: "Internal Server Error",
        message: err.message || "Failed to create embed widget.",
      },
      { status: 500 }
    );
  }
}


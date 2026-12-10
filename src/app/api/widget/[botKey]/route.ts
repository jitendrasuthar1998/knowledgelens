import { NextRequest, NextResponse } from "next/server";
import { getBotByPublicKey, PublicBotConfig } from "@/lib/db/bots";
import { botPublicKeySchema } from "@/lib/validation/bot";

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ botKey: string }> }
) {
  try {
    const { botKey } = await ctx.params;

    if (!botPublicKeySchema.safeParse(botKey).success) {
      return NextResponse.json(
        {
          success: false,
          error: "Bad Request",
          message: "Invalid widget key.",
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

    const bot = await getBotByPublicKey(botKey);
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

    const publicConfig: PublicBotConfig = {
      publicKey: bot.publicKey,
      name: bot.name,
      welcomeMessage: bot.welcomeMessage,
      primaryColor: bot.primaryColor,
      isActive: bot.isActive,
    };

    return NextResponse.json(
      { success: true, widget: publicConfig },
      { status: 200 }
    );
  } catch (error: unknown) {
    const err = error as Error;
    console.error("GET /api/widget/[botKey] error:", err);
    return NextResponse.json(
      {
        success: false,
        error: "Internal Server Error",
        message: "Failed to load widget configuration.",
      },
      { status: 500 }
    );
  }
}


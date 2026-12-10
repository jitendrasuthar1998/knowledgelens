import { NextRequest, NextResponse } from "next/server";
import { ensureDemoAccountAndDocument } from "@/lib/demo/seed";
import { signSessionToken, setSessionCookie } from "@/lib/auth/session";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rateLimit = checkRateLimit(`demo:${ip}`, 15, 15 * 60_000);
  if (!rateLimit.allowed) {
    return rateLimitResponse(
      rateLimit.retryAfterSeconds,
      `Too many demo requests. Please try again in ${rateLimit.retryAfterSeconds}s.`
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
    const { user, demoDocumentId } = await ensureDemoAccountAndDocument();

    const token = await signSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
    });
    await setSessionCookie(token);

    return NextResponse.json(
      {
        success: true,
        user,
        demoDocumentId,
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("POST /api/auth/demo error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Internal Server Error",
        message:
          error instanceof Error
            ? error.message
            : "Failed to initialize demo session.",
      },
      { status: 500 }
    );
  }
}


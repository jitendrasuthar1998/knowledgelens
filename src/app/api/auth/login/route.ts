import { NextRequest, NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation/auth";
import { findUserByEmail } from "@/lib/db/users";
import { verifyPassword } from "@/lib/auth/password";
import { signSessionToken, setSessionCookie } from "@/lib/auth/session";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rateLimit = checkRateLimit(`login:${ip}`, 10, 15 * 60_000);
  if (!rateLimit.allowed) {
    return rateLimitResponse(
      rateLimit.retryAfterSeconds,
      `Too many login attempts. Please try again in ${rateLimit.retryAfterSeconds}s.`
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

  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message || "Invalid login credentials.";
    return NextResponse.json(
      {
        success: false,
        error: "Unprocessable Entity",
        message,
      },
      { status: 422 }
    );
  }

  const { email, password } = parsed.data;

  try {
    const user = await findUserByEmail(email);
    const isPasswordValid = user
      ? await verifyPassword(password, user.passwordHash)
      : false;

    if (!user || !isPasswordValid) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized",
          message: "Invalid email or password.",
        },
        { status: 401 }
      );
    }

    const token = await signSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
    });
    await setSessionCookie(token);

    return NextResponse.json(
      {
        success: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Internal Server Error",
        message: "Failed to log in.",
      },
      { status: 500 }
    );
  }
}


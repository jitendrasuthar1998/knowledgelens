import { NextRequest, NextResponse } from "next/server";
import { signupSchema } from "@/lib/validation/auth";
import { initializeDatabase } from "@/lib/db";
import { createUser, findUserByEmail } from "@/lib/db/users";
import { hashPassword } from "@/lib/auth/password";
import { signSessionToken, setSessionCookie } from "@/lib/auth/session";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rateLimit = checkRateLimit(`signup:${ip}`, 10, 15 * 60_000);
  if (!rateLimit.allowed) {
    return rateLimitResponse(
      rateLimit.retryAfterSeconds,
      `Too many signup attempts. Please try again in ${rateLimit.retryAfterSeconds}s.`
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

  const parsed = signupSchema.safeParse(rawBody);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message || "Invalid signup details.";
    return NextResponse.json(
      {
        success: false,
        error: "Unprocessable Entity",
        message,
      },
      { status: 422 }
    );
  }

  const { name, email, password } = parsed.data;

  try {
    await initializeDatabase();

    const existing = await findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        {
          success: false,
          error: "Conflict",
          message: "An account with this email already exists.",
        },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const user = await createUser({ name, email, passwordHash });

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
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const pgCode = (error as { code?: string })?.code;
    if (pgCode === "23505") {
      return NextResponse.json(
        {
          success: false,
          error: "Conflict",
          message: "An account with this email already exists.",
        },
        { status: 409 }
      );
    }

    console.error("POST /api/auth/signup error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Internal Server Error",
        message: "Failed to create account.",
      },
      { status: 500 }
    );
  }
}


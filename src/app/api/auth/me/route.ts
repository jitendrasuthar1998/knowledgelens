import { NextResponse, connection } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";

export async function GET() {
  await connection();
  try {
    const user = await getCurrentUser();
    console.log("user is", user);
    return NextResponse.json({ success: true, user }, { status: 200 });
  } catch (error: unknown) {
    console.error("GET /api/auth/me error:", error);
    return NextResponse.json(
      {
        success: false,
        user: null,
        error: "Internal Server Error",
      },
      { status: 500 }
    );
  }
}


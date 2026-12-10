import { NextRequest, NextResponse, connection } from "next/server";
import { DocumentPurpose, listDocuments } from "@/lib/db/documents";
import { requireAuth, UnauthorizedError } from "@/lib/auth/session";

export async function GET(req: NextRequest) {
  await connection();
  try {
    const user = await requireAuth();
    const rawPurpose = req.nextUrl.searchParams.get("purpose");
    const purpose: DocumentPurpose = rawPurpose === "widget" ? "widget" : "chat";

      if (!process.env.DATABASE_URL) {
        return NextResponse.json(
          { success: true, documents: [] },
          { status: 200 }
        );
      }

      const documents = await listDocuments(user.id, purpose);
      return NextResponse.json({ success: true, documents }, { status: 200 });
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
        error instanceof Error ? error.message : "Failed to list documents.";
      console.error("GET /api/documents error:", error);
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

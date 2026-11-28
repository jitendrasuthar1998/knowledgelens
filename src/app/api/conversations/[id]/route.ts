import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getConversationWithMessages,
  deleteConversation,
} from "@/lib/db/conversations";
import { requireAuth, UnauthorizedError } from "@/lib/auth/session";

const uuidSchema = z.string().uuid();

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await ctx.params;

    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        {
          success: false,
          error: "Bad Request",
          message: "Invalid conversation ID format.",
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

    const data = await getConversationWithMessages(id, user.id);
    if (!data) {
      return NextResponse.json(
        {
          success: false,
          error: "Not Found",
          message: "Conversation not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        conversation: data.conversation,
        messages: data.messages,
      },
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

    console.error("GET /api/conversations/[id] error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Internal Server Error",
        message: "Failed to fetch conversation.",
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
    const { id } = await ctx.params;

    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        {
          success: false,
          error: "Bad Request",
          message: "Invalid conversation ID format.",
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

    const deleted = await deleteConversation(id, user.id);
    if (!deleted) {
      return NextResponse.json(
        {
          success: false,
          error: "Not Found",
          message: "Conversation not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, deletedId: id },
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

    console.error("DELETE /api/conversations/[id] error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Internal Server Error",
        message: "Failed to delete conversation.",
      },
      { status: 500 }
    );
  }
}


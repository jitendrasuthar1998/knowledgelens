import { z } from "zod";
import { chatMessageSchema } from "./chat";

export const botIdSchema = z.string().uuid("Invalid bot ID format.");
export const botPublicKeySchema = z
  .string()
  .trim()
  .regex(/^kl_pub_[a-zA-Z0-9_-]{8,64}$/, "Invalid widget key format.");

export const widgetChatRequestSchema = z
  .object({
    botKey: botPublicKeySchema,
    messages: z
      .array(chatMessageSchema)
      .min(1, "At least one message is required.")
      .max(20, "Conversation history limit exceeded (max 20 messages)."),
    visitorId: z.string().trim().min(1).max(100).optional(),
    pageUrl: z.string().trim().max(500).optional(),
  })
  .refine(
    (data) => data.messages[data.messages.length - 1]?.role === "user",
    {
      message: "The last message in the conversation must be from the user.",
      path: ["messages"],
    }
  );

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Primary color must be a valid 6-digit hex code (e.g. #18181b).");

const originSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .transform((val, ctx) => {
    try {
      const parsed = new URL(val);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Origin must use http:// or https:// (${val})`,
        });
        return z.NEVER;
      }
      return parsed.origin;
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Invalid origin URL: ${val}`,
      });
      return z.NEVER;
    }
  });

export const createBotSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Bot name cannot be empty.")
    .max(60, "Bot name must be 60 characters or fewer.")
    .optional(),
  welcomeMessage: z
    .string()
    .trim()
    .min(1, "Welcome message cannot be empty.")
    .max(300, "Welcome message must be 300 characters or fewer.")
    .optional(),
  primaryColor: hexColorSchema.optional(),
  allowedOrigins: z
    .array(originSchema)
    .max(20, "You can add at most 20 allowed origins.")
    .optional(),
});

export const updateBotSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Bot name cannot be empty.")
    .max(60, "Bot name must be 60 characters or fewer.")
    .optional(),
  welcomeMessage: z
    .string()
    .trim()
    .min(1, "Welcome message cannot be empty.")
    .max(300, "Welcome message must be 300 characters or fewer.")
    .optional(),
  primaryColor: hexColorSchema.optional(),
  allowedOrigins: z
    .array(originSchema)
    .max(20, "You can add at most 20 allowed origins.")
    .optional(),
  isActive: z.boolean().optional(),
});


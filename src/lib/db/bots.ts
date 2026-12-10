import { randomBytes, randomUUID } from "crypto";
import { initializeDatabase, query } from "./index";

export interface BotConfig {
  id: string;
  userId: string;
  publicKey: string;
  name: string;
  welcomeMessage: string;
  primaryColor: string;
  allowedOrigins: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicBotConfig {
  publicKey: string;
  name: string;
  welcomeMessage: string;
  primaryColor: string;
  isActive: boolean;
}

export interface CreateBotInput {
  userId: string;
  name?: string;
  welcomeMessage?: string;
  primaryColor?: string;
  allowedOrigins?: string[];
}

export interface UpdateBotInput {
  name?: string;
  welcomeMessage?: string;
  primaryColor?: string;
  allowedOrigins?: string[];
  isActive?: boolean;
}

interface BotRow {
  id: string;
  userId: string;
  publicKey: string;
  name: string;
  welcomeMessage: string;
  primaryColor: string;
  allowedOrigins: string[];
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

function mapBotRow(row: BotRow): BotConfig {
  return {
    ...row,
    allowedOrigins: Array.isArray(row.allowedOrigins) ? row.allowedOrigins : [],
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
    updatedAt:
      row.updatedAt instanceof Date
        ? row.updatedAt.toISOString()
        : String(row.updatedAt),
  };
}

export function generateBotPublicKey(): string {
  return `kl_pub_${randomBytes(12).toString("hex")}`;
}

const BOT_SELECT_COLUMNS = `
  id,
  user_id AS "userId",
  public_key AS "publicKey",
  name,
  welcome_message AS "welcomeMessage",
  primary_color AS "primaryColor",
  allowed_origins AS "allowedOrigins",
  is_active AS "isActive",
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`;

/**
 * Creates a new embeddable widget/bot configuration for an authenticated owner.
 */
export async function createBot(input: CreateBotInput): Promise<BotConfig> {
  await initializeDatabase();

  const id = randomUUID();
  const publicKey = generateBotPublicKey();
  const name = input.name?.trim() || "AI Assistant";
  const welcomeMessage =
    input.welcomeMessage?.trim() || "Hi! How can I help you today?";
  const primaryColor = input.primaryColor?.trim() || "#18181b";
  const allowedOrigins = input.allowedOrigins ?? [];

  const result = await query<BotRow>(
    `
    INSERT INTO bots (
      id, user_id, public_key, name, welcome_message, primary_color, allowed_origins
    )
    VALUES ($1::UUID, $2::UUID, $3, $4, $5, $6, $7::TEXT[])
    RETURNING ${BOT_SELECT_COLUMNS};
    `,
    [id, input.userId, publicKey, name, welcomeMessage, primaryColor, allowedOrigins]
  );

  return mapBotRow(result.rows[0]);
}

/**
 * Lists all bots owned by a given user, newest first.
 */
export async function listBotsByUser(userId: string): Promise<BotConfig[]> {
  await initializeDatabase();

  const result = await query<BotRow>(
    `
    SELECT ${BOT_SELECT_COLUMNS}
    FROM bots
    WHERE user_id = $1::UUID
    ORDER BY created_at DESC;
    `,
    [userId]
  );

  return result.rows.map(mapBotRow);
}

/**
 * Fetches a single bot owned by the given user.
 */
export async function getBotById(
  id: string,
  userId: string
): Promise<BotConfig | null> {
  await initializeDatabase();

  const result = await query<BotRow>(
    `
    SELECT ${BOT_SELECT_COLUMNS}
    FROM bots
    WHERE id = $1::UUID AND user_id = $2::UUID
    LIMIT 1;
    `,
    [id, userId]
  );

  return result.rows[0] ? mapBotRow(result.rows[0]) : null;
}

/**
 * Fetches a bot by its public key (`kl_pub_...`) for public widget endpoints.
 */
export async function getBotByPublicKey(
  publicKey: string
): Promise<BotConfig | null> {
  await initializeDatabase();

  const result = await query<BotRow>(
    `
    SELECT ${BOT_SELECT_COLUMNS}
    FROM bots
    WHERE public_key = $1
    LIMIT 1;
    `,
    [publicKey]
  );

  return result.rows[0] ? mapBotRow(result.rows[0]) : null;
}

/**
 * Updates an owner's bot configuration. Returns null if not found or not owned.
 */
export async function updateBot(
  id: string,
  userId: string,
  updates: UpdateBotInput
): Promise<BotConfig | null> {
  await initializeDatabase();

  const setClauses: string[] = [];
  const params: unknown[] = [id, userId];

  if (updates.name !== undefined) {
    params.push(updates.name.trim());
    setClauses.push(`name = $${params.length}`);
  }
  if (updates.welcomeMessage !== undefined) {
    params.push(updates.welcomeMessage.trim());
    setClauses.push(`welcome_message = $${params.length}`);
  }
  if (updates.primaryColor !== undefined) {
    params.push(updates.primaryColor.trim());
    setClauses.push(`primary_color = $${params.length}`);
  }
  if (updates.allowedOrigins !== undefined) {
    params.push(updates.allowedOrigins);
    setClauses.push(`allowed_origins = $${params.length}::TEXT[]`);
  }
  if (updates.isActive !== undefined) {
    params.push(updates.isActive);
    setClauses.push(`is_active = $${params.length}`);
  }

  if (setClauses.length === 0) {
    return getBotById(id, userId);
  }

  setClauses.push(`updated_at = NOW()`);

  const result = await query<BotRow>(
    `
    UPDATE bots
    SET ${setClauses.join(", ")}
    WHERE id = $1::UUID AND user_id = $2::UUID
    RETURNING ${BOT_SELECT_COLUMNS};
    `,
    params
  );

  return result.rows[0] ? mapBotRow(result.rows[0]) : null;
}

/**
 * Deletes an owner's bot configuration.
 */
export async function deleteBot(id: string, userId: string): Promise<boolean> {
  await initializeDatabase();

  const result = await query<{ id: string }>(
    `
    DELETE FROM bots
    WHERE id = $1::UUID AND user_id = $2::UUID
    RETURNING id;
    `,
    [id, userId]
  );

  return result.rows.length > 0;
}


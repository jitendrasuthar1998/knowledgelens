import { query, initializeDatabase } from "./index";

export interface DbUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

/**
 * Creates a new user record in PostgreSQL.
 * Normalizes email to lowercase and ensures schema is initialized.
 */
export async function createUser(params: {
  name: string;
  email: string;
  passwordHash: string;
}): Promise<PublicUser> {
  await initializeDatabase();

  const id = crypto.randomUUID();
  const normalizedEmail = params.email.trim().toLowerCase();

  const result = await query<{
    id: string;
    name: string;
    email: string;
    createdAt: Date | string;
  }>(
    `
    INSERT INTO users (id, name, email, password_hash)
    VALUES ($1::UUID, $2, $3, $4)
    RETURNING id, name, email, created_at AS "createdAt";
    `,
    [id, params.name.trim(), normalizedEmail, params.passwordHash]
  );

  const row = result.rows[0];
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
  };
}

/**
 * Finds a user by email (includes passwordHash for login verification).
 */
export async function findUserByEmail(email: string): Promise<DbUser | null> {
  const normalizedEmail = email.trim().toLowerCase();

  const result = await query<{
    id: string;
    name: string;
    email: string;
    passwordHash: string;
    createdAt: Date | string;
  }>(
    `
    SELECT
      id,
      name,
      email,
      password_hash AS "passwordHash",
      created_at AS "createdAt"
    FROM users
    WHERE email = $1;
    `,
    [normalizedEmail]
  );

  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  return {
    ...row,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
  };
}

/**
 * Finds a user's public profile by ID (never returns passwordHash).
 */
export async function findUserById(id: string): Promise<PublicUser | null> {
  const result = await query<{
    id: string;
    name: string;
    email: string;
    createdAt: Date | string;
  }>(
    `
    SELECT
      id,
      name,
      email,
      created_at AS "createdAt"
    FROM users
    WHERE id = $1::UUID;
    `,
    [id]
  );

  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
  };
}


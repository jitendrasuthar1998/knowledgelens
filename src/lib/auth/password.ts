import bcrypt from "bcryptjs";

const BCRYPT_COST = 12;

/**
 * Hashes a plaintext password using bcrypt with a per-password random salt.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

/**
 * Compares a plaintext password against a stored bcrypt hash in constant time.
 */
export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}


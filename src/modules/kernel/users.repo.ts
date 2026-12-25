import { query } from "@/core/db/client";
import type { PublicUser, UserRow } from "./types";

/**
 * Looks up a user by phone number for authentication.
 */
export async function findUserByPhone(phone: string): Promise<UserRow | null> {
  const result = await query<UserRow>(
    `SELECT id, name, phone, password_hash, role, is_active, created_at::text
     FROM users
     WHERE phone = $1
     LIMIT 1`,
    [phone]
  );
  return result.rows[0] ?? null;
}

/**
 * Returns a safe user projection (without password_hash) when the account is active.
 */
export async function findActiveUserById(id: string): Promise<PublicUser | null> {
  const result = await query<PublicUser>(
    `SELECT id, name, phone, role, is_active, created_at::text
     FROM users
     WHERE id = $1 AND is_active = TRUE
     LIMIT 1`,
    [id]
  );
  return result.rows[0] ?? null;
}

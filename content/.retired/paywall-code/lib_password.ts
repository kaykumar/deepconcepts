/**
 * Password hashing, kept free of any Next.js import so it can be exercised
 * outside a request context.
 */

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const N = 16384; // scrypt cost

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, 64, { N });
  return `scrypt$${N}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, cost, salt, key] = stored.split("$");
  if (scheme !== "scrypt") return false;
  const expected = Buffer.from(key, "base64");
  const actual = scryptSync(password, Buffer.from(salt, "base64"), expected.length, {
    N: Number(cost),
  });
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function validateCredentials(email: unknown, password: unknown): string | null {
  if (typeof email !== "string" || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return "Enter a valid email address.";
  }
  if (typeof password !== "string" || password.length < 10) {
    return "Passwords need at least 10 characters.";
  }
  return null;
}

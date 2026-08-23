/**
 * Session auth. Passwords are scrypt-hashed, sessions are opaque random ids in
 * an httpOnly cookie. No auth library — the surface here is small enough that
 * a dependency would be more code to audit, not less.
 */

import { cookies } from "next/headers";
import { randomBytes, randomUUID } from "node:crypto";
import {
  createSession,
  createUser,
  deleteSession,
  findUserByEmail,
  userForSession,
  type User,
} from "./db.ts";
import { hashPassword, verifyPassword } from "./password.ts";

export { hashPassword, verifyPassword, validateCredentials } from "./password.ts";

const COOKIE = "dc_session";

export async function currentUser(): Promise<User | null> {
  const jar = await cookies();
  const id = jar.get(COOKIE)?.value;
  if (!id) return null;
  return userForSession(id);
}

export async function signIn(email: string, password: string): Promise<User | null> {
  const user = findUserByEmail(email);
  if (!user || !verifyPassword(password, user.password_hash)) return null;
  await startSession(user.id);
  return user;
}

export async function signUp(email: string, password: string): Promise<User> {
  if (findUserByEmail(email)) throw new AuthError("That email already has an account.");
  const user = createUser(email, hashPassword(password), randomUUID());
  await startSession(user.id);
  return user;
}

export async function signOut() {
  const jar = await cookies();
  const id = jar.get(COOKIE)?.value;
  if (id) deleteSession(id);
  jar.delete(COOKIE);
}

async function startSession(userId: string) {
  const { id, expires } = createSession(userId, randomBytes(32).toString("base64url"));
  const jar = await cookies();
  jar.set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export class AuthError extends Error {}

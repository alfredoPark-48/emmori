import { cookies } from "next/headers";
import { SESSION_COOKIE, readSessionToken } from "./auth";
import { findUserById } from "./users";
import type { User } from "@/lib/types";

/**
 * The signed-in user, or null. Always read the role from here: the browser's
 * copy is a convenience for rendering and is not trusted for access control.
 */
export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const userId = readSessionToken(token);
  if (!userId) return null;
  return findUserById(userId);
}

import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  VISITOR_COOKIE,
  newVisitorId,
  readSessionToken,
  readVisitorToken,
} from "./auth";
import { findSessionUser } from "./users";
import type { CartOwner } from "./cart";
import type { User } from "@/lib/types";

/**
 * The signed-in user, or null. Always read the role from here: the browser's
 * copy is a convenience for rendering and is not trusted for access control.
 */
export async function currentUser(): Promise<User | null> {
  const session = readSessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) return null;
  return findSessionUser(session.id, session.issuedAt);
}

export async function visitorId(): Promise<string | null> {
  return readVisitorToken((await cookies()).get(VISITOR_COOKIE)?.value);
}

/**
 * Who the current cart belongs to: a signed-in account owns its own cart,
 * anyone else owns one keyed to a visitor cookie.
 *
 * `issueVisitor` is set when a visitor id had to be minted, so the write that
 * asked for it can send the cookie back. A read never mints one, which keeps
 * crawlers and glancing visits from leaving empty carts behind.
 */
export async function cartOwner(
  options: { create: boolean } = { create: false },
): Promise<{ owner: CartOwner | null; issueVisitor?: string }> {
  const user = await currentUser();
  if (user) return { owner: { userId: user.id } };

  const existing = await visitorId();
  if (existing) return { owner: { visitorId: existing } };

  if (!options.create) return { owner: null };

  const minted = newVisitorId();
  return { owner: { visitorId: minted }, issueVisitor: minted };
}

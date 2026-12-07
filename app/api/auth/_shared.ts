import { NextResponse } from "next/server";
import { DatabaseUnavailable } from "@/lib/server/db";
import { withTransaction } from "@/lib/server/db";
import { mergeVisitorCart } from "@/lib/server/cart";
import { visitorId } from "@/lib/server/session";
import {
  SESSION_COOKIE,
  createSessionToken,
  SESSION_MAX_AGE,
  VISITOR_COOKIE,
  VISITOR_MAX_AGE,
  createVisitorToken,
} from "@/lib/server/auth";

export const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status });

/** Keeps a configuration problem distinguishable from a bad password. */
export function handleError(error: unknown): NextResponse {
  if (error instanceof DatabaseUnavailable) {
    return fail("El servicio de cuentas no está disponible.", 503);
  }
  console.error("[auth]", error);
  return fail("Algo salió mal. Inténtalo de nuevo.", 500);
}

/**
 * httpOnly keeps the token away from scripts; lax still sends it on ordinary
 * navigation while refusing cross-site form posts, which is what stands in
 * for CSRF protection on these JSON routes.
 */
const cookieOptions = (maxAge: number) =>
  ({
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(SESSION_COOKIE, token, cookieOptions(SESSION_MAX_AGE));
  return response;
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", cookieOptions(0));
  return response;
}

export function setVisitorCookie(response: NextResponse, visitorId: string) {
  response.cookies.set(
    VISITOR_COOKIE,
    createVisitorToken(visitorId),
    cookieOptions(VISITOR_MAX_AGE),
  );
  return response;
}

/** Called on sign-in: the visitor cart has been folded into the account. */
export function clearVisitorCookie(response: NextResponse) {
  response.cookies.set(VISITOR_COOKIE, "", cookieOptions(0));
  return response;
}

export function readCredentials(body: unknown) {
  const data = (body ?? {}) as Record<string, unknown>;
  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const password = typeof data.password === "string" ? data.password : "";
  const name = typeof data.name === "string" ? data.name.trim() : "";
  return { email, password, name };
}

/**
 * Finishes a sign-in: folds anything the visitor had in their bag into the
 * account, drops the visitor cookie, and sets the session cookie.
 *
 * The merge is best-effort. A cart that fails to move is worth a log, not a
 * failed sign-in, so the session is still issued either way.
 */
export async function completeSignIn(
  response: NextResponse,
  userId: string,
): Promise<NextResponse> {
  const visitor = await visitorId();
  if (visitor) {
    try {
      await withTransaction((client) =>
        mergeVisitorCart(client, userId, visitor),
      );
    } catch (error) {
      console.error("[auth] could not merge the visitor cart", error);
    }
    clearVisitorCookie(response);
  }
  return setSessionCookie(response, createSessionToken(userId));
}

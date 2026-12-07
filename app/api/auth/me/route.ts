import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  createSessionToken,
  readSessionToken,
} from "@/lib/server/auth";
import { applyProfileUpdate } from "@/lib/server/profile";
import { findSessionUser } from "@/lib/server/users";
import {
  clearSessionCookie,
  fail,
  handleError,
  setSessionCookie,
} from "../_shared";

export async function GET() {
  // Deliberately outside the try: cookies() signals a dynamic bailout by
  // throwing, and catching that would hide it from the framework.
  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  try {
    const session = readSessionToken(token);
    if (!session) return NextResponse.json({ user: null });

    const user = await findSessionUser(session.id, session.issuedAt);
    // Signed correctly, but the row is gone or the password has changed
    // since: drop the cookie rather than loop.
    if (!user) return clearSessionCookie(NextResponse.json({ user: null }));

    return NextResponse.json({ user });
  } catch (error) {
    return handleError(error);
  }
}

/** Updates the account card. */
export async function PATCH(request: Request) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  try {
    const session = readSessionToken(token);
    if (!session) return fail("Inicia sesión.", 401);

    const current = await findSessionUser(session.id, session.issuedAt);
    if (!current) {
      return clearSessionCookie(fail("Inicia sesión de nuevo.", 401));
    }

    const result = await applyProfileUpdate(current, await request.json());
    if (!result.ok) return fail(result.message, result.status);

    const response = NextResponse.json({ user: result.user });
    // The new password just invalidated every token issued before it,
    // including the one that sent this request, so this browser gets a
    // fresh one rather than being signed out of the change it just made.
    if (result.passwordChanged) {
      setSessionCookie(response, createSessionToken(result.user.id));
    }
    return response;
  } catch (error) {
    return handleError(error);
  }
}

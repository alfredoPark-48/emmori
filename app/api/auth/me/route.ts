import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, readSessionToken } from "@/lib/server/auth";
import { findUserById } from "@/lib/server/users";
import { clearSessionCookie, handleError } from "../_shared";

export async function GET() {
  // Deliberately outside the try: cookies() signals a dynamic bailout by
  // throwing, and catching that would hide it from the framework.
  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  try {
    const userId = readSessionToken(token);
    if (!userId) return NextResponse.json({ user: null });

    const user = await findUserById(userId);
    // Signed correctly, but the row is gone: drop the cookie rather than loop.
    if (!user) return clearSessionCookie(NextResponse.json({ user: null }));

    return NextResponse.json({ user });
  } catch (error) {
    return handleError(error);
  }
}

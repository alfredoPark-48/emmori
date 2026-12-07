import { NextResponse } from "next/server";
import { DatabaseUnavailable } from "@/lib/server/db";
import { SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/server/auth";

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

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return response;
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export function readCredentials(body: unknown) {
  const data = (body ?? {}) as Record<string, unknown>;
  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const password = typeof data.password === "string" ? data.password : "";
  const name = typeof data.name === "string" ? data.name.trim() : "";
  return { email, password, name };
}

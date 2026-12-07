import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { suggestAddresses } from "@/lib/server/places";
import { currentUser } from "@/lib/server/session";
import { fail, handleError } from "../auth/_shared";

const MIN_QUERY = 3;
const MAX_QUERY = 200;

/**
 * Every call costs money at Google, so the route is not left open.
 *
 * In-memory and per-instance, which is the right weight here: it blunts a
 * script hammering the endpoint, and a restart losing the counters is
 * harmless. Anything stronger belongs in the database or a proxy.
 */
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 40;
const hits = new Map<string, { count: number; resetAt: number }>();

function overLimit(userId: string): boolean {
  const now = Date.now();
  const seen = hits.get(userId);

  if (!seen || now > seen.resetAt) {
    hits.set(userId, { count: 1, resetAt: now + WINDOW_MS });
    // Opportunistic sweep, so the map cannot grow without bound.
    if (hits.size > 500) {
      for (const [key, value] of hits) if (now > value.resetAt) hits.delete(key);
    }
    return false;
  }

  seen.count += 1;
  return seen.count > MAX_PER_WINDOW;
}

export async function GET(request: Request) {
  await cookies();
  try {
    // Checkout is behind sign-in, so requiring it here costs nothing and
    // keeps anonymous traffic off a billed API.
    const user = await currentUser();
    if (!user) return fail("Inicia sesión.", 401);
    if (overLimit(user.id)) return fail("Demasiadas búsquedas.", 429);

    const query = (new URL(request.url).searchParams.get("q") ?? "").trim();
    // Too short to be a useful address, and not worth paying for.
    if (query.length < MIN_QUERY || query.length > MAX_QUERY) {
      return NextResponse.json({ suggestions: [] });
    }

    const token = new URL(request.url).searchParams.get("session") ?? "";
    return NextResponse.json({
      suggestions: await suggestAddresses(query, token),
    });
  } catch (error) {
    return handleError(error);
  }
}

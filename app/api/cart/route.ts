import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  InvalidCartLine,
  addToCart,
  changeQty,
  clearCart,
  getCart,
} from "@/lib/server/cart";
import { cartOwner } from "@/lib/server/session";
import { fail, handleError, setVisitorCookie } from "../auth/_shared";
import type { CartLine } from "@/lib/types";

/** Attaches the visitor cookie when one was minted for this write. */
function respond(items: CartLine[], issueVisitor?: string) {
  const response = NextResponse.json({ items });
  return issueVisitor ? setVisitorCookie(response, issueVisitor) : response;
}

export async function GET() {
  await cookies();
  try {
    const { owner } = await cartOwner();
    // Nobody yet: an empty bag, and no row written for a passing visit.
    if (!owner) return NextResponse.json({ items: [] });
    return NextResponse.json({ items: await getCart(owner) });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  await cookies();
  try {
    const { owner, issueVisitor } = await cartOwner({ create: true });
    if (!owner) return fail("No pudimos abrir tu bolsa.", 500);

    const body = (await request.json()) as { line?: unknown };
    return respond(await addToCart(owner, body.line), issueVisitor);
  } catch (error) {
    if (error instanceof InvalidCartLine) return fail(error.message, 400);
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  await cookies();
  try {
    const { owner } = await cartOwner();
    if (!owner) return NextResponse.json({ items: [] });

    const body = (await request.json()) as { line?: unknown; delta?: unknown };
    return NextResponse.json({
      items: await changeQty(owner, body.line, body.delta),
    });
  } catch (error) {
    if (error instanceof InvalidCartLine) return fail(error.message, 400);
    return handleError(error);
  }
}

export async function DELETE() {
  await cookies();
  try {
    const { owner } = await cartOwner();
    if (owner) await clearCart(owner);
    return NextResponse.json({ items: [] });
  } catch (error) {
    return handleError(error);
  }
}

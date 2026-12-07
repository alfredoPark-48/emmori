import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createOrder, listAllOrders, listOrdersForUser, InvalidOrder } from "@/lib/server/orders";
import { currentUser } from "@/lib/server/session";
import { fail, handleError } from "../auth/_shared";

export async function GET() {
  await cookies(); // mark dynamic before any work
  try {
    const user = await currentUser();
    if (!user) return fail("Inicia sesión para ver tus pedidos.", 401);

    // An admin sees the whole store; everyone else only their own rows.
    const orders =
      user.role === "admin"
        ? await listAllOrders()
        : await listOrdersForUser(user.id);

    return NextResponse.json({ orders });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  await cookies();
  try {
    const user = await currentUser();
    if (!user) return fail("Inicia sesión para completar tu pedido.", 401);

    const body = (await request.json()) as {
      items?: unknown;
      customer?: unknown;
    };
    // The order is attached to the session's user, never to an id in the body.
    const order = await createOrder(user.id, body.items, body.customer);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    if (error instanceof InvalidOrder) return fail(error.message, 400);
    return handleError(error);
  }
}

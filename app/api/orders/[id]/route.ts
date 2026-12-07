import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isOrderStatus, setOrderStatus } from "@/lib/server/orders";
import { currentUser } from "@/lib/server/session";
import { fail, handleError } from "../../auth/_shared";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await cookies();
  try {
    const user = await currentUser();
    // Changing a status is an admin action, checked here rather than relying
    // on the panel being hidden in the interface.
    if (!user) return fail("Inicia sesión.", 401);
    if (user.role !== "admin") return fail("No tienes permiso.", 403);

    const { id } = await params;
    const body = (await request.json()) as { status?: unknown };
    if (!isOrderStatus(body.status)) return fail("Estado inválido.", 400);

    const order = await setOrderStatus(id, body.status);
    if (!order) return fail("Ese pedido no existe.", 404);

    return NextResponse.json({ order });
  } catch (error) {
    return handleError(error);
  }
}

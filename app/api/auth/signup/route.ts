import { NextResponse } from "next/server";
import { createUser } from "@/lib/server/users";
import { completeSignIn, fail, handleError, readCredentials } from "../_shared";

export async function POST(request: Request) {
  try {
    const { email, name, password } = readCredentials(await request.json());
    if (!email || !name || !password) {
      return fail("Completa tu nombre, correo y contraseña.", 400);
    }
    if (password.length < 8) {
      return fail("La contraseña necesita al menos 8 caracteres.", 400);
    }

    // Always created as guest: the role is never taken from the request.
    const user = await createUser(email, name, password);
    if (!user) return fail("Ese correo ya está registrado.", 409);

    return completeSignIn(
      NextResponse.json({ user }, { status: 201 }),
      user.id,
    );
  } catch (error) {
    return handleError(error);
  }
}

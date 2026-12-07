import { NextResponse } from "next/server";
import { createSessionToken, hashPassword, verifyPassword } from "@/lib/server/auth";
import { findUserForLogin } from "@/lib/server/users";
import { fail, handleError, readCredentials, setSessionCookie } from "../_shared";

/** Hashed once per process, purely to give unknown addresses equal cost. */
const decoyHash = hashPassword("emmori-decoy-never-matches");

export async function POST(request: Request) {
  try {
    const { email, password } = readCredentials(await request.json());
    if (!email || !password) {
      return fail("Escribe tu correo y contraseña.", 400);
    }

    const record = await findUserForLogin(email);
    // An unknown address still pays for one hash comparison, so response time
    // does not reveal whether it is registered; the message is identical too.
    const ok = await verifyPassword(password, record?.password ?? (await decoyHash));
    if (!record || !ok) {
      return fail("Correo o contraseña incorrectos.", 401);
    }

    const user = {
      id: record.id,
      email: record.email,
      name: record.name,
      role: record.role,
    };
    return setSessionCookie(
      NextResponse.json({ user }),
      createSessionToken(user.id),
    );
  } catch (error) {
    return handleError(error);
  }
}

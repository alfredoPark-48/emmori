import type { User } from "@/lib/types";
import { hashPassword, verifyPassword } from "./auth";
import { findUserForLogin, updateProfile } from "./users";

/**
 * Changing the account card: what may be changed, and what it costs to
 * change it.
 *
 * The name and the telephone are ordinary edits. The address and the
 * password are not: either one is enough to take the account over, so both
 * ask for the current password first. A stolen session is then still a
 * stolen session, but it cannot be turned into a permanent one.
 */

export type ProfileResult =
  | { ok: true; user: User; passwordChanged: boolean }
  | { ok: false; status: number; message: string };

const MIN_PASSWORD = 8;
/** scrypt is deliberately slow; an unbounded password is a way to tie up a core. */
const MAX_PASSWORD = 200;
const MAX_NAME = 60;
const MAX_EMAIL = 120;

/** Deliberately loose. The address is confirmed by use, not by a pattern. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const text = (value: unknown): string =>
  typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";

/**
 * Keeps the digits and nothing else, so the same number typed as
 * 55 1234 5678, (55) 1234-5678 or +52 55 1234 5678 is stored one way.
 */
const digits = (value: unknown): string =>
  typeof value === "string" ? value.replace(/\D/g, "") : "";

export async function applyProfileUpdate(
  current: User,
  body: unknown,
): Promise<ProfileResult> {
  const data = (body ?? {}) as Record<string, unknown>;

  const firstName = text(data.firstName);
  const lastName = text(data.lastName);
  const phone = digits(data.phone);
  const email =
    typeof data.email === "string"
      ? data.email.trim().toLowerCase()
      : current.email;
  const currentPassword =
    typeof data.currentPassword === "string" ? data.currentPassword : "";
  const newPassword =
    typeof data.newPassword === "string" ? data.newPassword : "";

  if (!firstName) return bad("Escribe tu nombre.");
  if (firstName.length > MAX_NAME || lastName.length > MAX_NAME) {
    return bad(`Nombre y apellido admiten hasta ${MAX_NAME} caracteres.`);
  }
  if (email.length > MAX_EMAIL || !EMAIL.test(email)) {
    return bad("Ese correo no parece válido.");
  }
  // Ten digits is a Mexican number; more allows a country code in front.
  if (phone && (phone.length < 10 || phone.length > 15)) {
    return bad("El teléfono necesita 10 dígitos.");
  }

  const changingEmail = email !== current.email;
  const changingPassword = newPassword.length > 0;

  if (changingPassword) {
    if (newPassword.length < MIN_PASSWORD) {
      return bad(`La contraseña necesita al menos ${MIN_PASSWORD} caracteres.`);
    }
    if (newPassword.length > MAX_PASSWORD) {
      return bad("Esa contraseña es demasiado larga.");
    }
  }

  let passwordHash: string | undefined;
  let passwordChangedAt: Date | undefined;

  if (changingEmail || changingPassword) {
    if (!currentPassword) {
      return bad("Escribe tu contraseña actual para confirmar el cambio.");
    }
    // Read by address rather than id: the row holds the hash, which the
    // public shape of a user deliberately does not carry.
    const stored = await findUserForLogin(current.email);
    if (!stored || !(await verifyPassword(currentPassword, stored.password))) {
      return {
        ok: false,
        status: 403,
        message: "La contraseña actual no coincide.",
      };
    }
    if (changingPassword) {
      passwordHash = await hashPassword(newPassword);
      // The application's own clock, the same one that stamps a token, so
      // the session issued moments from now is never judged to be older.
      passwordChangedAt = new Date();
    }
  }

  const user = await updateProfile(current.id, {
    email,
    firstName,
    lastName,
    phone,
    passwordHash,
    passwordChangedAt,
  });
  if (!user) {
    return {
      ok: false,
      status: 409,
      message: "Ese correo ya está registrado.",
    };
  }

  return { ok: true, user, passwordChanged: Boolean(passwordHash) };
}

const bad = (message: string): ProfileResult => ({
  ok: false,
  status: 400,
  message,
});

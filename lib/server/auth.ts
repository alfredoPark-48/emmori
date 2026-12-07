import {
  createHmac,
  randomBytes,
  scrypt as scryptCb,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

const KEY_LENGTH = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, KEY_LENGTH);
  return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const [scheme, saltHex, keyHex] = stored.split(":");
  if (scheme !== "scrypt" || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, "hex");
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), KEY_LENGTH);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * Railway mints SESSION_SECRET with ${{secret(48)}}. If the reference ever
 * fails to resolve the literal template would be served as the signing key,
 * which is public knowledge, so refuse to sign anything with it.
 */
function signingKey(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.includes("${{")) {
    throw new Error("SESSION_SECRET is missing or unresolved");
  }
  return secret;
}

const SESSION_DAYS = 7;
export const SESSION_COOKIE = "emmori_session";
export const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60;

const sign = (payload: string) =>
  createHmac("sha256", signingKey()).update(payload).digest("base64url");

export function createSessionToken(userId: string): string {
  const payload = `${userId}.${Date.now() + SESSION_MAX_AGE * 1000}`;
  return `${payload}.${sign(payload)}`;
}

/** Returns the user id, or null if the token is absent, forged or expired. */
export function readSessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const cut = token.lastIndexOf(".");
  if (cut < 1) return null;
  const payload = token.slice(0, cut);
  const provided = Buffer.from(token.slice(cut + 1));
  const expected = Buffer.from(sign(payload));
  if (provided.length !== expected.length) return null;
  if (!timingSafeEqual(provided, expected)) return null;

  const dot = payload.lastIndexOf(".");
  const userId = payload.slice(0, dot);
  const expiresAt = Number(payload.slice(dot + 1));
  if (!userId || !Number.isFinite(expiresAt) || expiresAt < Date.now()) {
    return null;
  }
  return userId;
}

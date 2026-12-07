import {
  createHmac,
  randomBytes,
  randomUUID,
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
  if (secret && !secret.includes("${{")) return secret;

  // Outside production a fixed key keeps local development working with no
  // setup. It is not a secret and never reaches a deployed environment.
  if (process.env.NODE_ENV !== "production") {
    return "emmori-development-only-signing-key";
  }
  throw new Error("SESSION_SECRET is missing or unresolved");
}

const SESSION_DAYS = 7;
export const SESSION_COOKIE = "emmori_session";
export const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60;

const VISITOR_DAYS = 30;
export const VISITOR_COOKIE = "emmori_visitor";
export const VISITOR_MAX_AGE = VISITOR_DAYS * 24 * 60 * 60;

/**
 * The purpose is signed along with the id, so a visitor cookie can never be
 * replayed as a session cookie: the signature simply will not match.
 */
type Purpose = "session" | "visitor";

const sign = (purpose: Purpose, payload: string) =>
  createHmac("sha256", signingKey())
    .update(`${purpose}|${payload}`)
    .digest("base64url");

function createToken(purpose: Purpose, id: string, maxAge: number): string {
  const payload = `${id}.${Date.now() + maxAge * 1000}`;
  return `${payload}.${sign(purpose, payload)}`;
}

export interface TokenContents {
  id: string;
  /** When the token was issued, derived from its expiry and lifetime. */
  issuedAt: number;
}

/** Returns the contents, or null if absent, forged or expired. */
function readToken(
  purpose: Purpose,
  token: string | undefined,
  maxAge: number,
): TokenContents | null {
  if (!token) return null;
  const cut = token.lastIndexOf(".");
  if (cut < 1) return null;
  const payload = token.slice(0, cut);
  const provided = Buffer.from(token.slice(cut + 1));

  let expected: Buffer;
  try {
    expected = Buffer.from(sign(purpose, payload));
  } catch {
    // With no key nothing can be verified, so the caller is simply not signed
    // in. Reading a cookie must never fail a request; only issuing one does.
    return null;
  }
  if (provided.length !== expected.length) return null;
  if (!timingSafeEqual(provided, expected)) return null;

  const dot = payload.lastIndexOf(".");
  const id = payload.slice(0, dot);
  const expiresAt = Number(payload.slice(dot + 1));
  if (!id || !Number.isFinite(expiresAt) || expiresAt < Date.now()) return null;
  return { id, issuedAt: expiresAt - maxAge * 1000 };
}

export const createSessionToken = (userId: string) =>
  createToken("session", userId, SESSION_MAX_AGE);

export const readSessionToken = (token: string | undefined) =>
  readToken("session", token, SESSION_MAX_AGE);

/** Identifies a cart belonging to someone who has not signed in. */
export const createVisitorToken = (visitorId: string) =>
  createToken("visitor", visitorId, VISITOR_MAX_AGE);

export const readVisitorToken = (token: string | undefined) =>
  readToken("visitor", token, VISITOR_MAX_AGE)?.id ?? null;

export const newVisitorId = () => randomUUID();

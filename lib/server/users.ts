import type { PoolClient } from "pg";
import { hashPassword } from "./auth";
import { query, registerSeed } from "./db";
import type { Role, User } from "@/lib/types";

// Quoted aliases, or Postgres would fold them to lower case and the fields
// would arrive as firstname and lastname.
const PUBLIC_COLUMNS = `
  id, email, name, role,
  COALESCE(first_name, '') AS "firstName",
  COALESCE(last_name, '')  AS "lastName",
  COALESCE(phone, '')      AS "phone"`;

/** The two parts as one line, the form every screen shows. */
export function displayName(firstName: string, lastName: string): string {
  return [firstName, lastName].filter(Boolean).join(" ");
}

/**
 * Splits a single typed name at the first space. Sign-up asks for one name,
 * and this is only a starting guess: the account card lets anyone correct it,
 * which matters because plenty of names do not divide this way.
 */
export function splitName(name: string): {
  firstName: string;
  lastName: string;
} {
  const trimmed = name.trim().replace(/\s+/g, " ");
  const cut = trimmed.indexOf(" ");
  if (cut < 0) return { firstName: trimmed, lastName: "" };
  return {
    firstName: trimmed.slice(0, cut),
    lastName: trimmed.slice(cut + 1),
  };
}

/**
 * Demo accounts, created the first time the database is prepared.
 *
 * The built-in passwords exist so local work needs no setup. They are in the
 * repository, so they must never reach a deployment: anyone reading the
 * source could sign in as the administrator and see every customer's name,
 * telephone and address. In production an account is therefore seeded only
 * when its password is supplied through the environment, and skipped
 * otherwise.
 */
function seedPassword(variable: string, local: string): string | null {
  const supplied = process.env[variable];
  // An unresolved Railway reference arrives as the literal template text.
  if (supplied && !supplied.includes("${{")) return supplied;
  return process.env.NODE_ENV === "production" ? null : local;
}

const SEED_USERS: ReadonlyArray<{
  id: string;
  email: string;
  name: string;
  role: Role;
  variable: string;
  password: string | null;
}> = [
  {
    id: "seed-admin",
    email: "admin@emmori.test",
    name: "Admin Emmori",
    role: "admin",
    variable: "SEED_ADMIN_PASSWORD",
    password: seedPassword("SEED_ADMIN_PASSWORD", "admin1234"),
  },
  {
    id: "seed-guest",
    email: "guest@emmori.test",
    name: "Cliente Invitado",
    role: "guest",
    variable: "SEED_GUEST_PASSWORD",
    password: seedPassword("SEED_GUEST_PASSWORD", "guest1234"),
  },
];

registerSeed(async (client: PoolClient) => {
  for (const seed of SEED_USERS) {
    if (seed.password === null) {
      // Said plainly, because the alternative to noticing this is an
      // administrator nobody can sign in as.
      console.warn(
        `[seed] ${seed.email} not created: set ${seed.variable} to seed it.`,
      );
      continue;
    }
    // DO NOTHING with no column named, so it covers the primary key as
    // well as the address. Naming only the address used to be enough, but
    // an account can now change its own: the row would keep the seeded id
    // under the new address, the next boot would collide on that id, and
    // the seed throwing takes the whole schema preparation with it — every
    // request that touches the database answering 500.
    //
    // DO NOTHING either way, so a password or role changed later in the
    // database is never undone by a redeploy.
    // The name is split here too. Migration 008 backfills databases that
    // already had these rows, but a fresh one creates them after it has
    // run, so the columns have to be filled in at the source as well.
    const { firstName, lastName } = splitName(seed.name);
    const result = await client.query(
      `INSERT INTO users
         (id, email, name, first_name, last_name, password, role)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT DO NOTHING`,
      [
        seed.id,
        seed.email,
        seed.name,
        firstName,
        lastName || null,
        await hashPassword(seed.password),
        seed.role,
      ],
    );
    console.info(
      `[seed] ${seed.email} ${result.rowCount ? "created" : "already present"}`,
    );
  }
});

export async function findUserById(id: string): Promise<User | null> {
  const rows = await query<User>(
    `SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

/**
 * The user for a session token, or null if the token predates the last
 * password change. That comparison is what signs other devices out when a
 * password is changed; both sides use the application's clock, so they
 * cannot disagree.
 */
export async function findSessionUser(
  id: string,
  issuedAt: number,
): Promise<User | null> {
  const rows = await query<User & { password_changed_at: Date }>(
    `SELECT ${PUBLIC_COLUMNS}, password_changed_at FROM users WHERE id = $1`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  if (issuedAt < row.password_changed_at.getTime()) return null;

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    firstName: row.firstName,
    lastName: row.lastName,
    phone: row.phone,
    role: row.role,
  };
}

export async function findUserForLogin(
  email: string,
): Promise<{ user: User; password: string } | null> {
  const rows = await query<User & { password: string }>(
    `SELECT ${PUBLIC_COLUMNS}, password FROM users WHERE email = $1`,
    [email],
  );
  const row = rows[0];
  if (!row) return null;
  // Separated here rather than by each caller: listing the public fields by
  // hand is how a newly added one quietly fails to reach the browser.
  const { password, ...user } = row;
  return { user, password };
}

/** Returns null when the address is already registered. */
export async function createUser(
  email: string,
  name: string,
  password: string,
): Promise<User | null> {
  const { firstName, lastName } = splitName(name);
  const rows = await query<User>(
    `INSERT INTO users
       (id, email, name, first_name, last_name, password, role)
     VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, 'guest')
     ON CONFLICT (email) DO NOTHING
     RETURNING ${PUBLIC_COLUMNS}`,
    [
      email,
      displayName(firstName, lastName),
      firstName,
      lastName || null,
      await hashPassword(password),
    ],
  );
  return rows[0] ?? null;
}

/**
 * Writes the profile fields. `name` is kept in step here so every screen
 * that shows one line keeps working; it is derived, never typed.
 *
 * Returns null when the address now belongs to somebody else. The unique
 * index decides that, not a lookup beforehand: checking first and writing
 * after leaves a gap in which two people can take the same address.
 */
export async function updateProfile(
  userId: string,
  fields: {
    email: string;
    firstName: string;
    lastName: string;
    phone: string;
    passwordHash?: string;
    passwordChangedAt?: Date;
  },
): Promise<User | null> {
  let rows: User[];
  try {
    rows = await query<User>(
      `UPDATE users
        SET email      = $2,
            first_name = $3,
            last_name  = $4,
            phone      = $5,
            name       = $6,
            password   = COALESCE($7, password),
            password_changed_at =
              COALESCE($8::timestamptz, password_changed_at)
      WHERE id = $1
      RETURNING ${PUBLIC_COLUMNS}`,
      [
        userId,
        fields.email,
        fields.firstName,
        fields.lastName || null,
        fields.phone || null,
        displayName(fields.firstName, fields.lastName),
        fields.passwordHash ?? null,
        fields.passwordChangedAt ?? null,
      ],
    );
  } catch (error) {
    // 23505 is unique_violation: the only constraint reachable here is the
    // one on email.
    if ((error as { code?: string }).code === "23505") return null;
    throw error;
  }
  return rows[0] ?? null;
}

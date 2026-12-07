import type { PoolClient } from "pg";
import { hashPassword } from "./auth";
import { query, registerSeed } from "./db";
import type { Role, User } from "@/lib/types";

const PUBLIC_COLUMNS = "id, email, name, role";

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
    // DO NOTHING, so a password or role changed later in the database is
    // never undone by a redeploy.
    const result = await client.query(
      `INSERT INTO users (id, email, name, password, role)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING`,
      [
        seed.id,
        seed.email,
        seed.name,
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

export async function findUserForLogin(
  email: string,
): Promise<(User & { password: string }) | null> {
  const rows = await query<User & { password: string }>(
    `SELECT ${PUBLIC_COLUMNS}, password FROM users WHERE email = $1`,
    [email],
  );
  return rows[0] ?? null;
}

/** Returns null when the address is already registered. */
export async function createUser(
  email: string,
  name: string,
  password: string,
): Promise<User | null> {
  const rows = await query<User>(
    `INSERT INTO users (id, email, name, password, role)
     VALUES (gen_random_uuid()::text, $1, $2, $3, 'guest')
     ON CONFLICT (email) DO NOTHING
     RETURNING ${PUBLIC_COLUMNS}`,
    [email, name, await hashPassword(password)],
  );
  return rows[0] ?? null;
}

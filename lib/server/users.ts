import type { PoolClient } from "pg";
import { hashPassword } from "./auth";
import { query, registerSeed } from "./db";
import type { Role, User } from "@/lib/types";

const PUBLIC_COLUMNS = "id, email, name, role";

/**
 * Demo accounts. Passwords come from the environment where set, so a real
 * deployment can seed its own without the values living in the repository.
 */
const SEED_USERS: ReadonlyArray<{
  id: string;
  email: string;
  name: string;
  role: Role;
  password: string;
}> = [
  {
    id: "seed-admin",
    email: "admin@emmori.test",
    name: "Admin Emmori",
    role: "admin",
    password: process.env.SEED_ADMIN_PASSWORD ?? "admin1234",
  },
  {
    id: "seed-guest",
    email: "guest@emmori.test",
    name: "Cliente Invitado",
    role: "guest",
    password: process.env.SEED_GUEST_PASSWORD ?? "guest1234",
  },
];

registerSeed(async (client: PoolClient) => {
  for (const seed of SEED_USERS) {
    // DO NOTHING, so a password or role changed later in the database is
    // never undone by a redeploy.
    await client.query(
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

import { Pool } from "pg";
import { hashPassword } from "./auth";
import type { Role, User } from "@/lib/types";

/** Thrown when the app runs without a database, e.g. local dev. */
export class DatabaseUnavailable extends Error {
  constructor() {
    super("DATABASE_URL is not set");
    this.name = "DatabaseUnavailable";
  }
}

let pool: Pool | null = null;

function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new DatabaseUnavailable();
  if (!pool) {
    // Railway's internal network is already private, and its certificate is
    // not one the public roots vouch for; over the public proxy we still want
    // the transport encrypted.
    const internal = connectionString.includes(".railway.internal");
    pool = new Pool({
      connectionString,
      max: 5,
      ssl: internal ? undefined : { rejectUnauthorized: false },
    });
  }
  return pool;
}

/**
 * Demo accounts. Passwords come from the environment where set, so a real
 * deployment can seed its own without the values living in the repository.
 */
const SEED_USERS: ReadonlyArray<{
  email: string;
  name: string;
  role: Role;
  password: string;
}> = [
  {
    email: "admin@emmori.test",
    name: "Admin Emmori",
    role: "admin",
    password: process.env.SEED_ADMIN_PASSWORD ?? "admin1234",
  },
  {
    email: "guest@emmori.test",
    name: "Cliente Invitado",
    role: "guest",
    password: process.env.SEED_GUEST_PASSWORD ?? "guest1234",
  },
];

async function migrate(): Promise<void> {
  const db = getPool();
  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id         TEXT PRIMARY KEY,
      email      TEXT NOT NULL UNIQUE,
      name       TEXT NOT NULL,
      password   TEXT NOT NULL,
      role       TEXT NOT NULL DEFAULT 'guest'
                 CHECK (role IN ('guest', 'admin')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  for (const seed of SEED_USERS) {
    // ON CONFLICT keeps this idempotent, and means a password changed later
    // in the database is never reset by a redeploy.
    await db.query(
      `INSERT INTO users (id, email, name, password, role)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING`,
      [
        `seed-${seed.role}`,
        seed.email,
        seed.name,
        await hashPassword(seed.password),
        seed.role,
      ],
    );
  }
}

let ready: Promise<void> | null = null;

/** Applies the schema and seeds once per process. */
export function ensureSchema(): Promise<void> {
  if (!ready) {
    ready = migrate().catch((error) => {
      ready = null; // let the next request retry rather than wedge the process
      throw error;
    });
  }
  return ready;
}

export async function query<T extends object>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  await ensureSchema();
  const result = await getPool().query(text, params);
  return result.rows as T[];
}

interface UserRow {
  id: string;
  email: string;
  name: string;
  role: Role;
}

const PUBLIC_COLUMNS = "id, email, name, role";

export async function findUserById(id: string): Promise<User | null> {
  const rows = await query<UserRow>(
    `SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function findUserForLogin(
  email: string,
): Promise<(UserRow & { password: string }) | null> {
  const rows = await query<UserRow & { password: string }>(
    `SELECT ${PUBLIC_COLUMNS}, password FROM users WHERE email = $1`,
    [email],
  );
  return rows[0] ?? null;
}

export async function createUser(
  email: string,
  name: string,
  password: string,
): Promise<User | null> {
  const rows = await query<UserRow>(
    `INSERT INTO users (id, email, name, password, role)
     VALUES (gen_random_uuid()::text, $1, $2, $3, 'guest')
     ON CONFLICT (email) DO NOTHING
     RETURNING ${PUBLIC_COLUMNS}`,
    [email, name, await hashPassword(password)],
  );
  return rows[0] ?? null; // null means the email was taken
}

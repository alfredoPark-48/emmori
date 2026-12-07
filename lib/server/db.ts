import { Pool, type PoolClient } from "pg";

/** Thrown when the app runs without a database, e.g. local development. */
export class DatabaseUnavailable extends Error {
  constructor() {
    super("DATABASE_URL is not set");
    this.name = "DatabaseUnavailable";
  }
}

// Next's dev server re-evaluates modules on edit. Without this the old pool
// leaks its connections every time a server file is touched.
const globalForDb = globalThis as typeof globalThis & { emmoriPool?: Pool };

/**
 * TLS is wanted across the public internet and pointless or impossible on a
 * private network. An explicit sslmode in the URL always wins; otherwise a
 * local or Railway-internal host connects in the clear and anything else is
 * encrypted. Railway's certificate is not signed by a public root, hence
 * rejectUnauthorized: false — it encrypts without authenticating the server.
 */
function sslFor(connectionString: string) {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    return undefined;
  }

  const mode = url.searchParams.get("sslmode");
  if (mode === "disable") return undefined;
  if (mode) return { rejectUnauthorized: mode.startsWith("verify") };

  const host = url.hostname;
  const isPrivate =
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host.endsWith(".railway.internal");

  return isPrivate ? undefined : { rejectUnauthorized: false };
}

export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new DatabaseUnavailable();

  if (!globalForDb.emmoriPool) {
    const pool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: sslFor(connectionString),
    });
    // An idle client that errors emits on the pool, and an unhandled 'error'
    // event would take the whole process down. pg replaces the client itself;
    // this only has to stop the crash.
    pool.on("error", (error) => console.error("[db] idle client error", error));
    globalForDb.emmoriPool = pool;
  }
  return globalForDb.emmoriPool;
}

/* ------------------------------------------------------------------ */
/* Migrations                                                          */
/* ------------------------------------------------------------------ */

/**
 * Applied in order, once each, recorded in schema_migrations. Never edit a
 * statement that has shipped: add another entry instead.
 */
const MIGRATIONS: ReadonlyArray<{ id: string; sql: string }> = [
  {
    id: "001_users",
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id         TEXT PRIMARY KEY,
        email      TEXT NOT NULL UNIQUE,
        name       TEXT NOT NULL,
        password   TEXT NOT NULL,
        role       TEXT NOT NULL DEFAULT 'guest'
                   CHECK (role IN ('guest', 'admin')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`,
  },
  {
    id: "002_orders",
    sql: `
      CREATE TABLE IF NOT EXISTS orders (
        id         TEXT PRIMARY KEY,
        user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        -- Mirrors ORDER_STATUSES in lib/types.ts; keep the two in step.
        status     TEXT NOT NULL DEFAULT 'Pedido recibido'
                   CHECK (status IN ('Pedido recibido','Pago confirmado','En preparación','En camino','Entregado','Cancelado')),
        -- Money is stored in cents so arithmetic is exact.
        subtotal   INTEGER NOT NULL CHECK (subtotal >= 0),
        payment    TEXT NOT NULL,
        recipient  TEXT NOT NULL,
        phone      TEXT NOT NULL,
        address    TEXT NOT NULL,
        reference  TEXT NOT NULL DEFAULT '',
        notes      TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS orders_user_created_idx
        ON orders (user_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS order_items (
        id         BIGSERIAL PRIMARY KEY,
        order_id   TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL,
        qty        INTEGER NOT NULL CHECK (qty > 0),
        milk       TEXT NOT NULL,
        cold_foam  BOOLEAN NOT NULL,
        ice        BOOLEAN NOT NULL,
        -- Price the server charged, kept so history survives a price change.
        unit_price INTEGER NOT NULL CHECK (unit_price >= 0)
      );
      CREATE INDEX IF NOT EXISTS order_items_order_idx
        ON order_items (order_id);`,
  },
  {
    // Data left behind by the checks run against production when accounts and
    // orders were first deployed. Both predicates are deliberately narrow: a
    // recipient no real customer would type, and an address pattern reserved
    // for testing. order_items go with the order through ON DELETE CASCADE.
    id: "003_remove_deploy_check_data",
    sql: `
      DELETE FROM orders WHERE recipient = 'Prueba Despliegue';
      DELETE FROM users WHERE email LIKE 'deploy-check-%@test.local';`,
  },
  {
    id: "004_carts",
    sql: `
      CREATE TABLE IF NOT EXISTS carts (
        id         TEXT PRIMARY KEY,
        -- Exactly one owner: a signed-in account, or an anonymous visitor
        -- identified by a signed cookie. Never both, never neither.
        user_id    TEXT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        visitor_id TEXT UNIQUE,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT carts_one_owner
          CHECK ((user_id IS NULL) <> (visitor_id IS NULL))
      );

      CREATE TABLE IF NOT EXISTS cart_items (
        id         BIGSERIAL PRIMARY KEY,
        cart_id    TEXT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL,
        qty        INTEGER NOT NULL CHECK (qty > 0 AND qty <= 99),
        milk       TEXT NOT NULL,
        cold_foam  BOOLEAN NOT NULL,
        ice        BOOLEAN NOT NULL,
        -- The same drink with the same options is one line, so adding it
        -- again is an upsert that bumps the quantity.
        CONSTRAINT cart_items_one_line_per_drink
          UNIQUE (cart_id, product_id, milk, cold_foam, ice)
      );`,
  },
  {
    // A single order placed while trying out the deployed checkout. Keyed on
    // the primary key, so it can match nothing else; its items go with it
    // through ON DELETE CASCADE.
    id: "005_remove_checkout_trial_order",
    sql: `DELETE FROM orders WHERE id = 'EM-5498057';`,
  },
  {
    // Four orders placed while testing the deployed checkout: three of the
    // WhatsApp hand-off, one of the address autocomplete. Listed by primary
    // key so a genuine order placed meanwhile is not caught, and their items
    // go with them through ON DELETE CASCADE.
    id: "006_remove_checkout_test_orders",
    sql: `DELETE FROM orders
            WHERE id IN ('EM-3262422', 'EM-5978383', 'EM-5994827', 'EM-5909681');`,
  },
  {
    // The seeded pair was created with the passwords written in the README,
    // which made the administrator — and every customer's address through
    // it — open to anyone who read the repository. Removing the rows lets
    // the seed run again in the same boot and recreate them from the
    // passwords held in the environment. Their carts and orders go too,
    // through ON DELETE CASCADE; both are demo accounts.
    id: "007_reseed_demo_accounts",
    sql: `DELETE FROM users WHERE id IN ('seed-admin', 'seed-guest');`,
  },
  {
    // A name in two parts, a telephone, and the moment the password last
    // changed.
    //
    // The three profile columns stay nullable even though the application
    // treats a first name as required. A deployment overlaps old and new
    // containers for a few seconds, and the old one inserts without them;
    // a NOT NULL here would fail those writes. Every write goes through
    // createUser or updateProfile, so the rule lives there instead.
    //
    // password_changed_at is what makes changing a password end the other
    // sessions: a token issued before it is refused.
    id: "008_user_profile",
    sql: `
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS first_name TEXT,
        ADD COLUMN IF NOT EXISTS last_name  TEXT,
        ADD COLUMN IF NOT EXISTS phone      TEXT,
        ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ
            NOT NULL DEFAULT now();

      -- now() is right for rows added from here on, but for rows that
      -- already exist it would be newer than every session token in
      -- circulation and sign everybody out on deploy. Their passwords have
      -- not changed, so the moment the account was created is the honest
      -- value and leaves those sessions standing.
      UPDATE users SET password_changed_at = created_at;

      UPDATE users
         SET first_name = CASE
               WHEN position(' ' in name) > 0
               THEN substring(name from 1 for position(' ' in name) - 1)
               ELSE name END,
             last_name = CASE
               WHEN position(' ' in name) > 0
               THEN NULLIF(trim(substring(name from position(' ' in name) + 1)), '')
               ELSE NULL END
       WHERE first_name IS NULL;`,
  },
  {
    id: "009_order_payments",
    sql: `
      ALTER TABLE orders
        ADD COLUMN IF NOT EXISTS stripe_session_id TEXT,
        ADD COLUMN IF NOT EXISTS paid_at           TIMESTAMPTZ;

      -- One order per Stripe session, so a replayed webhook cannot hang a
      -- second order off a payment that was only made once. Postgres lets
      -- NULLs repeat in a unique index, which is what keeps every order
      -- paid in cash out of the way.
      CREATE UNIQUE INDEX IF NOT EXISTS orders_stripe_session_idx
        ON orders (stripe_session_id);`,
  },
];

/** Any constant; shared by every process migrating this database. */
const MIGRATION_LOCK = 8_273_410_015;

async function runMigrations(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id         TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);

  const { rows } = await client.query<{ id: string }>(
    "SELECT id FROM schema_migrations",
  );
  const applied = new Set(rows.map((row) => row.id));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.id)) continue;
    await client.query("BEGIN");
    try {
      await client.query(migration.sql);
      await client.query("INSERT INTO schema_migrations (id) VALUES ($1)", [
        migration.id,
      ]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
}

/** Set by seed.ts to avoid a cycle; runs inside the migration lock. */
let seedHook: ((client: PoolClient) => Promise<void>) | null = null;
export function registerSeed(hook: (client: PoolClient) => Promise<void>) {
  seedHook = hook;
}

async function prepare(): Promise<void> {
  const client = await getPool().connect();
  try {
    // Concurrent CREATE TABLE IF NOT EXISTS can still collide in Postgres,
    // so only one process may be inside this block at a time.
    await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK]);
    await runMigrations(client);
    if (seedHook) await seedHook(client);
  } finally {
    await client
      .query("SELECT pg_advisory_unlock($1)", [MIGRATION_LOCK])
      .catch(() => {});
    client.release();
  }
}

let ready: Promise<void> | null = null;

/** Migrates and seeds once per process; retries on the next call if it fails. */
export function ensureSchema(): Promise<void> {
  if (!ready) {
    ready = prepare().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

/* ------------------------------------------------------------------ */
/* Queries                                                             */
/* ------------------------------------------------------------------ */

export async function query<T extends object>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  await ensureSchema();
  const result = await getPool().query(text, params);
  return result.rows as T[];
}

/** Runs fn in a transaction, rolling back if it throws. */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

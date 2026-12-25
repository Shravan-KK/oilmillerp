import { Client, type QueryResult, type QueryResultRow } from "pg";

/**
 * Creates a standalone PostgreSQL Client using DATABASE_URL (no connection pool).
 */
export function createClient(): Client {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not configured. Copy .env.example to .env.local and set your PostgreSQL connection string."
    );
  }

  return new Client({
    connectionString,
    connectionTimeoutMillis: 5_000,
  });
}

/**
 * Executes a parameterized raw SQL query using a single pg.Client connection (no ORM, no Pool).
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  const client = createClient();
  await client.connect();
  try {
    return await client.query<T>(sql, params);
  } finally {
    await client.end().catch(() => {});
  }
}

/**
 * Runs a callback inside a single PostgreSQL BEGIN ... COMMIT transaction,
 * rolling back automatically if any statement throws.
 */
export async function withTransaction<T>(
  fn: (client: Client) => Promise<T>
): Promise<T> {
  const client = createClient();
  await client.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    await client.end().catch(() => {});
  }
}

/**
 * Returns true when PostgreSQL raises SQLSTATE 23505 (unique_violation).
 */
export function isPgUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

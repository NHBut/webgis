import { Pool } from 'pg';

const databaseUrl = process.env.DATABASE_URL?.trim();

/**
 * PostgreSQL connection pool initialized from `process.env.DATABASE_URL`, or `null` if unconfigured.
 */
export const pgPool: Pool | null = databaseUrl
  ? new Pool({
      connectionString: databaseUrl,
      max: 30,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    })
  : null;

if (pgPool) {
  pgPool.on('error', (err) => {
    console.error('[PostgreSQL Pool Error]', err.message);
  });
}

/**
 * Checks whether PostgreSQL is reachable and the `public."gis_Project"` table exists.
 */
export async function checkPgReady(): Promise<boolean> {
  if (!pgPool) return false;
  try {
    const result = await pgPool.query<{ exists: string | null }>(
      `SELECT to_regclass('public."gis_Project"') AS exists`,
    );
    return Boolean(result.rows[0]?.exists);
  } catch {
    return false;
  }
}

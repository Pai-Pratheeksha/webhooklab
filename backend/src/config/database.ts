import { Pool } from "pg";
import { env } from "./env.js";
import { logger } from "./logger.js";

export const db = new Pool({
  connectionString: env.DATABASE_URL,

  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 3000,
  query_timeout: 3000,
  statement_timeout: 3000
});

db.on("error", (error) => {
  logger.error(
    {
      error: {
        name: error.name,
        message: error.message,
        code: (error as NodeJS.ErrnoException).code
      }
    },
    "Unexpected PostgreSQL connection error"
  );
});

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await db.query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}
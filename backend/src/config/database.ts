import { Pool } from "pg";

import { env } from "./env.js";
import { logger } from "./logger.js";

export const db = new Pool({
  connectionString: env.DATABASE_URL,

  max: env.DATABASE_POOL_MAX,

  idleTimeoutMillis: 30000,

  connectionTimeoutMillis:
    env.DATABASE_CONNECTION_TIMEOUT_MS,

  query_timeout:
    env.DATABASE_QUERY_TIMEOUT_MS,

  statement_timeout:
    env.DATABASE_QUERY_TIMEOUT_MS,

  application_name: "webhooklab",
});

db.on("error", (error) => {
  logger.error(
    {
      errorName: error.name,
      errorCode:
        (error as NodeJS.ErrnoException).code,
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
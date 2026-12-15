import app from "./app.js";

import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { db } from "./config/database.js";
import { redis } from "./config/redis.js";

const server = app.listen(env.PORT, "127.0.0.1", () => {
  logger.info(
    { port: env.PORT },
    "WebhookLab API started"
  );
});

redis.connect().catch((error) => {
  logger.error(
    { err: error },
    "Initial Redis connection failed"
  );
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;

  shuttingDown = true;

  logger.info({ signal }, "Graceful shutdown initiated");

  const forceShutdown = setTimeout(() => {
    logger.fatal("Graceful shutdown timed out");
    process.exit(1);
  }, 10000);

  forceShutdown.unref();

  try {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });

    await db.end();

    redis.disconnect();

    clearTimeout(forceShutdown);

    logger.info("Graceful shutdown completed");

    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, "Shutdown failed");

    process.exit(1);
  }
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

server.on("error", (error) => {
  logger.fatal({ err: error }, "HTTP server failed");

  process.exit(1);
});
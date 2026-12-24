import app, {
  markApiShuttingDown,
} from "./app.js";

import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { db } from "./config/database.js";
import { redis } from "./config/redis.js";
import { prisma } from "./config/prisma.js";

import {
  startAuthSessionCleanup,
} from "./modules/auth/auth-session-cleanup.service.js";

let stopAuthSessionCleanup:
  | (() => Promise<void>)
  | undefined;

const server = app.listen(
  env.PORT,
  env.HOST,
  () => {
    logger.info(
      {
        host: env.HOST,
        port: env.PORT,
      },
      "WebhookLab API started"
    );

    stopAuthSessionCleanup =
      startAuthSessionCleanup();
  }
);

server.requestTimeout = 30000;
server.headersTimeout = 10000;
server.keepAliveTimeout = 5000;
server.timeout = 30000;

server.maxHeadersCount = 100;

redis.connect().catch((error) => {
  logger.error(
    {
      errorName:
        error instanceof Error
          ? error.name
          : "UnknownError",
    },
    "Initial Redis connection failed"
  );
});

let shuttingDown = false;

async function shutdown(
  signal: string
): Promise<void> {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  markApiShuttingDown();

  logger.info(
    { signal },
    "Graceful shutdown initiated"
  );

  const forceShutdown = setTimeout(() => {
    logger.fatal("Graceful shutdown timed out");

    server.closeAllConnections();

    process.exit(1);
  }, 15000);

  forceShutdown.unref();

  try {
    await Promise.all([
      new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      }),

      stopAuthSessionCleanup?.(),
    ]);

    redis.disconnect();

    try {
      await prisma.$disconnect();
    } finally {
      await db.end();
    }

    clearTimeout(forceShutdown);

    logger.info("Graceful shutdown completed");

    process.exit(0);
  } catch (error) {
    logger.error(
      {
        errorName:
          error instanceof Error
            ? error.name
            : "UnknownError",
      },
      "Shutdown failed"
    );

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
  logger.fatal(
    {
      errorName: error.name,
      errorCode:
        (error as NodeJS.ErrnoException).code,
    },
    "HTTP server failed"
  );

  process.exit(1);
});